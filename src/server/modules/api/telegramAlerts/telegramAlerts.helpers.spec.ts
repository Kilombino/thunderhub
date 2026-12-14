import {
  formatAlert,
  isBotToken,
  isChatId,
  parseEvents,
  tokenHint,
} from './telegramAlerts.helpers';

describe('telegram alerts', () => {
  it('validates token and chat id', () => {
    expect(isBotToken('123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw')).toBe(
      true
    );
    expect(isBotToken('nope')).toBe(false);
    expect(isChatId('628227864')).toBe(true);
    expect(isChatId('-1001234567890')).toBe(true);
    expect(isChatId('@mychannel')).toBe(true);
    expect(isChatId('x')).toBe(false);
  });

  it('never shows the whole token', () => {
    expect(tokenHint('123:abcdefgh')).toBe('…efgh');
  });

  it('keeps defaults for unknown or bad event settings', () => {
    expect(parseEvents('garbage').invoices).toBe(true);
    expect(parseEvents('{"forwards":true,"invoices":false}')).toMatchObject({
      forwards: true,
      invoices: false,
    });
  });

  it('formats a paid invoice and skips a new one', () => {
    expect(
      formatAlert('invoice_updated', { is_confirmed: false, tokens: 5 }, 'es')
    ).toBeNull();
    const a = formatAlert(
      'invoice_updated',
      { is_confirmed: true, received: 21000, description: 'café' },
      'es'
    );
    expect(a?.kind).toBe('invoices');
    expect(a?.text).toContain('21.000 sats');
    expect(a?.text).toContain('café');
  });

  it('tells splices apart and leaves channel txs to channel events', () => {
    expect(
      formatAlert('chain_transaction', { description: 'splice:1:in' }, 'en')
    ).toMatchObject({ kind: 'splices' });
    expect(
      formatAlert(
        'chain_transaction',
        { description: '0:openchannel:shortchanid-1', is_outgoing: true },
        'en'
      )
    ).toBeNull();
    expect(
      formatAlert(
        'chain_transaction',
        { tokens: 1000, is_confirmed: true },
        'en'
      )?.kind
    ).toBe('chain_in');
  });

  it('names the close type', () => {
    const a = formatAlert(
      'channel_closed',
      {
        capacity: 1000000,
        partner_public_key: '02abc',
        is_cooperative_close: true,
        final_local_balance: 400000,
      },
      'es',
      () => 'Peer'
    );
    expect(a?.text).toContain('cooperativo');
    expect(a?.text).toContain('Peer');
  });

  it('tells a splice with peer, amounts and who started it', () => {
    const a = formatAlert(
      'chain_transaction',
      {
        description: 'splice:1:in',
        splice: {
          peer_label: 'PyBLOCK-Laguz',
          initiator: 'remote',
          local_delta: 0,
          remote_delta: 110000000,
        },
      },
      'es'
    );
    expect(a?.text).toContain('PyBLOCK-Laguz');
    expect(a?.text).toContain('+110.000.000 sats (los pone el otro nodo)');
    expect(a?.text).toContain('Lo inició el otro nodo');
  });
});
