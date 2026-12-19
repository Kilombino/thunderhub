import {
  CloseChannel,
  closeDecisions,
  DEFAULT_CONFIG,
  updateCloseWatch,
  importSettings,
  nextRapidFire,
  planTargetRebalances,
  proportionalPpm,
  scidFromNumber,
  TargetChannel,
  waitingTargets,
  failedRoundsWait,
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

describe('fee policy math (bands)', () => {
  const fees = {
    ...DEFAULT_CONFIG.fees,
    strategy: 'bands' as const,
    max_ppm: 2000,
    min_change_ppm: 5,
    min_hours_between_changes: 24,
    rules: [
      { max_ratio: 0.2, ppm: 800 },
      { max_ratio: 0.4, ppm: 400 },
      { max_ratio: 0.6, ppm: 200 },
      { max_ratio: 0.8, ppm: 100 },
      { max_ratio: 1, ppm: 50 },
    ],
  };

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

describe('rebalance plan (band) and budget', () => {
  const cfg = {
    ...DEFAULT_CONFIG.rebalance,
    strategy: 'band' as const,
    max_fee_ppm: 300,
  };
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

describe('shipped defaults (pre-filled, all off)', () => {
  it('fees: proportional 1-500 ppm, base 1000, delta 50, every 6 h', () => {
    const { fees, simulate } = sanitizeConfig({});
    expect(simulate).toBe(true);
    expect(fees).toMatchObject({
      enabled: false,
      strategy: 'proportional',
      min_ppm: 1,
      max_ppm: 500,
      base_fee_msat: 1000,
      min_change_ppm: 50,
      min_hours_between_changes: 0,
      interval_hours: 6,
    });
  });

  it('rebalance: LNDg targets, 75/60 %, 3 %, 200 ppm, 40 %, 30 and 5 min', () => {
    const { rebalance } = sanitizeConfig({});
    expect(rebalance).toMatchObject({
      enabled: false,
      strategy: 'targets',
      source_outbound_pct: 75,
      default_inbound_target_pct: 60,
      amount_pct: 3,
      max_fee_ppm: 200,
      max_cost_pct: 40,
      wait_minutes: 30,
      attempt_minutes: 5,
      rapid_fire: true,
      include_private: false,
      targets: [],
    });
  });
});

describe('charge-lnd proportional formula', () => {
  it('matches int(min + (1 - ratio) * (max - min))', () => {
    expect(proportionalPpm(1, 1, 500)).toBe(1);
    expect(proportionalPpm(0, 1, 500)).toBe(500);
    expect(proportionalPpm(0.5, 1, 500)).toBe(250); // 250.5 truncated
    expect(proportionalPpm(0.25, 1, 500)).toBe(375); // 375.25
    expect(proportionalPpm(0.999, 1, 500)).toBe(1); // 1.499
  });

  it('only changes when it moved at least the delta, base always', () => {
    const fees = DEFAULT_CONFIG.fees;
    const ch = (id: string, local: number, ppm: number, base = 1000) => ({
      id,
      alias: id,
      local,
      remote: 1000 - local,
      active: true,
      current_ppm: ppm,
      current_base_msat: base,
    });
    const by = Object.fromEntries(
      proposeFees(
        [
          ch('a', 500, 230), // 250, moved 20 < 50
          ch('b', 500, 200), // 250, moved 50
          ch('c', 500, 240, 0), // base differs
        ],
        fees,
        {},
        NOW
      ).map(p => [p.id, p])
    );
    expect(by.a).toMatchObject({
      proposed_ppm: 250,
      change: false,
      reason: 'small',
    });
    expect(by.b).toMatchObject({ proposed_ppm: 250, change: true });
    expect(by.c).toMatchObject({ change: true });
  });
});

describe('LNDg-style target rebalancing', () => {
  const cfg = {
    ...DEFAULT_CONFIG.rebalance,
    targets: [
      {
        id: 't1',
        inbound_target_pct: 60,
        max_cost_pct: 65,
        amount_sats: 480000,
      },
      { id: 't2', inbound_target_pct: 60, max_cost_pct: 65 },
      { id: 'cheap', max_cost_pct: 65 },
    ],
  };
  const ch = (
    id: string,
    capacity: number,
    local: number,
    extra: Partial<TargetChannel> = {}
  ): TargetChannel => ({
    id,
    alias: id,
    partner_public_key: `pk-${id}`,
    capacity,
    local,
    remote: capacity - local,
    pending_out: 0,
    pending_in: 0,
    active: true,
    private: false,
    fee_ppm: 500,
    peer_fee_ppm: 1,
    ...extra,
  });

  it('fills targets at or above their inbound target from >=75 % sources', () => {
    const plans = planTargetRebalances(
      [
        ch('t1', 16000000, 0), // inbound 100 %
        ch('t2', 10000000, 4100000, { fee_ppm: 300, peer_fee_ppm: 5 }), // inbound 59 %
        ch('src1', 1000000, 950000), // 95 % out, 47 % after 480000: no
        ch('src3', 4000000, 3600000), // 90 %, 77 % after the amount
        ch('src2', 1000000, 749999), // 74 %: not a source
        ch('priv', 1000000, 900000, { private: true }), // private: left out
        ch('peerdup', 1000000, 990000, { partner_public_key: 'pk-arcade' }),
      ],
      cfg
    );
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({
      to_id: 't1',
      sources: ['src3'], // still >=75 % after sending; not the peer's own
      amount: 480000,
      fee_ppm: 200, // min(200, trunc(500 * 0.65))
      max_fee_msat: 96000,
      inbound_pct: 100,
    });
  });

  it('uses amount_pct of capacity and skips a target the peer charges more for', () => {
    const plans = planTargetRebalances(
      [
        ch('t2', 10000000, 3000000, { fee_ppm: 300, peer_fee_ppm: 5 }),
        ch('cheap', 1000000, 0, { fee_ppm: 100, peer_fee_ppm: 400 }),
        ch('src', 2000000, 1900000),
      ],
      cfg
    );
    expect(plans.map(p => p.to_id)).toEqual(['t2']);
    expect(plans[0]).toMatchObject({ amount: 300000, fee_ppm: 195 });
  });

  it('waits after a failure, not after a success', () => {
    const waiting = waitingTargets(
      [
        { target: 'a', at: NOW - 10 * 60000, ok: false },
        { target: 'b', at: NOW - 40 * 60000, ok: false },
        { target: 'c', at: NOW - 60000, ok: true },
        { target: 'd', at: NOW - 60000, ok: false },
        { target: 'd', at: NOW - 30000, ok: true },
      ],
      30,
      NOW
    );
    expect([...waiting]).toEqual(['a']);
    expect(
      planTargetRebalances(
        [ch('t1', 16000000, 0), ch('src', 1000000, 900000)],
        cfg,
        new Set(['t1'])
      )
    ).toEqual([]);
  });

  it('waits longer after failed rounds in a row, up to 12 h', () => {
    const M = 60000;
    // rounds of four attempts a minute apart, every 18 minutes
    const rounds = (target: string, n: number, lastAt: number) =>
      Array.from({ length: n }, (_, r) =>
        [0, 1, 2, 3].map(i => ({
          target,
          at: lastAt - r * 18 * M - (3 - i) * M,
          ok: false,
        }))
      ).flat();
    expect(failedRoundsWait(1, 30)).toBe(30);
    expect(failedRoundsWait(2, 30)).toBe(60);
    expect(failedRoundsWait(3, 30)).toBe(120);
    expect(failedRoundsWait(6, 30)).toBe(720);
    expect(failedRoundsWait(40, 30)).toBe(720);
    expect(failedRoundsWait(2, 90)).toBe(90);
    const waiting = waitingTargets(
      [
        // one failed round, 40 min ago: free again (wait_minutes 30)
        ...rounds('one', 1, NOW - 40 * M),
        // two in a row, the last 40 min ago: waits 1 h
        ...rounds('two', 2, NOW - 40 * M),
        // two in a row, the last 61 min ago: free again
        ...rounds('two_done', 2, NOW - 61 * M),
        // five in a row, the last 7 h ago: waits 8 h
        ...rounds('five', 5, NOW - 7 * 60 * M),
        // a success after many failures starts over
        ...rounds('reset', 5, NOW - 60 * M),
        { target: 'reset', at: NOW - 50 * M, ok: true },
        { target: 'reset', at: NOW - 40 * M, ok: false },
      ],
      30,
      NOW
    );
    expect([...waiting].sort()).toEqual(['five', 'two']);
  });

  it('rapid fire grows 21 % on success and halves down to 69420', () => {
    expect(nextRapidFire(480000, true)).toBe(580800);
    expect(nextRapidFire(480000, false)).toBe(240000);
    expect(nextRapidFire(60000, false)).toBeNull();
  });
});

describe('import from charge-lnd and LNDg', () => {
  it('converts numeric channel ids', () => {
    expect(scidFromNumber('989560464998727681')).toBe('900000x5x1');
  });

  it('imports both, keeping modules off and simulated', () => {
    const { config, notes } = importSettings(sanitizeConfig({}), {
      charge_lnd: `# fees
[default]
strategy = proportional
min_fee_ppm = 1
max_fee_ppm = 500
base_fee_msat = 1000
min_fee_ppm_delta = 50
[other]
strategy = static`,
      lndg: {
        settings: {
          'AR-Outbound%': '75',
          'AR-Target%': '3',
          'AR-MaxCost%': '40',
          'AR-MaxFeeRate': '200',
          'AR-WaitPeriod': '30',
          'AR-Time': '5',
        },
        targets: [
          {
            chan_id: '989560464998727681',
            ar_in_target: 60,
            ar_max_cost: 65,
            ar_amt_target: 480000,
          },
        ],
      },
    });
    expect(config.simulate).toBe(true);
    expect(config.fees.enabled).toBe(false);
    expect(config.rebalance.enabled).toBe(false);
    expect(config.fees).toMatchObject({
      strategy: 'proportional',
      max_ppm: 500,
      min_change_ppm: 50,
    });
    expect(config.rebalance.targets).toEqual([
      {
        id: '900000x5x1',
        inbound_target_pct: 60,
        max_cost_pct: 65,
        amount_sats: 480000,
      },
    ]);
    expect(notes).toContain('charge-lnd [other] not imported');
  });
});

describe('automatic closes', () => {
  const cfg = {
    ...DEFAULT_CONFIG.closes,
    allowed: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
  };
  const ch = (id: string, extra: Partial<CloseChannel> = {}): CloseChannel => ({
    id,
    alias: id,
    partner_public_key: `pk-${id}`,
    local: 500,
    remote: 500,
    active: true,
    opened_at: NOW - 100 * DAY,
    pending_htlcs: 0,
    pending_splice: false,
    ...extra,
  });
  const decide = (
    channels: CloseChannel[],
    over: Partial<Parameters<typeof closeDecisions>[0]> = {}
  ) =>
    Object.fromEntries(
      closeDecisions({
        channels,
        cfg,
        watch: {},
        lastForward: {},
        earned: {},
        rebalanceTargets: [],
        closesThisWeek: 0,
        now: NOW,
        ...over,
      }).map(d => [d.id, d])
    );

  it('is off and confirms nothing by default, with no channel opted in', () => {
    expect(DEFAULT_CONFIG.closes).toMatchObject({
      enabled: false,
      confirm_auto: false,
      allowed: [],
      no_forwards_days: 30,
      offline_days: 7,
    });
  });

  it('only ever looks at opted-in channels', () => {
    const result = closeDecisions({
      channels: [ch('zz')],
      cfg,
      watch: {},
      lastForward: {},
      earned: {},
      rebalanceTargets: [],
      closesThisWeek: 0,
      now: NOW,
    });
    expect(result).toEqual([]);
  });

  it('closes on no forwards, within the weekly limit', () => {
    const by = decide([ch('a'), ch('b')], {
      lastForward: {},
    });
    expect(by.a).toMatchObject({
      decision: 'close',
      criteria: ['no_forwards'],
    });
    expect(by.b).toMatchObject({ decision: 'skip', reason: 'week_limit' });
  });

  it('leaves busy, young, HTLC and splice channels alone', () => {
    const by = decide(
      [
        ch('a'),
        ch('b', { opened_at: NOW - 5 * DAY }),
        ch('c', { pending_htlcs: 1 }),
        ch('d', { pending_splice: true }),
      ],
      { lastForward: { a: NOW - DAY }, closesThisWeek: 0 }
    );
    expect(by.a).toMatchObject({ decision: 'skip', reason: 'healthy' });
    expect(by.b).toMatchObject({ decision: 'skip', reason: 'too_new' });
    expect(by.c).toMatchObject({ decision: 'skip', reason: 'htlcs' });
    expect(by.d).toMatchObject({ decision: 'skip', reason: 'splice' });
  });

  it('never closes an offline peer, only alerts', () => {
    const by = decide([ch('e', { active: false })], {
      watch: { e: { offline_since: NOW - 8 * DAY } },
    });
    expect(by.e).toMatchObject({ decision: 'alert', reason: 'offline' });
  });

  it('warns instead of closing the last channel to a rebalance target', () => {
    const by = decide([ch('f')], { rebalanceTargets: ['f'] });
    expect(by.f).toMatchObject({
      decision: 'alert',
      reason: 'rebalance_target',
    });
  });

  it('combines criteria with require_all', () => {
    const channels = [ch('g', { local: 990, remote: 10 })];
    const watch = { g: { one_sided_since: NOW - 40 * DAY } };
    // any: one-sided alone is enough (it also has no forwards)
    expect(decide(channels, { watch }).g.decision).toBe('close');
    const all = closeDecisions({
      channels,
      cfg: { ...cfg, require_all: true, min_earned_sats: 100 },
      watch,
      lastForward: {},
      earned: { g: 500 },
      rebalanceTargets: [],
      closesThisWeek: 0,
      now: NOW,
    });
    expect(all[0]).toMatchObject({ decision: 'skip', reason: 'healthy' });
  });

  it('starts and clears the offline and one-sided clocks', () => {
    const watch = updateCloseWatch(
      { h: { offline_since: NOW - DAY } },
      [
        { id: 'h', active: false, local: 500, remote: 500 },
        { id: 'i', active: true, local: 999, remote: 1 },
        { id: 'j', active: true, local: 500, remote: 500 },
      ],
      cfg,
      NOW
    );
    expect(watch).toEqual({
      h: { offline_since: NOW - DAY },
      i: { one_sided_since: NOW },
    });
  });
});
