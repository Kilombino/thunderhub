/**
 * The HTLCs in flight on every channel, from LND's pending_htlcs (the
 * lightning package's pending_payments), one row each.
 */

export type RawPendingPayment = {
  id: string;
  in_channel?: string;
  in_payment?: number;
  is_forward?: boolean;
  is_outgoing: boolean;
  out_channel?: string;
  out_payment?: number;
  payment?: number;
  timeout: number;
  tokens: number;
};

export type ChannelWithHtlcs = {
  id: string;
  partner_public_key: string;
  pending_payments: RawPendingPayment[];
  /** Aliases of the channel (scid aliases, an id before a splice...) */
  other_ids?: string[];
};

/**
 * forward: we route it (in on one channel, out on another); payment: one
 * we send; receive: one paid to this node (an invoice, a hold invoice).
 * LND gives the paired channel of a forward (forwarding_channel); without
 * one, an outgoing HTLC is our own payment and an incoming one is paid to
 * us. unknown is kept for data that says neither.
 */
export type HtlcKind = 'forward' | 'payment' | 'receive' | 'unknown';

export type PendingHtlcRow = {
  channel_id: string;
  partner_public_key: string;
  is_outgoing: boolean;
  tokens: number;
  timeout: number;
  blocks_left: number;
  hash: string;
  kind: HtlcKind;
  /** For a forward: the channel on the other side, and its peer. */
  counterpart_channel?: string;
  counterpart_public_key?: string;
};

export const htlcKind = (p: RawPendingPayment): HtlcKind => {
  if (p.is_forward || p.in_channel || p.out_channel) return 'forward';
  if (typeof p.is_outgoing !== 'boolean') return 'unknown';
  return p.is_outgoing ? 'payment' : 'receive';
};

export const listPendingHtlcs = (
  channels: ChannelWithHtlcs[],
  height: number,
  /** Extra ids of channels, e.g. what a channel was called before a splice */
  aliases: Map<string, string> = new Map()
): PendingHtlcRow[] => {
  const byId = new Map<string, ChannelWithHtlcs>();
  for (const c of channels) {
    byId.set(c.id, c);
    for (const other of c.other_ids || []) byId.set(other, c);
  }
  for (const [alias, id] of aliases) {
    const c = byId.get(id);
    if (c && !byId.has(alias)) byId.set(alias, c);
  }
  // Where the same payment hash sits on each channel, by direction: the
  // other half of a forward, when LND names its channel by an id we don't
  // know (a forward's channel can be named by its id before a splice).
  const sides = new Map<string, ChannelWithHtlcs[]>();
  for (const c of channels) {
    for (const p of c.pending_payments || []) {
      const key = `${p.id}:${p.is_outgoing ? 'out' : 'in'}`;
      sides.set(key, [...(sides.get(key) || []), c]);
    }
  }

  const rows: PendingHtlcRow[] = [];
  for (const c of channels) {
    for (const p of c.pending_payments || []) {
      const kind = htlcKind(p);
      let counterpart: ChannelWithHtlcs | undefined;
      let counterpartId: string | undefined;
      if (kind === 'forward') {
        counterpartId = p.is_outgoing ? p.in_channel : p.out_channel;
        counterpart = counterpartId ? byId.get(counterpartId) : undefined;
        if (!counterpart) {
          const other = (
            sides.get(`${p.id}:${p.is_outgoing ? 'in' : 'out'}`) || []
          ).filter(o => o !== c);
          if (other.length === 1) counterpart = other[0];
        }
      }
      rows.push({
        channel_id: c.id,
        partner_public_key: c.partner_public_key,
        is_outgoing: p.is_outgoing,
        tokens: p.tokens,
        timeout: p.timeout,
        blocks_left: p.timeout - height,
        hash: p.id,
        kind,
        ...(counterpart || counterpartId
          ? {
              counterpart_channel: counterpart?.id || counterpartId,
              counterpart_public_key: counterpart?.partner_public_key,
            }
          : {}),
      });
    }
  }
  // Soonest to expire first.
  return rows.sort((a, b) => a.timeout - b.timeout || b.tokens - a.tokens);
};

export type HtlcTotals = {
  count: number;
  tokens: number;
  incoming_count: number;
  incoming_tokens: number;
  outgoing_count: number;
  outgoing_tokens: number;
};

export const htlcTotals = (
  payments: Pick<RawPendingPayment, 'is_outgoing' | 'tokens'>[]
): HtlcTotals =>
  payments.reduce(
    (t, p) => ({
      count: t.count + 1,
      tokens: t.tokens + p.tokens,
      incoming_count: t.incoming_count + (p.is_outgoing ? 0 : 1),
      incoming_tokens: t.incoming_tokens + (p.is_outgoing ? 0 : p.tokens),
      outgoing_count: t.outgoing_count + (p.is_outgoing ? 1 : 0),
      outgoing_tokens: t.outgoing_tokens + (p.is_outgoing ? p.tokens : 0),
    }),
    {
      count: 0,
      tokens: 0,
      incoming_count: 0,
      incoming_tokens: 0,
      outgoing_count: 0,
      outgoing_tokens: 0,
    }
  );

/** Feature bits 516/517: the peer raises the in-flight cap after a splice. */
export const INFLIGHT_CAP_BITS = [516, 517];

export const hasInflightCapFeature = (
  features?: { bit: number }[] | null
): boolean | null =>
  features ? features.some(f => INFLIGHT_CAP_BITS.includes(f.bit)) : null;
