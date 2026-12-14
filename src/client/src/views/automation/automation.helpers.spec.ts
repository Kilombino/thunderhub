import {
  formatOverrides,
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
});
