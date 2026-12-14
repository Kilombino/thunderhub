import {
  buildCreateOffer,
  mapOwnOffer,
  isBolt12Offer,
  isBolt12Payment,
  mapDecodedBolt12,
  mapDecodedInvoice,
  mapPayOfferResult,
  normalizeBolt12,
  preimageMatches,
  satsToMsat,
} from './offers.helpers';

describe('offers helpers', () => {
  describe('normalizeBolt12', () => {
    it('joins "+" continuations and drops whitespace', () => {
      expect(normalizeBolt12('  lno1qgsx+\n  lc5vp2 ')).toBe('lno1qgsxlc5vp2');
    });
  });

  describe('isBolt12Offer', () => {
    it('accepts offers in either case', () => {
      expect(isBolt12Offer('lno1qgsxlc5vp2m0rvmjcxn2y34wv0m5')).toBe(true);
      expect(isBolt12Offer('LNO1QGSXLC5VP2M0RVMJCXN2Y34WV0M5')).toBe(true);
    });

    it('rejects BOLT 11 invoices, BOLT 12 invoices and junk', () => {
      expect(isBolt12Offer('lnbc10u1pjqxyz')).toBe(false);
      expect(isBolt12Offer('lni1qqgsxlc5vp2m0rvmjcxn2y34wv0m5')).toBe(false);
      expect(isBolt12Offer('lno1bio')).toBe(false);
      expect(isBolt12Offer('')).toBe(false);
      expect(isBolt12Offer(undefined)).toBe(false);
    });
  });

  describe('satsToMsat', () => {
    it('converts whole sats to millisats', () => {
      expect(satsToMsat(1000)).toBe('1000000');
      expect(satsToMsat(0)).toBe('0');
      expect(satsToMsat(null)).toBe('0');
    });

    it('rejects fractions and negatives', () => {
      expect(() => satsToMsat(1.5)).toThrow();
      expect(() => satsToMsat(-1)).toThrow();
    });
  });

  describe('mapDecodedBolt12', () => {
    it('maps bytes to hex and expiry to ISO', () => {
      const decoded = mapDecodedBolt12({
        type: 'offer',
        for_this_chain: true,
        chains: [Buffer.from('6fe2', 'hex')],
        offer_id: Buffer.from('5a9d', 'hex'),
        valid: true,
        validation_error: '',
        ours: false,
        offer: {
          offer_id: Buffer.from('5a9d', 'hex'),
          description: 'Kilombino',
          issuer: '',
          amount_msat: '0',
          absolute_expiry: '1791671120',
          issuer_id: Buffer.from('0222', 'hex'),
          num_paths: 2,
          quantity_max: '0',
          quantity_any: false,
        },
      });

      expect(decoded).toEqual({
        type: 'offer',
        for_this_chain: true,
        chains: ['6fe2'],
        valid: true,
        validation_error: null,
        ours: false,
        offer: {
          offer_id: '5a9d',
          description: 'Kilombino',
          issuer: null,
          amount_msat: '0',
          absolute_expiry: new Date(1791671120 * 1000).toISOString(),
          issuer_id: '0222',
          num_paths: 2,
          quantity_max: 0,
          quantity_any: false,
        },
      });
    });

    it('leaves the offer out when the string has none', () => {
      expect(mapDecodedBolt12({ type: 'invoice' }).offer).toBeNull();
    });
  });

  describe('mapPayOfferResult', () => {
    it('maps the payment hash and preimage to hex', () => {
      expect(
        mapPayOfferResult({
          bolt12: 'lni1...',
          payment_hash: Buffer.from('4b5e', 'hex'),
          payment_preimage: Buffer.from('357c', 'hex'),
          amount_msat: '1000000',
          fee_msat: '3205',
        })
      ).toEqual({
        bolt12: 'lni1...',
        payment_hash: '4b5e',
        payment_preimage: '357c',
        amount_msat: '1000000',
        fee_msat: '3205',
        receipt: null,
      });
    });
  });

  describe('isBolt12Payment', () => {
    const blinded = {
      hops: [
        { channel: '975311x314x0' },
        { channel: '974611x224x0' },
        { channel: '0x0x0' },
        { channel: '0x0x0' },
      ],
    };
    const plain = { hops: [{ channel: '975311x314x0' }] };

    it('detects a payment over blinded paths with no request', () => {
      expect(isBolt12Payment({ attempts: [{ route: blinded }] })).toBe(true);
      expect(isBolt12Payment({ paths: [blinded] })).toBe(true);
    });

    it('does not flag BOLT 11 or keysend payments', () => {
      expect(
        isBolt12Payment({ request: 'lnbc1...', attempts: [{ route: blinded }] })
      ).toBe(false);
      expect(isBolt12Payment({ attempts: [{ route: plain }] })).toBe(false);
      expect(isBolt12Payment({ attempts: [] })).toBe(false);
    });
  });
});

describe('receipt checks', () => {
  const preimage = '00'.repeat(32);
  // SHA-256 of 32 zero bytes.
  const hash =
    '66687aadf862bd776c8fc18b8e9f8e20089714856ee233b3902a591d0d5f2925';

  it('accepts the preimage of the payment hash only', () => {
    expect(preimageMatches(preimage, hash)).toBe(true);
    expect(preimageMatches(preimage, hash.toUpperCase())).toBe(true);
    expect(preimageMatches('01'.repeat(32), hash)).toBe(false);
    expect(preimageMatches('', hash)).toBe(false);
    expect(preimageMatches(preimage, 'zz')).toBe(false);
  });

  it('maps an invoice and refuses anything else', () => {
    const inv = mapDecodedInvoice({
      type: 'invoice',
      valid: true,
      chains: [Buffer.from('ab', 'hex')],
      invoice: {
        payment_hash: Buffer.from(hash, 'hex'),
        node_id: Buffer.from('02'.repeat(33), 'hex'),
        payer_id: Buffer.from('03'.repeat(33), 'hex'),
        signature_valid: true,
      },
    });
    expect(inv).toEqual({
      payment_hash: hash,
      node_id: '02'.repeat(33),
      payer_id: '03'.repeat(33),
      signature_valid: true,
      valid: true,
      chains: ['ab'],
    });
    expect(mapDecodedInvoice({ type: 'offer', offer: {} } as any)).toBeNull();
  });
});

describe('own offers', () => {
  it('hiding the node adds blinded paths and drops the node id', () => {
    const req = buildCreateOffer({ hide_node: true }, 1000);
    expect(req).toMatchObject({
      with_paths: true,
      no_issuer_id: true,
      absolute_expiry: '0',
      amount_msat: '0',
    });
  });

  it('expiry is relative to now and amount is in sats', () => {
    const req = buildCreateOffer(
      { amount: 21, description: 'café', expiry_seconds: 3600 },
      1000
    );
    expect(req.absolute_expiry).toBe('4600');
    expect(req.amount_msat).toBe('21000');
  });

  it('an amount needs a description', () => {
    expect(() => buildCreateOffer({ amount: 5 })).toThrow(/description/);
  });

  it('maps an offer from LND', () => {
    const o = mapOwnOffer(
      {
        offer_id: Buffer.alloc(32, 1),
        bolt12: 'lno1x',
        amount_msat: '21000',
        absolute_expiry: '100',
        created_at: '50',
        active: true,
        issuer_id: Buffer.alloc(0),
        path_introduction_nodes: [Buffer.from('02ab', 'hex')],
      },
      200
    );
    expect(o).toMatchObject({
      amount: 21,
      expired: true,
      names_node: false,
      path_introduction_nodes: ['02ab'],
    });
  });
});
