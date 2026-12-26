import { chainSendInput, coinKey, pickedCoins } from './chainSend.helpers';

const A = { transaction_id: 'a'.repeat(64), transaction_vout: 0, tokens: 5 };
const B = { transaction_id: 'b'.repeat(64), transaction_vout: 1, tokens: 7 };
const base = {
  address: ' bc1qexample ',
  sendAll: false,
  tokens: 1000,
  type: 'fee',
  amount: 1.5,
};

describe('send form input', () => {
  it('sends the amount at the fee rate, address trimmed', () => {
    expect(chainSendInput(base)).toEqual({
      address: 'bc1qexample',
      tokens: 1000,
      fee_rate: 1.5,
    });
  });

  it('uses a confirmation target and send-all', () => {
    expect(
      chainSendInput({ ...base, sendAll: true, type: 'target', amount: 6 })
    ).toEqual({
      address: 'bc1qexample',
      send_all: true,
      target_confirmations: 6,
    });
  });

  it('spends exactly the ticked coins, with this send change type', () => {
    expect(
      chainSendInput({ ...base, coins: [A, B], changeType: 'p2tr' })
    ).toEqual({
      address: 'bc1qexample',
      tokens: 1000,
      fee_rate: 1.5,
      outpoints: [
        { transaction_id: A.transaction_id, transaction_vout: 0 },
        { transaction_id: B.transaction_id, transaction_vout: 1 },
      ],
      change_type: 'p2tr',
    });
    expect(chainSendInput({ ...base, coins: [], changeType: null })).toEqual(
      chainSendInput(base)
    );
  });

  it('keeps the ticked coins of the list', () => {
    expect(pickedCoins([A, B], new Set([coinKey(B)]))).toEqual([B]);
    expect(pickedCoins([A, B], new Set())).toEqual([]);
  });
});
