/** Totals and filtering of the HTLC list. */

export type HtlcRow = {
  channel_id: string;
  partner_public_key: string;
  is_outgoing: boolean;
  tokens: number;
  hash: string;
  counterpart_channel?: string | null;
  counterpart_public_key?: string | null;
  alias?: string | null;
  counterpart_alias?: string | null;
};

export const htlcSummary = (rows: Pick<HtlcRow, 'is_outgoing' | 'tokens'>[]) =>
  rows.reduce(
    (t, r) => ({
      count: t.count + 1,
      tokens: t.tokens + r.tokens,
      incoming: t.incoming + (r.is_outgoing ? 0 : 1),
      outgoing: t.outgoing + (r.is_outgoing ? 1 : 0),
    }),
    { count: 0, tokens: 0, incoming: 0, outgoing: 0 }
  );

/** Matches the peer alias or key, either channel id or the hash. */
export const matchesHtlc = (row: HtlcRow, filter: string): boolean => {
  const q = filter.trim().toLowerCase();
  if (!q) return true;
  return [
    row.alias,
    row.counterpart_alias,
    row.partner_public_key,
    row.counterpart_public_key,
    row.channel_id,
    row.counterpart_channel,
    row.hash,
  ].some(v => !!v && v.toLowerCase().includes(q));
};

/** Few blocks left: the HTLC must settle or fail soon, or go on chain. */
export const SOON_BLOCKS = 24;
export const isSoon = (blocksLeft: number) => blocksLeft <= SOON_BLOCKS;
