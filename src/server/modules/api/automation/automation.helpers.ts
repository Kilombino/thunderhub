/**
 * Automation, in the spirit of CLBOSS and charge-lnd: fee rules by local
 * balance, circular rebalancing within a budget, channel-open suggestions
 * and idle-channel hints. Everything here is pure so it can be tested; the
 * service reads LND, calls these and, outside simulation, acts.
 */

export type FeeRule = { max_ratio: number; ppm: number };

export type AutomationConfig = {
  /** Only log and show what would be done. On by default. */
  simulate: boolean;
  fees: {
    enabled: boolean;
    interval_hours: number;
    min_ppm: number;
    max_ppm: number;
    base_fee_msat: number;
    /** Ordered by max_ratio: the first rule whose max_ratio >= ratio wins. */
    rules: FeeRule[];
    /** Inbound discount (negative inbound fee), ppm; 0 leaves it alone. */
    inbound_discount_ppm: number;
    /** A channel's policy changes at most once in this many hours. */
    min_hours_between_changes: number;
    /** Changes smaller than this (ppm) are not worth a channel_update. */
    min_change_ppm: number;
    overrides: Record<string, { ppm?: number; base_fee_msat?: number }>;
    exclude: string[];
  };
  rebalance: {
    enabled: boolean;
    interval_minutes: number;
    /** Local ratio band: above high is a source, below low a target. */
    low: number;
    high: number;
    target: number;
    max_fee_ppm: number;
    daily_budget_sats: number;
    max_amount_sats: number;
    min_amount_sats: number;
    max_attempts_per_run: number;
    exclude: string[];
  };
  opens: {
    /** off, suggest (default) or auto. */
    mode: 'off' | 'suggest' | 'auto';
    /** Auto opens move funds: they also need this explicit confirmation. */
    confirm_auto: boolean;
    interval_hours: number;
    channel_size_sats: number;
    max_channel_sats: number;
    max_per_day: number;
    max_per_week: number;
    /** On-chain sats that must always remain after an open. */
    reserve_sats: number;
    max_sat_per_vbyte: number;
    min_candidate_channels: number;
    exclude: string[];
  };
  idle: {
    days: number;
    /** A channel this one-sided (either way) counts as stuck. */
    one_sided_ratio: number;
  };
};

export const DEFAULT_CONFIG: AutomationConfig = {
  simulate: true,
  fees: {
    enabled: false,
    interval_hours: 6,
    min_ppm: 1,
    max_ppm: 2000,
    base_fee_msat: 1000,
    rules: [
      { max_ratio: 0.2, ppm: 800 },
      { max_ratio: 0.4, ppm: 400 },
      { max_ratio: 0.6, ppm: 200 },
      { max_ratio: 0.8, ppm: 100 },
      { max_ratio: 1, ppm: 50 },
    ],
    inbound_discount_ppm: 0,
    min_hours_between_changes: 24,
    min_change_ppm: 5,
    overrides: {},
    exclude: [],
  },
  rebalance: {
    enabled: false,
    interval_minutes: 60,
    low: 0.3,
    high: 0.7,
    target: 0.5,
    max_fee_ppm: 300,
    daily_budget_sats: 1000,
    max_amount_sats: 500000,
    min_amount_sats: 20000,
    max_attempts_per_run: 3,
    exclude: [],
  },
  opens: {
    mode: 'suggest',
    confirm_auto: false,
    interval_hours: 24,
    channel_size_sats: 5000000,
    max_channel_sats: 20000000,
    max_per_day: 1,
    max_per_week: 3,
    reserve_sats: 2000000,
    max_sat_per_vbyte: 2,
    min_candidate_channels: 5,
    exclude: [],
  },
  idle: { days: 30, one_sided_ratio: 0.98 },
};

const num = (value: unknown, fallback: number, min: number, max: number) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const int = (value: unknown, fallback: number, min: number, max: number) =>
  Math.round(num(value, fallback, min, max));

const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value
            .map(v => String(v || '').trim())
            .filter(v => v && v.length <= 80)
        ),
      ]
    : [];

/**
 * A stored or submitted config, every field checked and clamped, missing
 * ones from the defaults. Nothing outside these fields is kept.
 */
