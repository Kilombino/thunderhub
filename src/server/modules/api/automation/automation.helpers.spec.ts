import {
  DEFAULT_CONFIG,
  feeWithinBudget,
  idleChannels,
  localRatio,
  openDecision,
  planRebalances,
  ppmForRatio,
  proposeFees,
  rankCandidates,
  RebalanceChannel,
  sanitizeConfig,
} from './automation.helpers';

const NOW = Date.UTC(2026, 11, 14, 12);
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

describe('automation config', () => {
  it('is all off and simulated by default', () => {
    const cfg = sanitizeConfig({});
    expect(cfg.simulate).toBe(true);
    expect(cfg.fees.enabled).toBe(false);
    expect(cfg.rebalance.enabled).toBe(false);
    expect(cfg.opens.mode).toBe('suggest');
    expect(cfg.opens.confirm_auto).toBe(false);
  });

  it('clamps values and keeps the order of rules', () => {
    const cfg = sanitizeConfig({
      simulate: false,
      fees: {
        min_ppm: 50,
        max_ppm: 10,
        rules: [
          { max_ratio: 1, ppm: 5 },
          { max_ratio: 0.1, ppm: 900 },
        ],
      },
      rebalance: { low: 0.8, high: 0.2, target: 2 },
      opens: { mode: 'auto', confirm_auto: true, channel_size_sats: 1 },
    });
    expect(cfg.simulate).toBe(false);
    expect(cfg.fees.max_ppm).toBe(50);
    expect(cfg.fees.rules.map(r => r.max_ratio)).toEqual([0.1, 1]);
    expect(cfg.rebalance.high).toBe(0.8);
    expect(cfg.rebalance.target).toBe(0.8);
    expect(cfg.opens.channel_size_sats).toBe(20000);
    expect(cfg.opens.confirm_auto).toBe(true);
  });

  it('drops the auto confirmation outside auto mode', () => {
    expect(
      sanitizeConfig({ opens: { mode: 'suggest', confirm_auto: true } }).opens
        .confirm_auto
    ).toBe(false);
  });
});

describe('fee policy math', () => {
  const fees = DEFAULT_CONFIG.fees;

  it('picks the first rule covering the ratio, within min and max', () => {
    expect(ppmForRatio(0, fees)).toBe(800);
    expect(ppmForRatio(0.2, fees)).toBe(800);
    expect(ppmForRatio(0.21, fees)).toBe(400);
    expect(ppmForRatio(0.99, fees)).toBe(50);
    expect(ppmForRatio(0.1, { ...fees, max_ppm: 300 })).toBe(300);
    expect(ppmForRatio(1, { ...fees, min_ppm: 70 })).toBe(70);
  });

  it('computes the local ratio', () => {
    expect(localRatio(25, 75)).toBe(0.25);
    expect(localRatio(0, 0)).toBe(0);
  });

  const channel = (id: string, local: number, ppm: number) => ({
    id,
    alias: id,
    local,
    remote: 1000 - local,
    active: true,
    current_ppm: ppm,
    current_base_msat: 1000,
  });

  it('proposes, skips small and recent changes and honours exclusions', () => {
    const result = proposeFees(
      [
        channel('a', 100, 100), // ratio 0.1 → 800
        channel('b', 100, 798), // 800, change of 2 < 5: small
        channel('c', 900, 400), // 50, but changed 1 h ago
        channel('d', 900, 400), // excluded
        channel('e', 500, 200), // same
        channel('f', 500, 200), // override 333
      ],
      {
        ...fees,
        exclude: ['d'],
        overrides: { f: { ppm: 333 } },
      },
      { c: NOW - HOUR },
      NOW
    );
    const by = Object.fromEntries(result.map(r => [r.id, r]));
    expect(by.a).toMatchObject({ proposed_ppm: 800, change: true });
    expect(by.b).toMatchObject({ reason: 'small', change: false });
    expect(by.c).toMatchObject({ reason: 'recent', change: false });
    expect(by.d).toMatchObject({
      reason: 'excluded',
      change: false,
      proposed_ppm: 400,
    });
    expect(by.e).toMatchObject({ reason: 'same', change: false });
    expect(by.f).toMatchObject({
      reason: 'override',
      proposed_ppm: 333,
      change: true,
    });
  });

  it('allows the change once the interval has passed', () => {
    const [result] = proposeFees(
      [channel('c', 900, 400)],
      fees,
      { c: NOW - 25 * HOUR },
      NOW
    );
    expect(result.change).toBe(true);
  });
});

