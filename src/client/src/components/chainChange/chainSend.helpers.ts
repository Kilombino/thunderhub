import { ChainSendInput } from '@/graphql/types';

export type PickedCoin = { transaction_id: string; transaction_vout: number };

export const coinKey = (c: PickedCoin) =>
  `${c.transaction_id}:${c.transaction_vout}`;

/** The ticked coins of a list, in the list's order. */
export const pickedCoins = <T extends PickedCoin>(
  coins: T[],
  picked: Set<string>
): T[] => coins.filter(c => picked.has(coinKey(c)));

/** The send the on-chain forms describe: fee rate (decimals) or target. */
export const chainSendInput = ({
  address,
  sendAll,
  tokens,
  type,
  amount,
  coins,
  changeType,
}: {
  address: string;
  sendAll: boolean;
  tokens: number;
  type: string;
  amount: number;
  /** Coin control: spend exactly these */
  coins?: { transaction_id: string; transaction_vout: number }[];
  /** This send's change type (bc1q/bc1p); empty: the Settings one */
  changeType?: string | null;
}): ChainSendInput => ({
  address: address.trim(),
  ...(sendAll ? { send_all: true } : { tokens }),
  ...(type === 'target'
    ? { target_confirmations: Math.round(amount) }
    : { fee_rate: amount }),
  ...(coins?.length
    ? {
        outpoints: coins.map(c => ({
          transaction_id: c.transaction_id,
          transaction_vout: c.transaction_vout,
        })),
      }
    : {}),
  ...(changeType ? { change_type: changeType } : {}),
});