export const sanitizeConfig = (raw: unknown): AutomationConfig => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as any;
  const d = DEFAULT_CONFIG;
  const f = r.fees || {};
  const b = r.rebalance || {};
  const o = r.opens || {};
  const i = r.idle || {};

  const minPpm = int(f.min_ppm, d.fees.min_ppm, 0, 100000);
  const maxPpm = Math.max(minPpm, int(f.max_ppm, d.fees.max_ppm, 0, 100000));

  const rules: FeeRule[] = (
    Array.isArray(f.rules) && f.rules.length ? f.rules : d.fees.rules
  )
    .slice(0, 20)
    .map((rule: any) => ({
      max_ratio: num(rule?.max_ratio, 1, 0, 1),
      ppm: int(rule?.ppm, 0, 0, 100000),
    }))
    .sort((a: FeeRule, c: FeeRule) => a.max_ratio - c.max_ratio);

  const overrides: AutomationConfig['fees']['overrides'] = {};
  if (f.overrides && typeof f.overrides === 'object') {
    for (const [id, value] of Object.entries(f.overrides).slice(0, 500)) {
      const v = value as any;
      const entry: { ppm?: number; base_fee_msat?: number } = {};
      if (v?.ppm !== undefined && v?.ppm !== null && v?.ppm !== '')
        entry.ppm = int(v.ppm, 0, 0, 100000);
      if (
        v?.base_fee_msat !== undefined &&
        v?.base_fee_msat !== null &&
        v?.base_fee_msat !== ''
      )
        entry.base_fee_msat = int(v.base_fee_msat, 0, 0, 10000000);
      if (Object.keys(entry).length) overrides[String(id).trim()] = entry;
    }
  }

  const low = num(b.low, d.rebalance.low, 0, 1);
  const high = Math.max(low, num(b.high, d.rebalance.high, 0, 1));
  const minAmount = int(b.min_amount_sats, d.rebalance.min_amount_sats, 1, 1e9);

  const mode = ['off', 'suggest', 'auto'].includes(o.mode)
    ? o.mode
    : d.opens.mode;
  const size = int(o.channel_size_sats, d.opens.channel_size_sats, 20000, 1e10);

  return {
    simulate: r.simulate === undefined ? true : !!r.simulate,
    fees: {
      enabled: !!f.enabled,
      interval_hours: num(f.interval_hours, d.fees.interval_hours, 0.5, 168),
      min_ppm: minPpm,
      max_ppm: maxPpm,
      base_fee_msat: int(f.base_fee_msat, d.fees.base_fee_msat, 0, 10000000),
      rules,
      inbound_discount_ppm: int(f.inbound_discount_ppm, 0, 0, 100000),
      min_hours_between_changes: num(
        f.min_hours_between_changes,
        d.fees.min_hours_between_changes,
        0,
        24 * 30
      ),
      min_change_ppm: int(f.min_change_ppm, d.fees.min_change_ppm, 0, 100000),
      overrides,
      exclude: strings(f.exclude),
    },
    rebalance: {
      enabled: !!b.enabled,
      interval_minutes: num(
        b.interval_minutes,
        d.rebalance.interval_minutes,
        10,
        24 * 60
      ),
      low,
      high,
      target: Math.min(high, Math.max(low, num(b.target, 0.5, 0, 1))),
      max_fee_ppm: int(b.max_fee_ppm, d.rebalance.max_fee_ppm, 0, 100000),
      daily_budget_sats: int(
        b.daily_budget_sats,
        d.rebalance.daily_budget_sats,
        0,
        1e9
      ),
      max_amount_sats: Math.max(
        minAmount,
        int(b.max_amount_sats, d.rebalance.max_amount_sats, 1, 1e10)
      ),
      min_amount_sats: minAmount,
      max_attempts_per_run: int(
        b.max_attempts_per_run,
        d.rebalance.max_attempts_per_run,
        1,
        20
      ),
      exclude: strings(b.exclude),
    },
    opens: {
      mode,
      confirm_auto: mode === 'auto' && !!o.confirm_auto,
      interval_hours: num(o.interval_hours, d.opens.interval_hours, 1, 24 * 7),
      channel_size_sats: size,
      max_channel_sats: Math.max(
        size,
        int(o.max_channel_sats, d.opens.max_channel_sats, 20000, 1e10)
      ),
      max_per_day: int(o.max_per_day, d.opens.max_per_day, 0, 20),
      max_per_week: int(o.max_per_week, d.opens.max_per_week, 0, 100),
      reserve_sats: int(o.reserve_sats, d.opens.reserve_sats, 0, 1e12),
      max_sat_per_vbyte: num(
        o.max_sat_per_vbyte,
        d.opens.max_sat_per_vbyte,
        0.1,
        1000
      ),
      min_candidate_channels: int(
        o.min_candidate_channels,
        d.opens.min_candidate_channels,
        1,
        1000
      ),
      exclude: strings(o.exclude),
    },
    idle: {
      days: int(i.days, d.idle.days, 1, 365),
      one_sided_ratio: num(i.one_sided_ratio, d.idle.one_sided_ratio, 0.5, 1),
    },
  };
};

