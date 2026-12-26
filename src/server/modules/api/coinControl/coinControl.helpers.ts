import { Psbt, Transaction } from 'bitcoinjs-lib';
import {
  outputVbytes,
  scriptType,
} from '../walletSettings/walletSettings.helpers';

/** Lowest fee rate the XBT network relays. */
export const MIN_FEE_RATE_SAT_VBYTE = 0.1;
/** Most pools only mine transactions paying at least this rate. */
export const COMMON_MINING_FEE_RATE_SAT_VBYTE = 1;
export const MAX_FEE_RATE_SAT_VBYTE = 10_000;

export type Outpoint = { transaction_id: string; transaction_vout: number };

export type WalletUtxo = Outpoint & {
  tokens: number;
  address_format?: string;
  confirmation_count?: number;
};

export const asOutpoint = ({ transaction_id, transaction_vout }: Outpoint) =>
  `${transaction_id}:${transaction_vout}`;

/** Keeps at most 3 decimals so 0.1 stays 0.1 instead of 0.1000000004. */
const roundRate = (n: number) => Math.round(n * 1000) / 1000;

export const validateFeeRate = (rate: number): string | null => {
  if (!Number.isFinite(rate)) return 'Invalid fee rate';
  if (rate < MIN_FEE_RATE_SAT_VBYTE) {
    return `Fee rate must be at least ${MIN_FEE_RATE_SAT_VBYTE} sat/vB`;
  }
  if (rate > MAX_FEE_RATE_SAT_VBYTE) {
    return `Fee rate must be at most ${MAX_FEE_RATE_SAT_VBYTE} sat/vB`;
  }
  return null;
};

/**
 * Converts sat/vB (decimals allowed) to the sat/kw LND's FundPsbt expects.
 *
 * 1 vB = 4 weight units, so 1 sat/vB = 250 sat/kw. A plain `rate * 250`
 * lands just under the requested rate once LND rounds the transaction size,
 * which at 0.1 sat/vB is below the minimum relay fee; one extra sat/kw keeps
 * the final transaction at or above the requested rate.
 */
export const feeRateToSatPerKw = (satPerVbyte: number): number => {
  const error = validateFeeRate(satPerVbyte);
  if (error) throw new Error(error);
  return Math.ceil(roundRate(satPerVbyte * 250)) + 1;
};

// Virtual sizes of the inputs/outputs a LND wallet can produce.
const INPUT_VBYTES: Record<string, number> = {
  // BLAKE2b Bitcoin taproot key-path signatures carry the sighash byte (65
  // bytes, not 64): 41 + (1 + 1 + 65) / 4. With 57.5 a 1 sat/vB open of
  // 11 coins came out at 0.9987 sat/vB and other nodes refused it.
  p2tr: 57.75,
  p2wpkh: 68,
  np2wpkh: 91,
};
const DEFAULT_INPUT_VBYTES = 68;
const TX_OVERHEAD_VBYTES = 10.5;
/** P2WSH and P2TR outputs (channel funding, taproot change) */
export const WIDE_OUTPUT_VBYTES = 43;

export const inputVbytes = (addressFormat?: string): number =>
  (addressFormat && INPUT_VBYTES[addressFormat]) || DEFAULT_INPUT_VBYTES;

/** P2WPKH outputs (bc1q change) */
export const P2WPKH_OUTPUT_VBYTES = 31;

/**
 * Estimated size of a signed transaction spending the given inputs to
 * outputs of the given sizes (vbytes each).
 */
export const estimateVsizeWith = (
  inputFormats: (string | undefined)[],
  outputSizes: number[]
): number =>
  Math.ceil(
    TX_OVERHEAD_VBYTES +
      inputFormats.reduce((sum, f) => sum + inputVbytes(f), 0) +
      outputSizes.reduce((sum, v) => sum + v, 0)
  );

/** Same, with every output counted as a wide (P2WSH/P2TR) one. */
export const estimateVsize = (
  inputFormats: (string | undefined)[],
  outputCount: number
): number =>
  estimateVsizeWith(
    inputFormats,
    Array.from({ length: outputCount }, () => WIDE_OUTPUT_VBYTES)
  );

/**
 * Picks the wallet UTXOs matching the requested outpoints, rejecting
 * duplicates, unknown outpoints and selections that can not fund `amount`.
 */
