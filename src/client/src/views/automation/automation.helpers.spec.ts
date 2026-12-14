import {
  addTarget,
  formatOverrides,
  proportionalPpm,
  toggleAllowed,
  fromPercent,
  parseList,
  parseOverrides,
  toPercent,
} from './automation.helpers';

describe('automation form helpers', () => {
  it('parses lists of ids', () => {
    expect(parseList(' 1x2x0, 3x4x1 ,,1x2x0 ')).toEqual(['1x2x0', '3x4x1']);
  });

  it('parses and formats per-channel fees', () => {
    const overrides = parseOverrides('1x2x0=300, bad, 3x4x1 = 50');
    expect(overrides).toEqual({ '1x2x0': { ppm: 300 }, '3x4x1': { ppm: 50 } });
    expect(formatOverrides(overrides)).toBe('1x2x0=300, 3x4x1=50');
  });

  it('converts percents', () => {
    expect(toPercent(0.255)).toBe(25.5);
    expect(fromPercent(150)).toBe(1);
    expect(fromPercent(30)).toBe(0.3);
  });

  it('adds a target only once', () => {
    expect(addTarget([{ id: 'a' }], 'a')).toEqual([{ id: 'a' }]);
    expect(addTarget([{ id: 'a' }], 'b')).toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(addTarget([], '')).toEqual([]);
  });

  it('shows the charge-lnd formula', () => {
    expect(proportionalPpm(0.5, 1, 500)).toBe(250);
  });

  it('opts channels in and out of automatic closes', () => {
    expect(toggleAllowed([], 'a')).toEqual(['a']);
    expect(toggleAllowed(['a', 'b'], 'a')).toEqual(['b']);
  });
});