/** Share of a channel's balance on our side, 0 to 1. */
export const localRatio = (local: number, remote: number): number => {
  const total = local + remote;
  return total > 0 ? local / total : 0;
};

/** ppm the rules give for a local ratio, within min and max. */
export const ppmForRatio = (
  ratio: number,
  fees: AutomationConfig['fees']
): number => {
  const rule =
    fees.rules.find(r => ratio <= r.max_ratio) ||
    fees.rules[fees.rules.length - 1];
  const ppm = rule ? rule.ppm : fees.min_ppm;
  return Math.min(fees.max_ppm, Math.max(fees.min_ppm, ppm));
};

export type FeeChannel = {
  id: string;
  alias: string;
  local: number;
  remote: number;
  active: boolean;
  current_ppm: number;
  current_base_msat: number;
};

export type FeeProposal = {
  id: string;
  alias: string;
  ratio: number;
  current_ppm: number;
  current_base_msat: number;
  proposed_ppm: number;
  proposed_base_msat: number;
  /** update, same, small, recent, excluded or override. */
  reason: string;
  change: boolean;
};

/**
 * What the fee rules would set on each channel, and whether it is changed
 * now: not when excluded, when the change is below min_change_ppm, or when
 * the channel's policy changed less than min_hours_between_changes ago.
 */
export const proposeFees = (
  channels: FeeChannel[],
  fees: AutomationConfig['fees'],
  lastChange: Record<string, number>,
  now: number
): FeeProposal[] =>
  channels.map(channel => {
    const ratio = localRatio(channel.local, channel.remote);
    const base = {
      id: channel.id,
      alias: channel.alias,
      ratio,
      current_ppm: channel.current_ppm,
      current_base_msat: channel.current_base_msat,
    };
    if (fees.exclude.includes(channel.id)) {
      return {
        ...base,
        proposed_ppm: channel.current_ppm,
        proposed_base_msat: channel.current_base_msat,
        reason: 'excluded',
        change: false,
      };
    }
    const override = fees.overrides[channel.id];
    const proposed_ppm =
      override?.ppm !== undefined ? override.ppm : ppmForRatio(ratio, fees);
    const proposed_base_msat =
      override?.base_fee_msat !== undefined
        ? override.base_fee_msat
        : fees.base_fee_msat;

    const ppmDelta = Math.abs(proposed_ppm - channel.current_ppm);
    const baseChanged = proposed_base_msat !== channel.current_base_msat;
    if (!ppmDelta && !baseChanged) {
      return {
        ...base,
        proposed_ppm,
        proposed_base_msat,
        reason: 'same',
        change: false,
      };
    }
    if (ppmDelta < fees.min_change_ppm && !baseChanged && !override) {
      return {
        ...base,
        proposed_ppm,
        proposed_base_msat,
        reason: 'small',
        change: false,
      };
    }
    const last = lastChange[channel.id];
    if (last && now - last < fees.min_hours_between_changes * 3600 * 1000) {
      return {
        ...base,
        proposed_ppm,
        proposed_base_msat,
        reason: 'recent',
        change: false,
      };
    }
    return {
      ...base,
      proposed_ppm,
      proposed_base_msat,
      reason: override ? 'override' : 'update',
      change: true,
    };
  });

export type RebalanceChannel = {
  id: string;
  alias: string;
  partner_public_key: string;
  local: number;
  remote: number;
  active: boolean;
  /** Our outbound fee on the channel: what a target earns per routed sat. */
  fee_ppm: number;
};

export type RebalancePlan = {
  from_id: string;
  from_alias: string;
  to_id: string;
  to_alias: string;
  to_public_key: string;
  amount: number;
  max_fee_ppm: number;
  max_fee: number;
};

/**
 * Pairs a channel too full on our side (above high) with one too empty
 * (below low), moving what brings either nearer the target ratio, within
 * min/max amounts. The fee limit is below what the target channel earns,
 * so a rebalance can pay for itself, and within max_fee_ppm.
 */
