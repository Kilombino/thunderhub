import { Transaction } from 'bitcoinjs-lib';
import {
  CHANGE_DUST_LIMIT,
  WIDE_OUTPUT_VBYTES,
  estimateVsizeWith,
} from '../coinControl/coinControl.helpers';

/**
 * Fee bumping for unconfirmed wallet transactions, at any fee rate with
 * decimals. LND's BumpFee only takes whole sat/vB and its sweeper picks the
 * child itself; here ThunderHub builds the replacement (RBF) or the child
 * (CPFP) and LND only signs it.
 */

/** bitcoind's default incrementalrelayfee: a replacement must add this. */
export const INCREMENTAL_RELAY_SAT_VBYTE = 1;
/** Lowest fee rate the XBT network relays. */
export const MIN_RELAY_SAT_VBYTE = 0.1;
export const MAX_BUMP_RATE_SAT_VBYTE = 10_000;

export type TxKind =
  | 'send'
  | 'receive'
  | 'channel_open'
  | 'channel_close'
  | 'splice'
  | 'sweep'
  | 'cpfp'
  | 'other';

/** What an unconfirmed transaction is, from LND's label. */
export const kindFromLabel = (
  label: string | undefined | null,
  isOutgoing: boolean
): TxKind => {
  const l = label || '';
  if (/:openchannel/.test(l)) return 'channel_open';
  if (/:closechannel/.test(l)) return 'channel_close';
  if (/^splice:/.test(l)) return 'splice';
  if (/sweep/i.test(l)) return 'sweep';
  // A child ThunderHub made to speed up another transaction (cpfp:<parent>).
  if (/^cpfp:/.test(l)) return 'cpfp';
  return isOutgoing ? 'send' : 'receive';
};

export const roundRate = (n: number) => Math.round(n * 1000) / 1000;

export type RbfRefusal =
  | 'channel_tx'
  | 'sweep'
  | 'not_ours'
  | 'foreign_inputs'
  | 'no_change'
  | 'unknown_tx';

/**
 * Why a transaction can not be replaced, or null when it can. Channel
 * funding, splice and close transactions are never replaced: the channel
 * commits to their txid (a replaced funding tx strands the pending channel).
 */
export const rbfRefusal = ({
  kind,
  inputsAllLocal,
  hasChange,
  hasRaw,
}: {
  kind: TxKind;
  inputsAllLocal: boolean;
  hasChange: boolean;
  hasRaw: boolean;
}): RbfRefusal | null => {
  if (!hasRaw) return 'unknown_tx';
  if (kind === 'channel_open' || kind === 'channel_close') return 'channel_tx';
  if (kind === 'splice') return 'channel_tx';
  if (kind === 'sweep') return 'sweep';
  if (kind !== 'send' && kind !== 'cpfp') return 'not_ours';
  if (!inputsAllLocal) return 'foreign_inputs';
  if (!hasChange) return 'no_change';
  return null;
};

export const validateBumpRate = (rate: number): string | null => {
  if (!Number.isFinite(rate) || rate <= 0) return 'Invalid fee rate';
  if (rate < MIN_RELAY_SAT_VBYTE) {
    return `Fee rate must be at least ${MIN_RELAY_SAT_VBYTE} sat/vB`;
  }
  if (rate > MAX_BUMP_RATE_SAT_VBYTE) {
    return `Fee rate must be at most ${MAX_BUMP_RATE_SAT_VBYTE} sat/vB`;
  }
  return null;
};

/** Lowest rate a replacement of `vsize` vB paying more than `origFee` may use. */
export const minRbfRate = (origFee: number, vsize: number): number =>
  Math.ceil(((origFee + INCREMENTAL_RELAY_SAT_VBYTE * vsize) / vsize) * 1000) /
  1000;

export type RbfPlan = {
  fee: number;
  change: number;
  vsize: number;
  fee_rate: number;
  min_rate: number;
};

/**
 * The replacement keeps the same inputs and every output except the
 * wallet's change, which pays the extra fee. BIP 125 asks the new fee to
 * cover the old one plus the incremental relay fee over the new size.
 * One vB of margin covers a signature a byte longer than the original.
 */
