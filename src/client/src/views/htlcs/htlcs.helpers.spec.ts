import { htlcSummary, isSoon, matchesHtlc } from './htlcs.helpers';

const row = {
  channel_id: '100x1x0',
  partner_public_key: '02' + 'a'.repeat(64),
  is_outgoing: true,
  tokens: 1000,
  hash: 'ab'.repeat(32),
  counterpart_channel: '200x2x1',
  alias: 'Some Peer',
  counterpart_alias: 'Other Peer',
};

describe('HTLC list', () => {
  it('adds up the HTLCs by direction', () => {
    expect(
      htlcSummary([row, { ...row, is_outgoing: false, tokens: 500 }])
    ).toEqual({ count: 2, tokens: 1500, incoming: 1, outgoing: 1 });
  });

  it('filters by alias, key, channel or hash', () => {
    expect(matchesHtlc(row, '')).toBe(true);
    expect(matchesHtlc(row, 'some')).toBe(true);
    expect(matchesHtlc(row, 'other peer')).toBe(true);
    expect(matchesHtlc(row, '200x2')).toBe(true);
    expect(matchesHtlc(row, 'abab')).toBe(true);
    expect(matchesHtlc(row, 'nothing')).toBe(false);
  });

  it('flags HTLCs close to expiry', () => {
    expect(isSoon(24)).toBe(true);
    expect(isSoon(-3)).toBe(true);
    expect(isSoon(25)).toBe(false);
  });
});