describe('rebalance plan and budget', () => {
  const cfg = DEFAULT_CONFIG.rebalance;
  const ch = (
    id: string,
    local: number,
    fee_ppm: number,
    active = true
  ): RebalanceChannel => ({
    id,
    alias: id,
    partner_public_key: `pk-${id}`,
    local,
    remote: 2000000 - local,
    active,
    fee_ppm,
  });

  it('moves from full to empty channels, capped and fee-limited', () => {
    const plans = planRebalances(
      [
        ch('full', 1900000, 50),
        ch('empty', 100000, 200),
        ch('middle', 1000000, 100),
      ],
      cfg
    );
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({
      from_id: 'full',
      to_id: 'empty',
      to_public_key: 'pk-empty',
      amount: 500000, // max_amount_sats
      max_fee_ppm: 199, // below what the target earns
      max_fee: 99,
    });
  });

  it('never pays more than max_fee_ppm', () => {
    const [plan] = planRebalances(
      [ch('full', 1900000, 50), ch('empty', 100000, 5000)],
      cfg
    );
    expect(plan.max_fee_ppm).toBe(300);
  });

  it('skips targets that earn nothing, inactive and excluded channels', () => {
    expect(
      planRebalances([ch('full', 1900000, 50), ch('empty', 100000, 1)], cfg)
    ).toEqual([]);
    expect(
      planRebalances(
        [ch('full', 1900000, 50, false), ch('empty', 100000, 200)],
        cfg
      )
    ).toEqual([]);
    expect(
      planRebalances([ch('full', 1900000, 50), ch('empty', 100000, 200)], {
        ...cfg,
        exclude: ['empty'],
      })
    ).toEqual([]);
  });

  it('does not overspend one source and stops at the attempt limit', () => {
    const plans = planRebalances(
      [
        ch('full', 1500000, 50), // 500k above target
        ch('e1', 100000, 200),
        ch('e2', 100000, 200),
        ch('e3', 100000, 200),
      ],
      { ...cfg, max_amount_sats: 300000, max_attempts_per_run: 3 }
    );
    expect(plans.map(p => p.amount)).toEqual([300000, 200000]);
  });

  it('keeps each fee within what is left of the daily budget', () => {
    expect(feeWithinBudget(99, 1000, 0)).toBe(99);
    expect(feeWithinBudget(99, 1000, 950)).toBe(50);
    expect(feeWithinBudget(99, 1000, 1000)).toBe(0);
    expect(feeWithinBudget(99, 1000, 1200)).toBe(0);
  });
});