export const planRbf = ({
  origFee,
  origVsize,
  change,
  targetRate,
}: {
  origFee: number;
  origVsize: number;
  change: number;
  targetRate: number;
}): RbfPlan => {
  const error = validateBumpRate(targetRate);
  if (error) throw new Error(error);
  const vsize = origVsize + 1;
  const min_rate = minRbfRate(origFee, vsize);
  if (targetRate < min_rate) {
    throw new Error(
      `A replacement must pay at least ${min_rate} sat/vB (the current fee plus ${INCREMENTAL_RELAY_SAT_VBYTE} sat/vB, the network's minimum increment)`
    );
  }
  const fee = Math.ceil(targetRate * vsize);
  const newChange = change - (fee - origFee);
  if (newChange < CHANGE_DUST_LIMIT) {
    throw new Error(
      `The change output (${change} sats) can not pay a fee of ${fee} sats; use CPFP or a lower rate`
    );
  }
  return {
    fee,
    change: newChange,
    vsize,
    fee_rate: roundRate(fee / vsize),
    min_rate,
  };
};

export type CpfpPlan = {
  child_fee: number;
  child_vsize: number;
  child_output: number;
  child_rate: number;
  package_rate: number;
  parent_rate: number;
};

/**
 * A one-input, one-output child spending a wallet output of the parent,
 * with a fee so parent + child together reach `targetRate`. The child must
 * also pay the minimum relay fee on its own size.
 */
export const planCpfp = ({
  parentVsize,
  parentFee,
  inputValue,
  inputFormat,
  targetRate,
  outputVbytes = WIDE_OUTPUT_VBYTES,
}: {
  parentVsize: number;
  parentFee: number;
  inputValue: number;
  inputFormat?: string;
  targetRate: number;
  /** Size of the child's one output (the new wallet address) */
  outputVbytes?: number;
}): CpfpPlan => {
  const error = validateBumpRate(targetRate);
  if (error) throw new Error(error);
  const parent_rate = roundRate(parentFee / parentVsize);
  if (targetRate <= parent_rate) {
    throw new Error(
      `The transaction already pays ${parent_rate} sat/vB; ask for more than that`
    );
  }
  // One vB over the estimate: a signed taproot child measured 112 vB where
  // the estimate says 111, which left the package just under the target.
  const child_vsize = estimateVsizeWith([inputFormat], [outputVbytes]) + 1;
  // One extra sat keeps the package at or above the requested rate.
  const needed =
    Math.ceil(targetRate * (parentVsize + child_vsize) - parentFee) + 1;
  const floor = Math.ceil(MIN_RELAY_SAT_VBYTE * child_vsize);
  const child_fee = Math.max(needed, floor);
  const child_output = inputValue - child_fee;
  if (child_output < CHANGE_DUST_LIMIT) {
    throw new Error(
      `The wallet output (${inputValue} sats) is too small to pay a child fee of ${child_fee} sats`
    );
  }
  return {
    child_fee,
    child_vsize,
    child_output,
    child_rate: roundRate(child_fee / child_vsize),
    package_rate: roundRate(
      (parentFee + child_fee) / (parentVsize + child_vsize)
    ),
    parent_rate,
  };
};

/** Virtual size and id of a raw transaction, or null if it can not be read. */
export const readTx = (
  hex?: string | null
): { tx: Transaction; vsize: number; id: string } | null => {
  if (!hex) return null;
  try {
    const tx = Transaction.fromHex(hex);
    return { tx, vsize: tx.virtualSize(), id: tx.getId() };
  } catch {
    return null;
  }
};

/** Address format of an output script, as LND names them. */
export const scriptFormat = (script: Buffer): string | undefined => {
  if (script.length === 34 && script[0] === 0x51 && script[1] === 0x20) {
    return 'p2tr';
  }
  if (script.length === 22 && script[0] === 0x00 && script[1] === 0x14) {
    return 'p2wpkh';
  }
  if (script.length === 23 && script[0] === 0xa9) return 'np2wpkh';
  return undefined;
};
