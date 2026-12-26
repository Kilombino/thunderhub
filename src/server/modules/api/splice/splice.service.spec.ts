jest.mock('src/server/utils/async', () => ({ toWithError: jest.fn() }), {
  virtual: true,
});
jest.mock('../../node/node.service', () => ({ NodeService: class {} }));
jest.mock('../../mempool/mempool.service', () => ({
  MempoolService: class {},
}));
jest.mock('../../../utils/peerLabels', () => ({ describePeer: jest.fn() }));
jest.mock('../walletSettings/walletSettings.service', () => ({
  WalletSettingsService: class {},
}));

import { SpliceService } from './splice.service';

const TXID = 'aa'.repeat(32);
const NEW = 'bb'.repeat(32);

/** A SpliceService whose LND calls are mocks. */
const serviceWith = (channels: object[]) => {
  const service = Object.create(SpliceService.prototype) as any;
  const SpliceChannel = jest.fn(() => {
    throw new Error('SpliceChannel must not be called');
  });
  service.logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
  service.getClient = jest.fn(() => ({ SpliceChannel }));
  service.call = jest.fn(async () => ({ channels }));
  return { service: service as SpliceService, SpliceChannel };
};

const pending = {
  initiator: 'INITIATOR_REMOTE',
  state: 'confirmed',
  local_delta_sat: '0',
  remote_delta_sat: '50000000',
  confirmations: 7,
  lock_depth: 36,
  we_locked: false,
  peer_locked: true,
  dead: false,
  new_channel_point: `${NEW}:0`,
};

describe('SpliceService.splice', () => {
  it.each([`${TXID}:0`, `${NEW}:0`])(
    'refuses a new splice while one is in progress (%s)',
    async point => {
      const { service, SpliceChannel } = serviceWith([
        { channel_point: `${TXID}:0`, pending_splice: pending },
      ]);
      await expect(
        service.splice('account', {
          channel_point: point,
          direction: 'in',
          use_max: true,
        })
      ).rejects.toThrow(/^pending: a splice is already in progress.*7\/36/);
      expect(SpliceChannel).not.toHaveBeenCalled();
    }
  );
});