describe('open candidates and limits', () => {
  const cfg = { ...DEFAULT_CONFIG.opens, min_candidate_channels: 2 };
  const node = (key: string, extra: object = {}) => ({
    public_key: key,
    alias: key,
    updated_at: new Date(NOW - DAY).toISOString(),
    sockets: ['1.2.3.4:9735'],
    features: [],
    ...extra,
  });
  const chan = (a: string, b: string, capacity: number, fee = 100) => ({
    capacity,
    policies: [
      { public_key: a, fee_rate: fee },
      { public_key: b, fee_rate: fee },
    ],
  });

  it('ranks by connectivity, freshness and splicing, excluding peers', () => {
    const graph = {
      nodes: [
        node('self'),
        node('peer'),
        node('big'),
        node('plain'),
        node('splicer', { features: [{ bit: 63 }] }),
        node('stale', { updated_at: new Date(NOW - 30 * DAY).toISOString() }),
        node('nosocket', { sockets: [] }),
        node('lonely'),
        node('x'),
        node('y'),
      ],
      channels: [
        // big: four large channels
        chan('big', 'self', 50e6),
        chan('big', 'peer', 50e6),
        chan('big', 'x', 50e6),
        chan('big', 'y', 50e6),
        // plain, splicer and stale: the same two small channels each
        chan('plain', 'x', 1e6),
        chan('plain', 'y', 1e6),
        chan('splicer', 'x', 1e6),
        chan('splicer', 'y', 1e6),
        chan('stale', 'x', 1e6),
        chan('stale', 'y', 1e6),
        chan('nosocket', 'x', 1e6),
        chan('nosocket', 'y', 1e6),
        chan('lonely', 'x', 1e6),
      ],
    };
    const ranked = rankCandidates(graph, 'self', new Set(['peer']), cfg, NOW);
    const keys = ranked.map(c => c.public_key);
    expect(keys[0]).toBe('big');
    expect(keys).not.toContain('self');
    expect(keys).not.toContain('peer');
    expect(keys).not.toContain('nosocket');
    expect(keys).not.toContain('lonely'); // one channel < 2
    const score = (k: string) => ranked.find(c => c.public_key === k)!.score;
    expect(ranked.find(c => c.public_key === 'splicer')?.splice).toBe(true);
    expect(score('splicer')).toBeGreaterThan(score('plain'));
    expect(score('stale')).toBeLessThan(score('plain'));
  });

  it('marks nodes with insane fees down', () => {
    const graph = {
      nodes: [node('cheap'), node('greedy')],
      channels: [
        chan('cheap', 'x', 1e6, 100),
        chan('cheap', 'y', 1e6, 100),
        chan('greedy', 'x', 1e6, 50000),
        chan('greedy', 'y', 1e6, 50000),
      ],
    };
    const ranked = rankCandidates(graph, 'self', new Set(), cfg, NOW);
    expect(ranked.map(c => c.public_key)).toEqual(['cheap', 'greedy']);
  });

  const base = {
    onchain_confirmed: 10000000,
    opens_today: 0,
    opens_week: 0,
    sat_per_vbyte: 1,
  };
  const auto = { ...cfg, mode: 'auto' as const, confirm_auto: true };

  it('opens only in auto mode with the explicit confirmation', () => {
    expect(openDecision({ ...base, cfg }).reason).toBe('not_auto');
    expect(
      openDecision({ ...base, cfg: { ...auto, confirm_auto: false } }).reason
    ).toBe('not_confirmed');
    expect(openDecision({ ...base, cfg: auto })).toEqual({
      ok: true,
      reason: 'ok',
      amount: 5000000,
    });
  });

  it('keeps the day and week limits, the fee cap and the reserve', () => {
    expect(openDecision({ ...base, cfg: auto, opens_today: 1 }).reason).toBe(
      'day_limit'
    );
    expect(openDecision({ ...base, cfg: auto, opens_week: 3 }).reason).toBe(
      'week_limit'
    );
    expect(openDecision({ ...base, cfg: auto, sat_per_vbyte: 3 }).reason).toBe(
      'fee_too_high'
    );
    // 10M - 5M - fee leaves less than a 5M reserve.
    expect(
      openDecision({ ...base, cfg: { ...auto, reserve_sats: 5000000 } }).reason
    ).toBe('reserve');
  });
});

describe('idle channels', () => {
  const cfg = DEFAULT_CONFIG.idle;
  it('flags old channels without forwards or stuck on one side', () => {
    const channels = [
      {
        id: 'quiet',
        alias: 'q',
        local: 600,
        remote: 400,
        opened_at: NOW - 90 * DAY,
      },
      {
        id: 'busy',
        alias: 'b',
        local: 500,
        remote: 500,
        opened_at: NOW - 90 * DAY,
      },
      {
        id: 'stuck',
        alias: 's',
        local: 995,
        remote: 5,
        opened_at: NOW - 90 * DAY,
      },
      { id: 'new', alias: 'n', local: 0, remote: 1000, opened_at: NOW - DAY },
    ];
    const result = idleChannels(
      channels,
      { busy: NOW - DAY, stuck: NOW - DAY },
      cfg,
      NOW
    );
    expect(result.map(r => [r.id, r.reason, r.suggestion])).toEqual([
      ['quiet', 'no_forwards', 'reduce'],
      ['stuck', 'one_sided', 'reduce'],
    ]);
  });
});
