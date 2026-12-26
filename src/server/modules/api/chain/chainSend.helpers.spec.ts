import {
  planSend,
  planSendAll,
  rateFromEstimate,
  spentByPending,
  withoutSpent,
} from './chainSend.helpers';

const coin = (id: string, tokens: number, confs = 3, format = 'p2wpkh') => ({
  transaction_id: id.repeat(64).slice(0, 64),
  transaction_vout: 0,
  tokens,
  confirmation_count: confs,
  address_format: format,
});

describe('planSend', () => {
  it('sizes the change by its type: P2WPKH is 12 vB smaller than P2TR', () => {
    const utxos = [coin('a', 1_000_000)];
    const base = {
      utxos,
      amount: 100_000,
      feeRate: 2,
      destVbytes: 31,
    };
    const p2wpkh = planSend({ ...base, changeVbytes: 31 });
    const p2tr = planSend({ ...base, changeVbytes: 43 });
    // 10.5 + 68 + 31 + 31 = 140.5 -> 141 vB
    expect(p2wpkh.vsize).toBe(141);
    expect(p2tr.vsize).toBe(153);
    expect(p2wpkh.fee).toBe(283);
    expect(p2wpkh.change).toBe(1_000_000 - 100_000 - 283);
    expect(p2wpkh.fee_rate).toBeGreaterThanOrEqual(2);
  });

  it('keeps sub-1 sat/vB rates (LND would raise them to 1.012)', () => {
    const plan = planSend({
      utxos: [coin('a', 50_000)],
      amount: 10_000,
      feeRate: 0.1,
      destVbytes: 43,
      changeVbytes: 31,
    });
    expect(plan.fee).toBe(Math.ceil(0.1 * plan.vsize) + 1);
    expect(plan.fee_rate).toBeGreaterThanOrEqual(0.1);
  });

  it('picks confirmed coins, largest first', () => {
    const plan = planSend({
      utxos: [coin('a', 20_000), coin('b', 90_000, 0), coin('c', 70_000)],
      amount: 60_000,
      feeRate: 1,
      destVbytes: 31,
      changeVbytes: 31,
    });
    expect(plan.inputs.map(i => i.tokens)).toEqual([70_000]);
  });

  it('gives dust change to the fee', () => {
    const plan = planSend({
      utxos: [coin('a', 100_300)],
      amount: 100_000,
      feeRate: 1,
      destVbytes: 31,
      changeVbytes: 31,
    });
    expect(plan.change).toBe(0);
    expect(plan.fee).toBe(300);
  });

  it('spends exactly the chosen coins', () => {
    const chosen = [coin('b', 5_000, 0)];
    expect(() =>
      planSend({
        utxos: [coin('a', 1_000_000), ...chosen],
        coins: chosen,
        amount: 10_000,
        feeRate: 1,
        destVbytes: 31,
        changeVbytes: 31,
      })
    ).toThrow('selected coins do not cover');
  });

  it('keeps the anchor reserve in the wallet', () => {
    const utxos = [coin('a', 100_000)];
    expect(() =>
      planSend({
        utxos,
        amount: 95_000,
        feeRate: 1,
        destVbytes: 31,
        changeVbytes: 31,
        reserve: 10_000,
      })
    ).toThrow('must keep');
    const ok = planSend({
      utxos,
      amount: 80_000,
      feeRate: 1,
      destVbytes: 31,
      changeVbytes: 31,
      reserve: 10_000,
    });
    expect(ok.change).toBeGreaterThanOrEqual(10_000);
  });

  it('refuses bad rates and amounts', () => {
    const base = {
      utxos: [coin('a', 100_000)],
      destVbytes: 31,
      changeVbytes: 31,
    };
    expect(() => planSend({ ...base, amount: 1000, feeRate: 0.01 })).toThrow(
      'at least'
    );
    expect(() => planSend({ ...base, amount: 1.5, feeRate: 1 })).toThrow(
      'whole number'
    );
  });
});

describe('planSendAll', () => {
  it('sends everything when no reserve is needed', () => {
    const plan = planSendAll({
      coins: [coin('a', 60_000), coin('b', 40_000)],
      feeRate: 1,
      destVbytes: 43,
      changeVbytes: 31,
    });
    // 10.5 + 2 * 68 + 43 = 189.5 -> 190 vB, fee 191
    expect(plan.change).toBe(0);
    expect(plan.fee).toBe(191);
    expect(plan.amount).toBe(100_000 - 191);
  });

  it('keeps the reserve as change of the chosen type', () => {
    const plan = planSendAll({
      coins: [coin('a', 100_000)],
      feeRate: 1,
      destVbytes: 43,
      changeVbytes: 31,
      reserve: 10_000,
      others: 4_000,
    });
    expect(plan.change).toBe(6_000);
    expect(plan.vsize).toBe(Math.ceil(10.5 + 68 + 43 + 31));
    expect(plan.amount + plan.fee + plan.change).toBe(100_000);
  });
});

describe('rateFromEstimate', () => {
  it('never goes under the relay floor', () => {
    expect(rateFromEstimate(0)).toBe(1);
    expect(rateFromEstimate(0.05)).toBe(0.1);
    expect(rateFromEstimate(3.21)).toBe(3.21);
  });
});

describe('coins spent by unconfirmed transactions', () => {
  it('leaves them out and keeps the 0-conf change', () => {
    const spentCoin = coin('a', 20_000_000);
    const other = coin('b', 10_000_000);
    const change = { ...coin('c', 14_999_500, 0), transaction_vout: 1 };
    const transactions = [
      {
        is_confirmed: false,
        inputs: [
          // the channel's funding output (not ours)
          { transaction_id: 'd'.repeat(64), transaction_vout: 0 },
          {
            transaction_id: spentCoin.transaction_id,
            transaction_vout: 0,
          },
        ],
      },
      {
        is_confirmed: true,
        inputs: [{ transaction_id: other.transaction_id, transaction_vout: 0 }],
      },
    ];
    const spent = spentByPending(transactions);
    expect(withoutSpent([spentCoin, other, change], spent)).toEqual([
      other,
      change,
    ]);
    expect(spentByPending([])).toEqual(new Set());
  });
});
