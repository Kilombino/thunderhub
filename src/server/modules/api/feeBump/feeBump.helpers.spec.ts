import {
  kindFromLabel,
  minRbfRate,
  planCpfp,
  planRbf,
  rbfRefusal,
} from './feeBump.helpers';

describe('feeBump helpers', () => {
  it('reads the kind from LND labels', () => {
    expect(kindFromLabel('0:openchannel:shortchanid-1', true)).toBe(
      'channel_open'
    );
    expect(kindFromLabel('0:closechannel:shortchanid-1', false)).toBe(
      'channel_close'
    );
    expect(kindFromLabel('splice:123:in', false)).toBe('splice');
    expect(kindFromLabel('', true)).toBe('send');
    expect(kindFromLabel('cpfp:0123456789abcdef', true)).toBe('cpfp');
    expect(kindFromLabel(undefined, false)).toBe('receive');
  });

  it('never replaces channel transactions', () => {
    const base = { inputsAllLocal: true, hasChange: true, hasRaw: true };
    expect(rbfRefusal({ ...base, kind: 'channel_open' })).toBe('channel_tx');
    expect(rbfRefusal({ ...base, kind: 'splice' })).toBe('channel_tx');
    expect(rbfRefusal({ ...base, kind: 'receive' })).toBe('not_ours');
    expect(rbfRefusal({ ...base, kind: 'send', hasChange: false })).toBe(
      'no_change'
    );
    expect(rbfRefusal({ ...base, kind: 'send' })).toBeNull();
  });

  it('asks a replacement for the old fee plus 1 sat/vB', () => {
    // 385 sats over 386 vB (0.997 sat/vB): replacement of 387 vB.
    expect(minRbfRate(385, 387)).toBeCloseTo(1.995, 3);
    expect(() =>
      planRbf({ origFee: 385, origVsize: 386, change: 100000, targetRate: 1.5 })
    ).toThrow(/at least 1.995/);
    const plan = planRbf({
      origFee: 385,
      origVsize: 386,
      change: 100000,
      targetRate: 2.2,
    });
    expect(plan.fee).toBe(Math.ceil(2.2 * 387));
    expect(plan.change).toBe(100000 - (plan.fee - 385));
  });

  it('refuses a replacement that eats the change', () => {
    expect(() =>
      planRbf({ origFee: 200, origVsize: 200, change: 500, targetRate: 5 })
    ).toThrow(/change output/);
  });

  it('gives the child enough for the package rate, decimals included', () => {
    const plan = planCpfp({
      parentVsize: 501,
      parentFee: 500,
      inputValue: 2_000_000,
      inputFormat: 'p2tr',
      targetRate: 1.5,
    });
    // p2tr 1-in 1-out: ceil(10.5 + 57.75 + 43) = 112 vB, plus 1 of margin
    expect(plan.child_vsize).toBe(113);
    expect(plan.child_fee).toBe(Math.ceil(1.5 * 614 - 500) + 1);
    expect(plan.package_rate).toBeGreaterThanOrEqual(1.5);
    expect(plan.child_output).toBe(2_000_000 - plan.child_fee);
  });

  it('sizes a P2WPKH child output at 31 vB', () => {
    const plan = planCpfp({
      parentVsize: 501,
      parentFee: 500,
      inputValue: 2_000_000,
      inputFormat: 'p2tr',
      targetRate: 1.5,
      outputVbytes: 31,
    });
    // ceil(10.5 + 57.75 + 31) = 100 vB, plus 1 of margin
    expect(plan.child_vsize).toBe(101);
    expect(plan.package_rate).toBeGreaterThanOrEqual(1.5);
  });

  it('refuses a target at or below what the parent already pays', () => {
    expect(() =>
      planCpfp({
        parentVsize: 100,
        parentFee: 200,
        inputValue: 10000,
        targetRate: 1.5,
      })
    ).toThrow(/already pays/);
  });
});