export const selectUtxos = (
  utxos: WalletUtxo[],
  outpoints: Outpoint[],
  amount: number
): { selected: WalletUtxo[]; total: number } => {
  if (!outpoints.length) throw new Error('Select at least one UTXO');

  const keys = outpoints.map(asOutpoint);
  if (new Set(keys).size !== keys.length) {
    throw new Error('The same UTXO was selected more than once');
  }

  const byOutpoint = new Map(utxos.map(u => [asOutpoint(u), u]));
  const selected = keys.map(key => {
    const utxo = byOutpoint.get(key);
    if (!utxo) throw new Error(`UTXO ${key} is not available in the wallet`);
    return utxo;
  });

  const total = selected.reduce((sum, u) => sum + u.tokens, 0);

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error('Invalid channel amount');
  }
  if (total <= amount) {
    throw new Error(
      `Selected UTXOs (${total} sats) do not cover the channel amount (${amount} sats) plus fees`
    );
  }

  return { selected, total };
};

/**
 * Picks coins automatically when the user ticked none: confirmed coins,
 * largest first, until they cover the amount plus the fee of a transaction
 * with change at `satPerVbyte`.
 */
export const autoSelectUtxos = (
  utxos: WalletUtxo[],
  amount: number,
  satPerVbyte: number,
  changeVbytes: number = WIDE_OUTPUT_VBYTES,
  mainVbytes: number = WIDE_OUTPUT_VBYTES
): { selected: WalletUtxo[]; total: number } => {
  const pool = utxos
    .filter(u => (u.confirmation_count || 0) > 0)
    .sort((a, b) => b.tokens - a.tokens);
  const selected: WalletUtxo[] = [];
  let total = 0;
  for (const utxo of pool) {
    selected.push(utxo);
    total += utxo.tokens;
    const fee = Math.ceil(
      satPerVbyte *
        estimateVsizeWith(
          selected.map(u => u.address_format),
          [mainVbytes, changeVbytes]
        )
    );
    if (total >= amount + fee) return { selected, total };
  }
  throw new Error(
    `Confirmed wallet coins (${total} sats) do not cover the amount (${amount} sats) plus fees`
  );
};

/** Smallest change output worth creating (P2TR dust limit). */
export const CHANGE_DUST_LIMIT = 330;

/**
 * The funding transaction's outputs and fee, computed here rather than by
 * LND's FundPsbt, which never goes below 253 sat/kw (1.012 sat/vB) whatever it
 * is asked for. Change is dropped (and given to the fee) when it would be dust.
 */
export const planFunding = (
  inputs: Pick<WalletUtxo, 'tokens' | 'address_format'>[],
  amount: number,
  satPerVbyte: number,
  changeVbytes: number = WIDE_OUTPUT_VBYTES,
  mainVbytes: number = WIDE_OUTPUT_VBYTES
): { fee: number; change: number; vsize: number } => {
  const total = inputs.reduce((sum, u) => sum + u.tokens, 0);
  const formats = inputs.map(u => u.address_format);
  // One extra sat keeps the signed transaction at or above the requested rate.
  const withChange = estimateVsizeWith(formats, [mainVbytes, changeVbytes]);
  const feeWithChange = Math.ceil(satPerVbyte * withChange) + 1;
  const change = total - amount - feeWithChange;
  if (change >= CHANGE_DUST_LIMIT) {
    return { fee: feeWithChange, change, vsize: withChange };
  }
  const noChange = estimateVsizeWith(formats, [mainVbytes]);
  const fee = total - amount;
  if (fee < Math.ceil(satPerVbyte * noChange) + 1) {
    throw new Error(
      `Selected UTXOs (${total} sats) do not cover the channel amount (${amount} sats) plus fees`
    );
  }
  return { fee, change: 0, vsize: noChange };
};

/**
 * Largest channel that the selected coins can fund without change at the
 * given fee rate (a small margin covers LND's own size estimate).
 */
export const maxChannelAmount = (
  utxos: Pick<WalletUtxo, 'tokens' | 'address_format'>[],
  satPerVbyte: number
): number => {
  const total = utxos.reduce((sum, u) => sum + u.tokens, 0);
  const vsize = estimateVsize(
    utxos.map(u => u.address_format),
    1
  );
  const fee = Math.ceil(((feeRateToSatPerKw(satPerVbyte) * 4) / 1000) * vsize);
  return Math.max(0, total - fee - 2);
};

