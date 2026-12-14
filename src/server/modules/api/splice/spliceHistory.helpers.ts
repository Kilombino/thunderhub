import type { MempoolTx } from '../../../modules/mempool/mempool.service';

/**
 * Splice history of a channel, walked on chain: from the channel's first
 * funding outpoint, each splice transaction spends the previous funding
 * output and creates the next one, until the current channel point (open
 * channel), a pending splice or the closing transaction.
 */

export type Outpoint = { txid: string; vout: number };

export const parseOutpoint = (point?: string | null): Outpoint | null => {
  const m = /^([0-9a-f]{64}):(\d+)$/i.exec(point || '');
  return m ? { txid: m[1].toLowerCase(), vout: Number(m[2]) } : null;
};

/** Splice label LND puts on the wallet side of a splice: splice:<chan id>:in|out */
export const parseSpliceLabel = (
  label?: string | null
): { chanId: string; direction: 'in' | 'out' | null } | null => {
  const m = /^splice:(\d+)(?::(in|out))?/.exec(label || '');
  if (!m) return null;
  return { chanId: m[1], direction: (m[2] as 'in' | 'out') || null };
};

export type HistoryEntry = {
  txid: string;
  time: string | null;
  confirmed: boolean;
  block_height: number | null;
  capacity_before: number | null;
  capacity_after: number | null;
  amount: number | null;
  direction: string;
  fee: number | null;
  vsize: number | null;
  initiator: string | null;
  /** Deduced from wallet inputs/outputs, not told by LND */
  initiator_inferred?: boolean;
  labeled: boolean;
  approximate: boolean;
};

/**
 * Which output of a splice transaction funds the channel next. Known exactly
 * when it is the current or pending channel point, or when the next
 * transaction is known to spend it; otherwise the output with the same
 * script type as the previous funding output (largest if several).
 */
export const fundingOutput = (
  tx: MempoolTx,
  previousType: string | undefined,
  known: Outpoint[],
  spentBy: (vout: number) => string | undefined,
  nextTxids: Set<string>
): { vout: number; approximate: boolean } | null => {
  const exact = known.find(p => p.txid === tx.txid);
  if (exact) return { vout: exact.vout, approximate: false };

  const spentByNext = tx.vout.findIndex((_, vout) => {
    const by = spentBy(vout);
    return !!by && nextTxids.has(by);
  });
  if (spentByNext >= 0) return { vout: spentByNext, approximate: false };

  const candidates = tx.vout
    .map((o, vout) => ({ ...o, vout }))
    .filter(o => !previousType || o.scriptpubkey_type === previousType)
    .sort((a, b) => b.value - a.value);
  if (!candidates.length) return null;
  return { vout: candidates[0].vout, approximate: true };
};

export const vsizeOf = (tx: MempoolTx) => Math.ceil(tx.weight / 4);

export const entryFor = ({
  tx,
  before,
  after,
  labelDirection,
  initiator,
  approximate,
}: {
  tx: MempoolTx;
  before: number | null;
  after: number | null;
  labelDirection: string | null;
  initiator: string | null;
  approximate: boolean;
}): HistoryEntry => {
  const amount = before != null && after != null ? after - before : null;
  const direction =
    labelDirection || (amount == null ? 'unknown' : amount >= 0 ? 'in' : 'out');
  return {
    txid: tx.txid,
    time: tx.status?.block_time
      ? new Date(tx.status.block_time * 1000).toISOString()
      : null,
    confirmed: !!tx.status?.confirmed,
    block_height: tx.status?.block_height ?? null,
    capacity_before: before,
    capacity_after: after,
    amount,
    direction,
    fee: Number.isFinite(tx.fee) ? tx.fee : null,
    vsize: tx.weight ? vsizeOf(tx) : null,
    initiator,
    labeled: !!labelDirection,
    approximate,
  };
};
