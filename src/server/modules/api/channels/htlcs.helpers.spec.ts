import {
  ChannelWithHtlcs,
  hasInflightCapFeature,
  htlcKind,
  htlcTotals,
  listPendingHtlcs,
} from './htlcs.helpers';

const PEER_A = '02' + 'a'.repeat(64);
const PEER_B = '03' + 'b'.repeat(64);

const channels: ChannelWithHtlcs[] = [
  {
    id: '100x1x0',
    partner_public_key: PEER_A,
    pending_payments: [
      {
        id: '11'.repeat(32),
        is_outgoing: false,
        is_forward: true,
        out_channel: '200x2x1',
        timeout: 1150,
        tokens: 5000,
      },
      {
        id: '22'.repeat(32),
        is_outgoing: true,
        is_forward: false,
        payment: 7,
        timeout: 1040,
        tokens: 1200,
      },
    ],
  },
  {
    id: '200x2x1',
    partner_public_key: PEER_B,
    pending_payments: [
      {
        id: '11'.repeat(32),
        is_outgoing: true,
        is_forward: true,
        in_channel: '100x1x0',
        timeout: 1110,
        tokens: 4999,
      },
      { id: '33'.repeat(32), is_outgoing: false, timeout: 1090, tokens: 10 },
    ],
  },
];

describe('pending HTLCs', () => {
  it('lists every HTLC with its kind, expiry and the other side', () => {
    const rows = listPendingHtlcs(channels, 1000);
    expect(rows.map(r => [r.hash.slice(0, 2), r.blocks_left, r.kind])).toEqual([
      ['22', 40, 'payment'],
      ['33', 90, 'receive'],
      ['11', 110, 'forward'],
      ['11', 150, 'forward'],
    ]);
    const out = rows.find(r => r.channel_id === '200x2x1' && r.is_outgoing);
    expect(out?.counterpart_channel).toBe('100x1x0');
    expect(out?.counterpart_public_key).toBe(PEER_A);
    const inc = rows.find(r => r.channel_id === '100x1x0' && !r.is_outgoing);
    expect(inc?.counterpart_public_key).toBe(PEER_B);
    expect(rows.find(r => r.kind === 'payment')?.counterpart_channel).toBe(
      undefined
    );
  });

  it('finds the other half of a forward named by an old or alias id', () => {
    const spliced: ChannelWithHtlcs[] = [
      {
        id: '300x1x0',
        partner_public_key: PEER_A,
        other_ids: ['250x9x0'],
        pending_payments: [
          {
            id: '44'.repeat(32),
            is_outgoing: false,
            is_forward: true,
            out_channel: '290x5x1', // the next channel before its splice
            timeout: 1200,
            tokens: 700,
          },
        ],
      },
      {
        id: '310x2x1',
        partner_public_key: PEER_B,
        pending_payments: [
          {
            id: '44'.repeat(32),
            is_outgoing: true,
            is_forward: true,
            in_channel: '250x9x0', // an alias of 300x1x0
            timeout: 1160,
            tokens: 699,
          },
        ],
      },
    ];
    const rows = listPendingHtlcs(spliced, 1000);
    const out = rows.find(r => r.is_outgoing);
    const inc = rows.find(r => !r.is_outgoing);
    expect(out?.counterpart_channel).toBe('300x1x0');
    expect(out?.counterpart_public_key).toBe(PEER_A);
    // by the matching hash on the other channel
    expect(inc?.counterpart_channel).toBe('310x2x1');
    expect(inc?.counterpart_public_key).toBe(PEER_B);
    // or by a known earlier id
    const known = listPendingHtlcs(
      [spliced[0], { ...spliced[1], pending_payments: [] }],
      1000,
      new Map([['290x5x1', '310x2x1']])
    );
    expect(known[0].counterpart_channel).toBe('310x2x1');
  });

  it('tells own payments and receives from forwards', () => {
    const base = { id: '', timeout: 0, tokens: 1 };
    // the lightning package leaves is_forward out when it is not one
    expect(htlcKind({ ...base, is_outgoing: false })).toBe('receive');
    expect(htlcKind({ ...base, is_outgoing: true })).toBe('payment');
    expect(htlcKind({ ...base, is_outgoing: true, in_channel: '1x1x1' })).toBe(
      'forward'
    );
    expect(htlcKind({ ...base, is_outgoing: undefined as any })).toBe(
      'unknown'
    );
  });

  it('adds up counts and sats per direction', () => {
    expect(htlcTotals(channels.flatMap(c => c.pending_payments))).toEqual({
      count: 4,
      tokens: 11209,
      incoming_count: 2,
      incoming_tokens: 5010,
      outgoing_count: 2,
      outgoing_tokens: 6199,
    });
  });
});

describe('in-flight cap feature', () => {
  it('is 516 or 517, unknown without features', () => {
    expect(hasInflightCapFeature([{ bit: 1 }, { bit: 517 }])).toBe(true);
    expect(hasInflightCapFeature([{ bit: 516 }])).toBe(true);
    expect(hasInflightCapFeature([{ bit: 63 }])).toBe(false);
    expect(hasInflightCapFeature(null)).toBe(null);
  });
});
