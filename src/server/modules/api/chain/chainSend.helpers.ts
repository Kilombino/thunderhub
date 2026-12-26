import {
  CHANGE_DUST_LIMIT,
  MIN_FEE_RATE_SAT_VBYTE,
  WalletUtxo,
  estimateVsizeWith,
  validateFeeRate,
} from '../coinControl/coinControl.helpers';

/**
 * On-chain sends built by ThunderHub instead of LND's SendCoins, which
 * always sends the change to a P2TR address and never goes below
 * 1 sat/vB: here the change goes to an address of the type in the
 * settings, shown before anything is signed, and LND only signs.
 */

export type SendPlan = {
  inputs: WalletUtxo[];
  input_total: number;
  amount: number;
  fee: number;
  vsize: number;
  change: number;
  fee_rate: number;
};

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Coins a send may use: confirmed ones, unless the user ticked others. */
export const spendableCoins = (utxos: WalletUtxo[]): WalletUtxo[] =>
  utxos.filter(u => (u.confirmation_count || 0) > 0);

/**
 * The inputs, fee and change of a send of `amount` to an output of
 * `destVbytes`, with change of `changeVbytes`. With `coins` the user's
 * coins are all spent (coin control); otherwise confirmed coins are
 * picked largest first. `reserve` sats must stay in the wallet after the
 * send (LND keeps them for fee-bumping anchor channel closes): `others`
 * is what the wallet holds outside the spent coins.
 *
 * A change under the dust limit goes to the fee.
 */
export const planSend = ({
  utxos,
  coins,
  amount,
  feeRate,
  destVbytes,
  changeVbytes,
  reserve = 0,
}: {
  utxos: WalletUtxo[];
  coins?: WalletUtxo[];
  amount: number;
  feeRate: number;
  destVbytes: number;
  changeVbytes: number;
  reserve?: number;
}): SendPlan => {
  const error = validateFeeRate(feeRate);
  if (error) throw new Error(error);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('The amount must be a whole number of sats');
  }
  const walletTotal = utxos.reduce((s, u) => s + u.tokens, 0);

  const plan = (selected: WalletUtxo[]): SendPlan | null => {
    const total = selected.reduce((s, u) => s + u.tokens, 0);
    const formats = selected.map(u => u.address_format);
    const others = walletTotal - total;
    const withChange = estimateVsizeWith(formats, [destVbytes, changeVbytes]);
    const feeWithChange = Math.ceil(feeRate * withChange) + 1;
    const change = total - amount - feeWithChange;
    if (change >= CHANGE_DUST_LIMIT && others + change >= reserve) {
      return {
        inputs: selected,
        input_total: total,
        amount,
        fee: feeWithChange,
        vsize: withChange,
        change,
        fee_rate: round3(feeWithChange / withChange),
      };
    }
    const noChange = estimateVsizeWith(formats, [destVbytes]);
    const fee = total - amount;
    if (
      change < CHANGE_DUST_LIMIT &&
      fee >= Math.ceil(feeRate * noChange) + 1 &&
      others >= reserve
    ) {
      return {
        inputs: selected,
        input_total: total,
        amount,
        fee,
        vsize: noChange,
        change: 0,
        fee_rate: round3(fee / noChange),
      };
    }
    return null;
  };

  if (coins?.length) {
    const result = plan(coins);
    if (!result) {
      throw new Error(
        `The selected coins do not cover ${amount} sats plus the fee${
          reserve ? ` and the ${reserve} sats the wallet must keep` : ''
        }`
      );
    }
    return result;
  }

  const pool = [...spendableCoins(utxos)].sort((a, b) => b.tokens - a.tokens);
  const selected: WalletUtxo[] = [];
  for (const coin of pool) {
    selected.push(coin);
    const result = plan(selected);
    if (result) return result;
  }
  throw new Error(
    `Confirmed wallet coins do not cover ${amount} sats plus the fee${
      reserve ? ` and the ${reserve} sats the wallet must keep` : ''
    }`
  );
};

/**
 * Everything to one address, minus the fee. When the wallet must keep a
 * reserve, it stays in a change output (LND's send-all does the same, to
 * a P2TR address).
 */
export const planSendAll = ({
  coins,
  feeRate,
  destVbytes,
  changeVbytes,
  reserve = 0,
  others = 0,
}: {
  coins: WalletUtxo[];
  feeRate: number;
  destVbytes: number;
  changeVbytes: number;
  reserve?: number;
  /** What the wallet keeps outside these coins */
  others?: number;
}): SendPlan => {
  const error = validateFeeRate(feeRate);
  if (error) throw new Error(error);
  if (!coins.length) throw new Error('There are no confirmed coins to send');
  const total = coins.reduce((s, u) => s + u.tokens, 0);
  const formats = coins.map(u => u.address_format);
  const keep = Math.max(0, reserve - others);
  const sizes = keep > 0 ? [destVbytes, changeVbytes] : [destVbytes];
  const vsize = estimateVsizeWith(formats, sizes);
  const fee = Math.ceil(feeRate * vsize) + 1;
  const change = keep > 0 ? Math.max(keep, CHANGE_DUST_LIMIT) : 0;
  const amount = total - fee - change;
  if (amount < CHANGE_DUST_LIMIT) {
    throw new Error(
      `The coins (${total} sats) do not cover the fee (${fee} sats)${
        change ? ` and the ${change} sats the wallet must keep` : ''
      }`
    );
  }
  return {
    inputs: coins,
    input_total: total,
    amount,
    fee,
    vsize,
    change,
    fee_rate: round3(fee / vsize),
  };
};

/** sat/vB from LND's estimate for a target, never under the relay floor. */
export const rateFromEstimate = (tokensPerVbyte?: number | null): number =>
  Math.max(MIN_FEE_RATE_SAT_VBYTE, round3(Number(tokensPerVbyte) || 1));

/**
 * Outpoints spent by the wallet's unconfirmed transactions. LND already
 * leaves them out of ListUnspent; this keeps them out of every coin list
 * also when it doesn't (a transaction the wallet stopped tracking, a lag
 * between a broadcast and the wallet seeing it).
 */
export const spentByPending = (
  transactions: {
    is_confirmed: boolean;
    inputs?: { transaction_id: string; transaction_vout: number }[];
  }[]
): Set<string> => {
  const spent = new Set<string>();
  for (const t of transactions) {
    if (t.is_confirmed) continue;
    for (const i of t.inputs || []) {
      spent.add(`${i.transaction_id}:${i.transaction_vout}`);
    }
  }
  return spent;
};

export const withoutSpent = <T extends WalletUtxo>(
  utxos: T[],
  spent: Set<string>
): T[] =>
  utxos.filter(u => !spent.has(`${u.transaction_id}:${u.transaction_vout}`));
