import {
  INFLIGHT_CAP_WARN_RATIO,
  isInflightCapLow,
  isInflightCapUnlimited,
  mtokensToSats,
} from './inflightCap';
import {
  defaultHiddenColumns,
  optInColumns,
  withOptInColumns,
} from './helpers';

describe('mtokensToSats', () => {
  it('converts millisats to whole sats', () => {
    expect(mtokensToSats('990000000')).toBe(990000);
    expect(mtokensToSats('1234567')).toBe(1234);
  });

  it('returns null when LND gave nothing', () => {
    expect(mtokensToSats(undefined)).toBeNull();
    expect(mtokensToSats(null)).toBeNull();
    expect(mtokensToSats('')).toBeNull();
    expect(mtokensToSats('abc')).toBeNull();
  });
});

describe('isInflightCapUnlimited', () => {
  it('treats the 2^64-1 msat "no cap" as unlimited', () => {
    expect(isInflightCapUnlimited('18446744073709551615')).toBe(true);
  });

  it('keeps real caps as numbers', () => {
    expect(isInflightCapUnlimited('990000000')).toBe(false);
    expect(isInflightCapUnlimited(undefined)).toBe(false);
  });
});

describe('isInflightCapLow', () => {
  const capacity = 10_000_000;

  it('keeps the threshold below the normal 99 % cap', () => {
    expect(INFLIGHT_CAP_WARN_RATIO).toBeLessThan(0.99);
  });

  it('does not flag the normal 99 % cap of a channel never spliced', () => {
    expect(isInflightCapLow(`${capacity * 990}`, capacity)).toBe(false);
  });

  it('flags a cap left at the opening value after a splice-in', () => {
    // Opened at 1M (cap 990k), spliced up to 10M.
    expect(isInflightCapLow('990000000', capacity)).toBe(true);
  });

  it('does not flag a cap at or above the capacity (after a splice-out)', () => {
    expect(isInflightCapLow(`${capacity * 1000}`, capacity)).toBe(false);
    expect(isInflightCapLow(`${capacity * 2000}`, capacity)).toBe(false);
  });

  it('does not flag when the cap or the capacity is unknown', () => {
    expect(isInflightCapLow(undefined, capacity)).toBe(false);
    expect(isInflightCapLow(null, capacity)).toBe(false);
    expect(isInflightCapLow('990000000', 0)).toBe(false);
  });
});

describe('withOptInColumns', () => {
  it('hides the new columns by default for new users', () => {
    for (const c of optInColumns) expect(defaultHiddenColumns).toContain(c);
    const out = withOptInColumns(defaultHiddenColumns, null);
    expect(out.hidden).toEqual(defaultHiddenColumns);
    expect(out.introduced).toEqual(optInColumns);
  });

  it('hides them once for a saved list that predates them', () => {
    const saved = ['sent', 'received'];
    const out = withOptInColumns(saved, null);
    expect(out.hidden).toEqual(['sent', 'received', ...optInColumns]);
    expect(out.introduced).toEqual(optInColumns);
  });

  it('keeps the user choice after they were introduced', () => {
    const shown = withOptInColumns(['sent'], optInColumns);
    expect(shown.hidden).toEqual(['sent']);
    expect(shown.introduced).toEqual(optInColumns);
  });

  it('ignores a broken saved value', () => {
    const out = withOptInColumns(['sent'], 'x' as any);
    expect(out.hidden).toEqual(['sent', ...optInColumns]);
  });
});
