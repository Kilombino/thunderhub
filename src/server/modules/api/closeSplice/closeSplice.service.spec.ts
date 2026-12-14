import { CloseSpliceService } from './closeSplice.service';

jest.mock('lightning', () => ({ getUtxos: jest.fn() }));
jest.mock('../../node/node.service', () => ({ NodeService: class {} }));
jest.mock('../splice/splice.service', () => ({ SpliceService: class {} }));
jest.mock('../telegramAlerts/telegramAlerts.service', () => ({
  TelegramAlertsService: class {},
}));
jest.mock('../../database/drizzle.provider', () => ({ DRIZZLE: 'DRIZZLE' }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const lightning = require('lightning');

const CLOSE_TX = 'aa'.repeat(32);
const OTHER_TX = 'bb'.repeat(32);
const TARGET = `${'cc'.repeat(32)}:0`;

const setup = (target: any, spliceResult: any = null) => {
  const spliceService = {
    getStatus: jest
      .fn()
      .mockResolvedValue({ channels: target ? [target] : [] }),
    splice: jest.fn().mockResolvedValue(spliceResult),
  };
  const telegram = { notify: jest.fn() };
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const service = new CloseSpliceService(
    {} as any,
    { getAuthenticatedLnd: () => ({}) } as any,
    spliceService as any,
    telegram as any,
    logger as any
  );
  const updates: any[] = [];
  jest
    .spyOn(service as any, 'update')
    .mockImplementation(async (_id: any, values: any) => {
      updates.push(values);
    });
  return { service, spliceService, telegram, updates };
};

const job = (over: any = {}) => ({
  id: 'j1',
  node_public_key: '02aa',
  account_id: 'acc',
  closing_txid: CLOSE_TX,
  target_channel_point: TARGET,
  close_peer_label: 'PyBLOCK-Laguz',
  target_peer_label: 'XCOM79',
  status: 'closing',
  attempts: 0,
  created_at: new Date().toISOString(),
  ...over,
});

const channel = (over: any = {}) => ({
  original_channel_point: TARGET,
  channel_point: TARGET,
  can_splice: true,
  splice_status: 'ok',
  pending_splice: null,
  last_splice: null,
  ...over,
});

const utxos = (confirmations: number) =>
  lightning.getUtxos.mockResolvedValue({
    utxos: [
      // another wallet coin that must never be used
      {
        transaction_id: OTHER_TX,
        transaction_vout: 0,
        tokens: 9e8,
        confirmation_count: 50,
      },
      {
        transaction_id: CLOSE_TX,
        transaction_vout: 1,
        tokens: 174638355,
        confirmation_count: confirmations,
      },
    ],
  });

describe('close and splice service (mocked LND)', () => {
  it('waits while the close has no confirmation', async () => {
    utxos(0);
    const { service, spliceService, updates } = setup(channel());
    await (service as any).step(job());
    expect(spliceService.splice).not.toHaveBeenCalled();
    expect(updates[updates.length - 1]).toMatchObject({
      status: 'closing',
      detail: 'waiting_confirmation',
    });
  });

  it('splices exactly the close output, use_max, nothing else', async () => {
    utxos(1);
    const { service, spliceService, updates, telegram } = setup(channel(), {
      state: 'broadcast',
      txid: 'dd'.repeat(32),
    });
    await (service as any).step(job());
    expect(spliceService.splice).toHaveBeenCalledTimes(1);
    const [, input, outpoints] = spliceService.splice.mock.calls[0];
    expect(input).toMatchObject({
      channel_point: TARGET,
      direction: 'in',
      use_max: true,
    });
    expect(outpoints).toEqual([`${CLOSE_TX}:1`]);
    expect(updates[updates.length - 1]).toMatchObject({
      status: 'spliced',
      splice_txid: 'dd'.repeat(32),
    });
    expect(telegram.notify).toHaveBeenCalledTimes(2); // close confirmed, splice sent
  });

  it('keeps waiting, with the reason, while the target is offline', async () => {
    utxos(3);
    const { service, spliceService, updates } = setup(
      channel({ can_splice: false, splice_status: 'peer_offline' })
    );
    await (service as any).step(
      job({ status: 'ready', close_output: `${CLOSE_TX}:1` })
    );
    expect(spliceService.splice).not.toHaveBeenCalled();
    expect(updates[updates.length - 1]).toMatchObject({
      status: 'waiting_target',
      detail: 'peer_offline',
    });
  });

  it('retries later when the peer aborts', async () => {
    utxos(3);
    const { service, updates } = setup(channel(), {
      state: 'aborted',
      reason: 'peer_disconnected',
    });
    await (service as any).step(
      job({ status: 'ready', close_output: `${CLOSE_TX}:1` })
    );
    expect(updates[updates.length - 1]).toMatchObject({
      status: 'waiting_target',
      detail: 'retry: peer_disconnected',
    });
  });

  it('fails, spending nothing, when the target channel is gone', async () => {
    utxos(3);
    const { service, spliceService, updates } = setup(null);
    await (service as any).step(
      job({ status: 'ready', close_output: `${CLOSE_TX}:1` })
    );
    expect(spliceService.splice).not.toHaveBeenCalled();
    expect(updates[updates.length - 1]).toMatchObject({
      status: 'failed',
      detail: 'target_closed',
    });
  });
});