export const planRebalances = (
  channels: RebalanceChannel[],
  cfg: AutomationConfig['rebalance']
): RebalancePlan[] => {
  const usable = channels.filter(
    c => c.active && !cfg.exclude.includes(c.id) && c.local + c.remote > 0
  );
  const sources = usable
    .filter(c => localRatio(c.local, c.remote) > cfg.high)
    .sort(
      (a, b) => localRatio(b.local, b.remote) - localRatio(a.local, a.remote)
    );
  const targets = usable
    .filter(c => localRatio(c.local, c.remote) < cfg.low && c.fee_ppm > 1)
    .sort(
      (a, b) => localRatio(a.local, a.remote) - localRatio(b.local, b.remote)
    );

  const excess = new Map(
    sources.map(c => [
      c.id,
      Math.floor(c.local - cfg.target * (c.local + c.remote)),
    ])
  );
  const plans: RebalancePlan[] = [];

  for (const to of targets) {
    if (plans.length >= cfg.max_attempts_per_run) break;
    const deficit = Math.floor(cfg.target * (to.local + to.remote) - to.local);
    const from = sources.find(
      s => (excess.get(s.id) || 0) >= cfg.min_amount_sats
    );
    if (!from) break;
    const amount = Math.min(
      deficit,
      excess.get(from.id) || 0,
      cfg.max_amount_sats
    );
    if (amount < cfg.min_amount_sats) continue;
    const maxFeePpm = Math.min(cfg.max_fee_ppm, to.fee_ppm - 1);
    if (maxFeePpm <= 0) continue;
    excess.set(from.id, (excess.get(from.id) || 0) - amount);
    plans.push({
      from_id: from.id,
      from_alias: from.alias,
      to_id: to.id,
      to_alias: to.alias,
      to_public_key: to.partner_public_key,
      amount,
      max_fee_ppm: maxFeePpm,
      max_fee: Math.floor((amount * maxFeePpm) / 1e6),
    });
  }
  return plans;
};

/**
 * The fee one rebalance may pay: its own limit, never more than what is
 * left of today's budget. 0 means it must not run.
 */
export const feeWithinBudget = (
  maxFee: number,
  dailyBudget: number,
  spentToday: number
): number => Math.max(0, Math.min(maxFee, dailyBudget - spentToday));

export type GraphNode = {
  public_key: string;
  alias: string;
  updated_at?: string;
  sockets: string[];
  features: { bit: number }[];
};

export type GraphChannel = {
  capacity: number;
  policies: {
    public_key: string;
    fee_rate?: number;
    is_disabled?: boolean;
  }[];
};

export type Candidate = {
  public_key: string;
  alias: string;
  channels: number;
  capacity: number;
  median_fee_ppm: number;
  updated_at: string | null;
  splice: boolean;
  score: number;
};

/** option_splice in lightning-fork's node features (bits 62/63). */
const SPLICE_BITS = [62, 63];

const median = (values: number[]): number => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/**
 * Ranks nodes of the graph to open a channel to: well connected (channels
 * and capacity, log-scaled), recently updated, with sane fees, a bonus for
 * splicing. Leaves out ourselves, current peers, excluded keys, nodes with
 * too few channels and nodes with no address to connect to.
 */
export const rankCandidates = (
  graph: { nodes: GraphNode[]; channels: GraphChannel[] },
  self: string,
  peers: Set<string>,
  cfg: AutomationConfig['opens'],
  now: number,
  limit = 20
): Candidate[] => {
  const stats = new Map<
    string,
    { channels: number; capacity: number; fees: number[] }
  >();
  for (const channel of graph.channels) {
    for (const policy of channel.policies || []) {
      if (!policy?.public_key) continue;
      const s = stats.get(policy.public_key) || {
        channels: 0,
        capacity: 0,
        fees: [],
      };
      s.channels += 1;
      s.capacity += channel.capacity || 0;
      if (!policy.is_disabled && typeof policy.fee_rate === 'number')
        s.fees.push(policy.fee_rate);
      stats.set(policy.public_key, s);
    }
  }

  const candidates: Candidate[] = [];
  for (const node of graph.nodes) {
    const key = node.public_key;
    if (key === self || peers.has(key) || cfg.exclude.includes(key)) continue;
    if (!node.sockets?.length) continue;
    const s = stats.get(key);
    if (!s || s.channels < cfg.min_candidate_channels) continue;

    const feePpm = median(s.fees);
    const updated = node.updated_at ? Date.parse(node.updated_at) : NaN;
    const ageDays = Number.isFinite(updated)
      ? (now - updated) / 86400000
      : Infinity;
    // Full marks within 2 days, none after 14.
    const fresh = Math.max(0, Math.min(1, (14 - ageDays) / 12));
    const feeSane = feePpm >= 0 && feePpm <= 2000 ? 1 : 0.3;
    const splice = (node.features || []).some(f => SPLICE_BITS.includes(f.bit));

    const score =
      (Math.log10(1 + s.channels) * 30 +
        Math.log10(1 + s.capacity / 1e6) * 20 +
        fresh * 25 +
        (splice ? 10 : 0)) *
      feeSane;

    candidates.push({
      public_key: key,
      alias: node.alias || key.slice(0, 16),
      channels: s.channels,
      capacity: s.capacity,
      median_fee_ppm: Math.round(feePpm),
      updated_at: Number.isFinite(updated)
        ? new Date(updated).toISOString()
        : null,
      splice,
      score: Math.round(score * 10) / 10,
    });
  }
  return candidates.sort((a, b) => b.score - a.score).slice(0, limit);
};

