export type RebalanceTarget = {
  id: string;
  inbound_target_pct?: number;
  max_cost_pct?: number;
  amount_sats?: number;
};

/** Client copy of the server's AutomationConfig shape (stored as JSON). */
export type AutomationConfig = {
  simulate: boolean;
  fees: {
    enabled: boolean;
    strategy: 'proportional' | 'bands';
    interval_hours: number;
    min_ppm: number;
    max_ppm: number;
    base_fee_msat: number;
    rules: { max_ratio: number; ppm: number }[];
    inbound_discount_ppm: number;
    min_hours_between_changes: number;
    min_change_ppm: number;
    overrides: Record<string, { ppm?: number; base_fee_msat?: number }>;
    exclude: string[];
  };
  rebalance: {
    enabled: boolean;
    strategy: 'targets' | 'band';
    interval_minutes: number;
    source_outbound_pct: number;
    default_inbound_target_pct: number;
    amount_pct: number;
    max_cost_pct: number;
    wait_minutes: number;
    attempt_minutes: number;
    rapid_fire: boolean;
    include_private: boolean;
    targets: RebalanceTarget[];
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
    mode: 'off' | 'suggest' | 'auto';
    confirm_auto: boolean;
    interval_hours: number;
    channel_size_sats: number;
    max_channel_sats: number;
    max_per_day: number;
    max_per_week: number;
    reserve_sats: number;
    max_sat_per_vbyte: number;
    min_candidate_channels: number;
    exclude: string[];
  };
  idle: { days: number; one_sided_ratio: number };
  closes: {
    enabled: boolean;
    confirm_auto: boolean;
    interval_hours: number;
    allowed: string[];
    require_all: boolean;
    no_forwards_days: number;
    one_sided_high_pct: number;
    one_sided_low_pct: number;
    one_sided_days: number;
    offline_days: number;
    min_earned_sats: number;
    earned_days: number;
    max_sat_per_vbyte: number;
    max_per_week: number;
    min_age_days: number;
  };
};

/** Toggles a channel in the auto-close opt-in list. */
export const toggleAllowed = (allowed: string[], id: string): string[] =>
  allowed.includes(id) ? allowed.filter(a => a !== id) : [...allowed, id];

/** "a, b ,c" → ["a","b","c"] (no blanks, no repeats). */
export const parseList = (text: string): string[] => [
  ...new Set(
    text
      .split(/[,\s]+/)
      .map(v => v.trim())
      .filter(Boolean)
  ),
];

export const formatList = (list: string[]): string => list.join(', ');

/** "id=ppm, id2=ppm2" → { id: { ppm } }; malformed parts are dropped. */
export const parseOverrides = (
  text: string
): Record<string, { ppm: number }> => {
  const result: Record<string, { ppm: number }> = {};
  for (const part of text.split(',')) {
    const match = /^\s*([^=\s]+)\s*=\s*(\d+)\s*$/.exec(part);
    if (match) result[match[1]] = { ppm: Number(match[2]) };
  }
  return result;
};

export const formatOverrides = (
  overrides: Record<string, { ppm?: number }>
): string =>
  Object.entries(overrides)
    .filter(([, v]) => v.ppm !== undefined)
    .map(([id, v]) => `${id}=${v.ppm}`)
    .join(', ');

/** 0.25 → 25 and back, for percent inputs. */
export const toPercent = (ratio: number) => Math.round(ratio * 1000) / 10;
export const fromPercent = (percent: number) =>
  Math.min(1, Math.max(0, percent / 100));

/** charge-lnd's proportional fee, to show the formula's result. */
export const proportionalPpm = (ratio: number, min: number, max: number) =>
  Math.max(0, Math.trunc(min + (1 - ratio) * (max - min)));

/** Adds a target once; empty ids are ignored. */
export const addTarget = (
  targets: RebalanceTarget[],
  id: string
): RebalanceTarget[] =>
  !id || targets.some(t => t.id === id) ? targets : [...targets, { id }];