export type PsbtSummary = {
  inputs: (Outpoint & { tokens: number })[];
  outputs: { index: number; tokens: number; is_change: boolean }[];
  input_total: number;
  channel_amount: number;
  change: number;
  fee: number;
  estimated_vsize: number;
  estimated_fee_rate: number;
};

/**
 * Summarises a funded (unsigned) PSBT for the user to review.
 * Input amounts come from the PSBT's witness UTXOs, falling back to the
 * wallet UTXO list.
 */
export const summarizeFundedPsbt = ({
  psbt,
  changeIndex,
  utxos,
}: {
  psbt: string;
  changeIndex: number;
  utxos: WalletUtxo[];
}): PsbtSummary => {
  const packet = Psbt.fromHex(psbt);
  const tx = packet.txInputs;
  const byOutpoint = new Map(utxos.map(u => [asOutpoint(u), u]));

  const inputs = tx.map((input, i) => {
    const outpoint = {
      transaction_id: Buffer.from(input.hash).reverse().toString('hex'),
      transaction_vout: input.index,
    };
    const witness = packet.data.inputs[i]?.witnessUtxo;
    const tokens =
      witness !== undefined
        ? Number(witness.value)
        : byOutpoint.get(asOutpoint(outpoint))?.tokens;
    if (tokens === undefined) {
      throw new Error(`Unknown amount for input ${asOutpoint(outpoint)}`);
    }
    return { ...outpoint, tokens };
  });

  const outputs = packet.txOutputs.map((output, index) => ({
    index,
    tokens: Number(output.value),
    is_change: index === changeIndex,
  }));

  const input_total = inputs.reduce((sum, i) => sum + i.tokens, 0);
  const output_total = outputs.reduce((sum, o) => sum + o.tokens, 0);
  const change = outputs
    .filter(o => o.is_change)
    .reduce((sum, o) => sum + o.tokens, 0);
  const fee = input_total - output_total;

  const estimated_vsize = estimateVsizeWith(
    inputs.map(i => byOutpoint.get(asOutpoint(i))?.address_format),
    packet.txOutputs.map(o => outputVbytes(scriptType(Buffer.from(o.script))))
  );

  return {
    inputs,
    outputs,
    input_total,
    channel_amount: output_total - change,
    change,
    fee,
    estimated_vsize,
    estimated_fee_rate: roundRate(fee / estimated_vsize),
  };
};

export const transactionIdFromHex = (hex: string): string =>
  Transaction.fromHex(hex).getId();

export const transactionVsize = (hex: string): number =>
  Transaction.fromHex(hex).virtualSize();

/** Size of a CPFP child spending one wallet output to one wallet output. */
export const CPFP_CHILD_VBYTES = Math.ceil(
  TX_OVERHEAD_VBYTES + INPUT_VBYTES.p2tr + WIDE_OUTPUT_VBYTES
);

/**
 * Fee rate the child must pay so parent + child together reach
 * `targetRate`. LND's BumpFee takes whole sat/vB, so the result is rounded
 * up and never below 1.
 */
export const cpfpChildFeeRate = ({
  parentVsize,
  parentFee,
  targetRate,
  childVsize = CPFP_CHILD_VBYTES,
}: {
  parentVsize: number;
  parentFee: number;
  targetRate: number;
  childVsize?: number;
}): { childRate: number; childFee: number; packageRate: number } => {
  if (!Number.isFinite(targetRate) || targetRate <= 0) {
    throw new Error('Invalid target fee rate');
  }
  const needed = targetRate * (parentVsize + childVsize) - parentFee;
  const childRate = Math.max(1, Math.ceil(roundRate(needed / childVsize)));
  const childFee = childRate * childVsize;
  return {
    childRate,
    childFee,
    packageRate: roundRate((parentFee + childFee) / (parentVsize + childVsize)),
  };
};

/** The largest wallet UTXO created by `transactionId`, if any. */
export const largestWalletOutput = <T extends WalletUtxo>(
  utxos: T[],
  transactionId: string
): T | undefined =>
  utxos
    .filter(u => u.transaction_id === transactionId)
    .sort((a, b) => b.tokens - a.tokens)[0];

/**
 * Upper bound LND's sweeper may spend on the child. Its fee function
 * starts at the requested rate and only climbs towards the budget as the
 * deadline approaches, so keep it close to the estimate (50% headroom).
 */
export const cpfpBudget = (childFee: number): number =>
  Math.ceil(childFee * 1.5);