/** Rough vbytes of a single-input channel open with change. */
export const OPEN_VBYTES = 155;

/**
 * Whether an automatic open may go ahead now: auto mode with its explicit
 * confirmation, under the daily and weekly counts, at most max_sat_per_vbyte,
 * and leaving the on-chain reserve untouched after the channel and its fee.
 */
export const openDecision = (args: {
  cfg: AutomationConfig['opens'];
  onchain_confirmed: number;
  opens_today: number;
  opens_week: number;
  sat_per_vbyte: number;
}): { ok: boolean; reason: string; amount: number } => {
  const { cfg } = args;
  const amount = Math.min(cfg.channel_size_sats, cfg.max_channel_sats);
  if (cfg.mode !== 'auto') return { ok: false, reason: 'not_auto', amount };
  if (!cfg.confirm_auto) return { ok: false, reason: 'not_confirmed', amount };
  if (args.opens_today >= cfg.max_per_day)
    return { ok: false, reason: 'day_limit', amount };
  if (args.opens_week >= cfg.max_per_week)
    return { ok: false, reason: 'week_limit', amount };
  if (args.sat_per_vbyte > cfg.max_sat_per_vbyte)
    return { ok: false, reason: 'fee_too_high', amount };
  const fee = Math.ceil(args.sat_per_vbyte * OPEN_VBYTES);
  if (args.onchain_confirmed - amount - fee < cfg.reserve_sats)
    return { ok: false, reason: 'reserve', amount };
  return { ok: true, reason: 'ok', amount };
};

export type IdleChannel = {
  id: string;
  alias: string;
  ratio: number;
  last_forward: string | null;
  /** no_forwards or one_sided. */
  reason: string;
  /** close or reduce (splice-out): only ever a suggestion. */
  suggestion: string;
};

/**
 * Channels doing nothing: no forward in `days` (in either direction) since
 * at least that long, or stuck almost all on one side. Older than `days`
 * only, so new channels aren't flagged.
 */
export const idleChannels = (
  channels: {
    id: string;
    alias: string;
    local: number;
    remote: number;
    opened_at: number | null;
  }[],
  lastForward: Record<string, number>,
  cfg: AutomationConfig['idle'],
  now: number
): IdleChannel[] => {
  const window = cfg.days * 86400000;
  const result: IdleChannel[] = [];
  for (const channel of channels) {
    if (channel.opened_at && now - channel.opened_at < window) continue;
    const ratio = localRatio(channel.local, channel.remote);
    const last = lastForward[channel.id];
    const lastIso = last ? new Date(last).toISOString() : null;
    if (!last || now - last > window) {
      result.push({
        id: channel.id,
        alias: channel.alias,
        ratio,
        last_forward: lastIso,
        reason: 'no_forwards',
        suggestion: ratio > 0.5 ? 'reduce' : 'close',
      });
    } else if (
      ratio >= cfg.one_sided_ratio ||
      ratio <= 1 - cfg.one_sided_ratio
    ) {
      result.push({
        id: channel.id,
        alias: channel.alias,
        ratio,
        last_forward: lastIso,
        reason: 'one_sided',
        suggestion: ratio > 0.5 ? 'reduce' : 'close',
      });
    }
  }
  return result;
};

/** Start of the UTC day of a time, ms. */
export const dayStart = (now: number) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};
