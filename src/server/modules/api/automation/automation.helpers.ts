/**
 * Automation, in the spirit of CLBOSS and charge-lnd: fee rules by local
 * balance, circular rebalancing within a budget, channel-open suggestions
 * and idle-channel hints. Everything here is pure so it can be tested; the
 * service reads LND, calls these and, outside simulation, acts.
 */

export type FeeRule = { max_ratio: number; ppm: number };

/** A channel picked as a rebalance target, with its own settings. */
export type RebalanceTarget = {
  id: string;
  /** Rebalance while the channel's inbound share is at least this (%). */
  inbound_target_pct?: number;
  /** Max fee, as a % of our own fee on this channel. */
  max_cost_pct?: number;
  /** Sats per attempt; empty: amount_pct of the capacity. */
  amount_sats?: number;
};

export type AutomationConfig = {
  /** Only log and show what would be done. On by default. */
  simulate: boolean;
  fees: {
    enabled: boolean;
    /**
     * proportional (charge-lnd): linear in the local share, max_ppm when
     * empty, min_ppm when full. bands: the rules below.
     */
    strategy: 'proportional' | 'bands';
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
    /**
     * targets (LNDg's auto-rebalancer): only the chosen channels are filled,
     * from channels with enough outbound. band: any channel below `low` is
     * filled from any channel above `high`.
     */
    strategy: 'targets' | 'band';
    interval_minutes: number;
    // --- targets strategy
    /** A channel is a source with at least this outbound share (%). */
    source_outbound_pct: number;
    /** Inbound share (%) a target keeps being filled at, if it sets none. */
    default_inbound_target_pct: number;
    /** Sats per attempt as a % of the target's capacity. */
    amount_pct: number;
    /** Max fee as a % of our fee on the target, if it sets none. */
    max_cost_pct: number;
    /** After a failed attempt a target waits this long (minutes). */
    wait_minutes: number;
    /** How long one payment attempt may take (minutes). */
    attempt_minutes: number;
    /** After a success try again 21 % bigger; after a failure, halve. */
    rapid_fire: boolean;
    /** Private channels can be sources and targets (LNDg: no). */
    include_private: boolean;
    targets: RebalanceTarget[];
    // --- band strategy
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
  closes: {
    enabled: boolean;
    /** Real automatic closes also need this explicit confirmation. */
    confirm_auto: boolean;
    interval_hours: number;
    /** Only these channels can ever be closed automatically (opt-in). */
    allowed: string[];
    /** Every enabled criterion must be met (else any one is enough). */
    require_all: boolean;
    /** No forwards in this many days; 0 = not a criterion. */
    no_forwards_days: number;
    /** Local share at least high_pct or at most low_pct for one_sided_days. */
    one_sided_high_pct: number;
    one_sided_low_pct: number;
    one_sided_days: number;
    /** Peer offline this many days: only an alert, never a force close. */
    offline_days: number;
    /** Earned less than this over earned_days; 0 = not a criterion. */
    min_earned_sats: number;
    earned_days: number;
    /** Cooperative close fee, whole sat/vB (LND closes don't go below 1). */
    max_sat_per_vbyte: number;
    max_per_week: number;
    /** Channels younger than this are never closed. */
    min_age_days: number;
  };
};

export const DEFAULT_CONFIG: AutomationConfig = {
  simulate: true,
  fees: {
    enabled: false,
    strategy: 'proportional',
    interval_hours: 6,
    min_ppm: 1,
    max_ppm: 500,
    base_fee_msat: 1000,
    rules: [
      { max_ratio: 0.2, ppm: 400 },
      { max_ratio: 0.4, ppm: 300 },
      { max_ratio: 0.6, ppm: 200 },
      { max_ratio: 0.8, ppm: 100 },
      { max_ratio: 1, ppm: 1 },
    ],
    inbound_discount_ppm: 0,
    min_hours_between_changes: 0,
    min_change_ppm: 50,
    overrides: {},
    exclude: [],
  },
  rebalance: {
    enabled: false,
    strategy: 'targets',
    interval_minutes: 5,
    source_outbound_pct: 75,
    default_inbound_target_pct: 60,
    amount_pct: 3,
    max_cost_pct: 40,
    wait_minutes: 30,
    attempt_minutes: 5,
    rapid_fire: true,
    include_private: false,
    targets: [],
    low: 0.3,
    high: 0.7,
    target: 0.5,
    max_fee_ppm: 200,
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
  closes: {
    enabled: false,
    confirm_auto: false,
    interval_hours: 6,
    allowed: [],
    require_all: false,
    no_forwards_days: 30,
    one_sided_high_pct: 98,
    one_sided_low_pct: 2,
    one_sided_days: 30,
    offline_days: 7,
    min_earned_sats: 0,
    earned_days: 30,
    max_sat_per_vbyte: 2,
    max_per_week: 1,
    min_age_days: 30,
  },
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

const sanitizeTargets = (value: unknown): RebalanceTarget[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: RebalanceTarget[] = [];
  for (const raw of value.slice(0, 500)) {
    const id = String((raw as any)?.id || '').trim();
    if (!id || id.length > 40 || seen.has(id)) continue;
    seen.add(id);
    const t: RebalanceTarget = { id };
    const r = raw as any;
    if (r.inbound_target_pct != null && r.inbound_target_pct !== '')
      t.inbound_target_pct = num(r.inbound_target_pct, 60, 1, 100);
    if (r.max_cost_pct != null && r.max_cost_pct !== '')
      t.max_cost_pct = num(r.max_cost_pct, 40, 0, 1000);
    if (r.amount_sats != null && r.amount_sats !== '')
      t.amount_sats = int(r.amount_sats, 0, 1000, 1e10);
    result.push(t);
  }
  return result;
};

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
  const k = r.closes || {};
  const dk = d.closes;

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
      strategy: f.strategy === 'bands' ? 'bands' : 'proportional',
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
      strategy: b.strategy === 'band' ? 'band' : 'targets',
      interval_minutes: num(
        b.interval_minutes,
        d.rebalance.interval_minutes,
        1,
        24 * 60
      ),
      source_outbound_pct: num(
        b.source_outbound_pct,
        d.rebalance.source_outbound_pct,
        0,
        100
      ),
      default_inbound_target_pct: num(
        b.default_inbound_target_pct,
        d.rebalance.default_inbound_target_pct,
        1,
        100
      ),
      amount_pct: num(b.amount_pct, d.rebalance.amount_pct, 0.01, 100),
      max_cost_pct: num(b.max_cost_pct, d.rebalance.max_cost_pct, 0, 1000),
      wait_minutes: num(b.wait_minutes, d.rebalance.wait_minutes, 0, 7 * 1440),
      attempt_minutes: num(
        b.attempt_minutes,
        d.rebalance.attempt_minutes,
        0.5,
        60
      ),
      rapid_fire: b.rapid_fire === undefined ? true : !!b.rapid_fire,
      include_private: !!b.include_private,
      targets: sanitizeTargets(b.targets),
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
    closes: {
      enabled: !!k.enabled,
      confirm_auto: !!k.confirm_auto,
      interval_hours: num(k.interval_hours, dk.interval_hours, 1, 24 * 7),
      allowed: strings(k.allowed),
      require_all: !!k.require_all,
      no_forwards_days: int(k.no_forwards_days, dk.no_forwards_days, 0, 365),
      one_sided_high_pct: num(
        k.one_sided_high_pct,
        dk.one_sided_high_pct,
        50,
        100
      ),
      one_sided_low_pct: num(k.one_sided_low_pct, dk.one_sided_low_pct, 0, 50),
      one_sided_days: int(k.one_sided_days, dk.one_sided_days, 0, 365),
      offline_days: int(k.offline_days, dk.offline_days, 0, 365),
      min_earned_sats: int(k.min_earned_sats, 0, 0, 1e9),
      earned_days: int(k.earned_days, dk.earned_days, 1, 365),
      max_sat_per_vbyte: int(
        k.max_sat_per_vbyte,
        dk.max_sat_per_vbyte,
        1,
        1000
      ),
      max_per_week: int(k.max_per_week, dk.max_per_week, 0, 50),
      min_age_days: int(k.min_age_days, dk.min_age_days, 0, 3650),
    },
  };
};

/** Share of a channel's balance on our side, 0 to 1. */
export const localRatio = (local: number, remote: number): number => {
  const total = local + remote;
  return total > 0 ? local / total : 0;
};

/**
 * charge-lnd's proportional strategy, exactly: int(min + (1 - ratio) *
 * (max - min)), truncated, never below 0.
 */
export const proportionalPpm = (
  ratio: number,
  min: number,
  max: number
): number => Math.max(0, Math.trunc(min + (1.0 - ratio) * (max - min)));

/** ppm the strategy gives for a local ratio. */
export const ppmForRatio = (
  ratio: number,
  fees: AutomationConfig['fees']
): number => {
  if (fees.strategy === 'proportional') {
    return proportionalPpm(ratio, fees.min_ppm, fees.max_ppm);
  }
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

export type TargetChannel = {
  id: string;
  alias: string;
  partner_public_key: string;
  capacity: number;
  local: number;
  remote: number;
  /** Sats in outgoing / incoming HTLCs. */
  pending_out: number;
  pending_in: number;
  active: boolean;
  private: boolean;
  /** Our fee on the channel and the peer's fee towards us. */
  fee_ppm: number;
  peer_fee_ppm: number;
};

export type TargetPlan = {
  to_id: string;
  to_alias: string;
  to_public_key: string;
  /** Channels it may leave through, most outbound first. */
  sources: string[];
  source_aliases: string[];
  amount: number;
  fee_ppm: number;
  /** Fee limit in msat: fee_ppm of the amount. */
  max_fee_msat: number;
  inbound_pct: number;
};

/** LNDg's integer percent: floor(part * 100 / capacity). */
const percent = (part: number, capacity: number) =>
  capacity > 0 ? Math.floor((part * 100) / capacity) : 0;

/**
 * LNDg's auto-rebalancer (auto_schedule), the same arithmetic:
 * - sources: active channels that aren't targets, with outbound
 *   floor((local + pending out - amount) * 100 / capacity) >=
 *   source_outbound_pct, i.e. still there after sending the amount
 *   (run_rebalancer's get_out_cans);
 * - a target is filled while its inbound floor((remote + pending in) * 100
 *   / capacity) is at least its inbound target, most inbound first;
 * - fee rate: min(max_fee_ppm, trunc(our fee * max cost % / 100)), above 0
 *   and above the peer's own fee towards us;
 * - amount: the target's own or amount_pct of its capacity;
 * - a target waits wait_minutes after a failed attempt, none after a
 *   success (the log decides, see waitingTargets);
 * - private channels only when include_private (LNDg leaves them out).
 * Sources exclude channels with the target's own peer.
 */
export const planTargetRebalances = (
  channels: TargetChannel[],
  cfg: AutomationConfig['rebalance'],
  waiting: Set<string> = new Set()
): TargetPlan[] => {
  const usable = channels.filter(
    c => c.active && c.capacity > 0 && (cfg.include_private || !c.private)
  );
  const targets = new Map(cfg.targets.map(t => [t.id, t]));
  const sources = usable
    .filter(
      c =>
        !targets.has(c.id) &&
        percent(c.local + c.pending_out, c.capacity) >= cfg.source_outbound_pct
    )
    .sort(
      (a, b) =>
        (b.local + b.pending_out) / b.capacity -
        (a.local + a.pending_out) / a.capacity
    );

  const plans: (TargetPlan & { can: number })[] = [];
  for (const channel of usable) {
    const target = targets.get(channel.id);
    if (!target || waiting.has(channel.id)) continue;
    const inboundTarget =
      target.inbound_target_pct ?? cfg.default_inbound_target_pct;
    const inbound = percent(
      channel.remote + channel.pending_in,
      channel.capacity
    );
    const can = inbound / inboundTarget;
    if (Math.floor(can) < 1) continue;
    const maxCost = target.max_cost_pct ?? cfg.max_cost_pct;
    const feePpm = Math.min(
      cfg.max_fee_ppm,
      Math.trunc(channel.fee_ppm * (maxCost / 100))
    );
    if (feePpm <= 0 || feePpm <= channel.peer_fee_ppm) continue;
    const amount =
      target.amount_sats ||
      Math.trunc((channel.capacity * cfg.amount_pct) / 100);
    const maxFeeMsat = Math.round((feePpm * amount) / 1000);
    if (maxFeeMsat <= 0) continue;
    // As LNDg sends it: a source must still be at the threshold after
    // giving the whole amount.
    const from = sources.filter(
      s =>
        s.partner_public_key !== channel.partner_public_key &&
        percent(s.local + s.pending_out - amount, s.capacity) >=
          cfg.source_outbound_pct
    );
    if (!from.length) continue;
    plans.push({
      to_id: channel.id,
      to_alias: channel.alias,
      to_public_key: channel.partner_public_key,
      sources: from.map(s => s.id),
      source_aliases: from.map(s => s.alias),
      amount,
      fee_ppm: feePpm,
      max_fee_msat: maxFeeMsat,
      inbound_pct: inbound,
      can,
    });
  }
  return plans
    .sort((a, b) => b.can - a.can)
    .map(plan => {
      const result: TargetPlan & { can?: number } = { ...plan };
      delete result.can;
      return result;
    });
};

/**
 * Targets still waiting after their last attempt: a failed one waits
 * wait_minutes from when it ended, a successful one doesn't (LNDg).
 * Rounds that fail one after another wait longer (Kilombino, 19 Dec 2026:
 * a target with no route at its fee limit was tried every 18 minutes all
 * night): the second failed round in a row waits 1 h, then 2, 4, 8 and at
 * most 12 h, never less than wait_minutes. A round is the attempts of one
 * run, which follow each other within a few minutes.
 */
export const ROUND_GAP_MS = 5 * 60 * 1000;
export const BACKOFF_MAX_MINUTES = 12 * 60;

export const failedRoundsWait = (rounds: number, waitMinutes: number) =>
  rounds <= 1
    ? waitMinutes
    : Math.max(
        waitMinutes,
        Math.min(BACKOFF_MAX_MINUTES, 60 * 2 ** Math.min(rounds - 2, 10))
      );

export const waitingTargets = (
  attempts: { target: string; at: number; ok: boolean }[],
  waitMinutes: number,
  now: number
): Set<string> => {
  const byTarget = new Map<string, { at: number; ok: boolean }[]>();
  for (const a of attempts) {
    const list = byTarget.get(a.target) || [];
    list.push(a);
    byTarget.set(a.target, list);
  }
  const waiting = new Set<string>();
  for (const [target, list] of byTarget) {
    list.sort((x, y) => y.at - x.at);
    if (list[0].ok) continue;
    // failed rounds in a row, newest first, back to the last success
    let rounds = 0;
    let previous = Infinity;
    for (const a of list) {
      if (a.ok) break;
      if (previous - a.at > ROUND_GAP_MS) rounds++;
      previous = a.at;
    }
    if (now - list[0].at <= failedRoundsWait(rounds, waitMinutes) * 60 * 1000)
      waiting.add(target);
  }
  return waiting;
};

/** LNDg's rapid fire: 21 % more after a success, half after a failure. */
export const nextRapidFire = (
  amount: number,
  success: boolean
): number | null => {
  if (success) return Math.trunc(amount * 1.21);
  return amount > 69420 ? Math.trunc(amount / 2) : null;
};

/** A numeric LND channel id as block x tx x output. */
export const scidFromNumber = (value: string | number): string => {
  const id = BigInt(value);
  const block = id / BigInt(2 ** 40);
  const tx = (id / BigInt(2 ** 16)) % BigInt(2 ** 24);
  const out = id % BigInt(2 ** 16);
  return `${block}x${tx}x${out}`;
};

/**
 * Settings imported from charge-lnd (its INI [default] section with
 * strategy = proportional) and LNDg (LocalSettings AR-* and the channels
 * with auto_rebalance on), on top of the current config. Modules keep
 * their on/off and simulation as they are.
 */
export const importSettings = (
  current: AutomationConfig,
  input: {
    charge_lnd?: string | null;
    lndg?: {
      settings?: Record<string, string | number>;
      targets?: {
        chan_id: string | number;
        ar_in_target?: number;
        ar_max_cost?: number;
        ar_amt_target?: number;
      }[];
    } | null;
  }
): { config: AutomationConfig; notes: string[] } => {
  const cfg: AutomationConfig = JSON.parse(JSON.stringify(current));
  const notes: string[] = [];

  if (input.charge_lnd) {
    const section: Record<string, string> = {};
    let inDefault = false;
    for (const raw of input.charge_lnd.split(/\r?\n/)) {
      const line = raw.replace(/[#;].*$/, '').trim();
      if (!line) continue;
      const header = /^\[(.+)\]$/.exec(line);
      if (header) {
        inDefault = header[1].trim() === 'default';
        if (!inDefault) notes.push(`charge-lnd [${header[1]}] not imported`);
        continue;
      }
      const kv = /^([^=]+)=(.*)$/.exec(line);
      if (inDefault && kv) section[kv[1].trim()] = kv[2].trim();
    }
    if (section.strategy && section.strategy !== 'proportional') {
      notes.push(`charge-lnd strategy ${section.strategy} not supported`);
    } else {
      cfg.fees.strategy = 'proportional';
      if (section.min_fee_ppm) cfg.fees.min_ppm = Number(section.min_fee_ppm);
      if (section.max_fee_ppm) cfg.fees.max_ppm = Number(section.max_fee_ppm);
      if (section.base_fee_msat)
        cfg.fees.base_fee_msat = Number(section.base_fee_msat);
      cfg.fees.min_change_ppm = section.min_fee_ppm_delta
        ? Number(section.min_fee_ppm_delta)
        : 10;
      cfg.fees.min_hours_between_changes = 0;
      notes.push('charge-lnd [default] imported');
    }
  }

  if (input.lndg) {
    const s = input.lndg.settings || {};
    const n = (key: string) =>
      s[key] !== undefined && s[key] !== '' ? Number(s[key]) : undefined;
    const r = cfg.rebalance;
    r.strategy = 'targets';
    // LNDg looks for work every few seconds; the wait period paces it.
    r.interval_minutes = Math.min(r.interval_minutes, 5);
    r.source_outbound_pct = n('AR-Outbound%') ?? r.source_outbound_pct;
    r.amount_pct = n('AR-Target%') ?? r.amount_pct;
    r.max_cost_pct = n('AR-MaxCost%') ?? r.max_cost_pct;
    r.max_fee_ppm = n('AR-MaxFeeRate') ?? r.max_fee_ppm;
    r.wait_minutes = n('AR-WaitPeriod') ?? r.wait_minutes;
    r.attempt_minutes = n('AR-Time') ?? r.attempt_minutes;
    if (n('AR-Variance')) notes.push('LNDg AR-Variance not imported (0 here)');
    r.targets = (input.lndg.targets || []).map(t => ({
      id: scidFromNumber(t.chan_id),
      ...(t.ar_in_target != null ? { inbound_target_pct: t.ar_in_target } : {}),
      ...(t.ar_max_cost != null ? { max_cost_pct: t.ar_max_cost } : {}),
      ...(t.ar_amt_target ? { amount_sats: t.ar_amt_target } : {}),
    }));
    notes.push(`LNDg: ${r.targets.length} targets imported`);
  }

  return { config: sanitizeConfig(cfg), notes };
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

/** When each channel started being offline or one-sided (ms), kept. */
export type CloseWatch = Record<
  string,
  { offline_since?: number; one_sided_since?: number }
>;

const isOneSided = (
  local: number,
  remote: number,
  cfg: AutomationConfig['closes']
) => {
  const share = localRatio(local, remote) * 100;
  return share >= cfg.one_sided_high_pct || share <= cfg.one_sided_low_pct;
};

/** Starts or clears each channel's offline and one-sided clocks. */
export const updateCloseWatch = (
  previous: CloseWatch,
  channels: { id: string; active: boolean; local: number; remote: number }[],
  cfg: AutomationConfig['closes'],
  now: number
): CloseWatch => {
  const next: CloseWatch = {};
  for (const c of channels) {
    const before = previous[c.id] || {};
    const entry: CloseWatch[string] = {};
    if (!c.active) entry.offline_since = before.offline_since || now;
    if (isOneSided(c.local, c.remote, cfg))
      entry.one_sided_since = before.one_sided_since || now;
    if (entry.offline_since || entry.one_sided_since) next[c.id] = entry;
  }
  return next;
};

export type CloseChannel = {
  id: string;
  alias: string;
  partner_public_key: string;
  local: number;
  remote: number;
  active: boolean;
  opened_at: number | null;
  pending_htlcs: number;
  pending_splice: boolean;
};

export type CloseDecision = {
  id: string;
  alias: string;
  /** no_forwards, one_sided, offline, low_earnings. */
  criteria: string[];
  /**
   * close, alert (offline or a rebalance target: tell, never close), or
   * skip with a reason: healthy, too_new, htlcs, splice, week_limit.
   */
  decision: 'close' | 'alert' | 'skip';
  reason: string;
};

/**
 * Which opted-in channels would be closed now, and why. Every enabled
 * criterion is checked; with require_all all of them must be met, else
 * one is enough. Never: a channel not opted in, younger than min_age_days,
 * with HTLCs in flight or a splice pending, past the weekly limit. An
 * offline peer or the last channel to a peer that is a rebalance target
 * only gives an alert.
 */
export const closeDecisions = (args: {
  channels: CloseChannel[];
  cfg: AutomationConfig['closes'];
  watch: CloseWatch;
  lastForward: Record<string, number>;
  earned: Record<string, number>;
  rebalanceTargets: string[];
  closesThisWeek: number;
  now: number;
}): CloseDecision[] => {
  const { cfg, now } = args;
  const day = 86400000;
  const perPeer = new Map<string, number>();
  for (const c of args.channels)
    perPeer.set(
      c.partner_public_key,
      (perPeer.get(c.partner_public_key) || 0) + 1
    );
  let closes = args.closesThisWeek;
  const result: CloseDecision[] = [];

  for (const c of args.channels) {
    if (!cfg.allowed.includes(c.id)) continue;
    const base = { id: c.id, alias: c.alias };
    const watch = args.watch[c.id] || {};
    const checks: [string, boolean, boolean][] = [];
    if (cfg.no_forwards_days > 0) {
      const last = args.lastForward[c.id];
      checks.push([
        'no_forwards',
        true,
        !last || now - last > cfg.no_forwards_days * day,
      ]);
    }
    if (cfg.one_sided_days > 0) {
      checks.push([
        'one_sided',
        true,
        !!watch.one_sided_since &&
          now - watch.one_sided_since >= cfg.one_sided_days * day,
      ]);
    }
    if (cfg.offline_days > 0) {
      checks.push([
        'offline',
        true,
        !!watch.offline_since &&
          now - watch.offline_since >= cfg.offline_days * day,
      ]);
    }
    if (cfg.min_earned_sats > 0) {
      checks.push([
        'low_earnings',
        true,
        (args.earned[c.id] || 0) < cfg.min_earned_sats,
      ]);
    }
    const met = checks.filter(([, , ok]) => ok).map(([name]) => name);
    const triggered = checks.length
      ? cfg.require_all
        ? met.length === checks.length
        : met.length > 0
      : false;

    const skip = (reason: string) =>
      result.push({ ...base, criteria: met, decision: 'skip', reason });
    const alert = (reason: string) =>
      result.push({ ...base, criteria: met, decision: 'alert', reason });

    if (c.opened_at && now - c.opened_at < cfg.min_age_days * day) {
      skip('too_new');
      continue;
    }
    if (!triggered) {
      skip('healthy');
      continue;
    }
    if (!c.active || met.includes('offline')) {
      alert('offline');
      continue;
    }
    if (c.pending_htlcs > 0) {
      skip('htlcs');
      continue;
    }
    if (c.pending_splice) {
      skip('splice');
      continue;
    }
    if (
      args.rebalanceTargets.includes(c.id) &&
      (perPeer.get(c.partner_public_key) || 0) <= 1
    ) {
      alert('rebalance_target');
      continue;
    }
    if (closes >= cfg.max_per_week) {
      skip('week_limit');
      continue;
    }
    closes++;
    result.push({ ...base, criteria: met, decision: 'close', reason: 'ok' });
  }
  return result;
};
