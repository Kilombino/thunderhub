import { Inject, Injectable, OnApplicationBootstrap } from '@nestjs/common';
import {
  subscribeToForwards,
  subscribeToChannels,
  subscribeToInvoices,
  subscribeToPastPayments,
  subscribeToTransactions,
} from 'lightning';
import { auto, each, map, forever } from 'async';
import { Logger } from 'winston';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { AccountsService } from '../accounts/accounts.service';
import { SseService } from '../sse/sse.service';
import { ConfigService } from '@nestjs/config';
import { NodeService } from '../node/node.service';
import { UserConfigService } from '../api/userConfig/userConfig.service';
import { getNetwork } from 'src/server/utils/network';
import { ProviderRegistryService } from '../node/provider-registry.service';
import { TelegramAlertsService } from '../api/telegramAlerts/telegramAlerts.service';
import { SpliceService } from '../api/splice/splice.service';

const restartSubscriptionTimeMs = 1000 * 30;
const maxRestartTimeMs = 1000 * 60 * 5;

type SubscriptionNode = {
  id: string;
  name: string;
  pubkey: string;
  connection: any;
};

@Injectable()
export class SubService implements OnApplicationBootstrap {
  subscriptions = [];
  retryCount = 0;

  constructor(
    private accountsService: AccountsService,
    private providerRegistry: ProviderRegistryService,
    private sseService: SseService,
    private configService: ConfigService,
    private nodeService: NodeService,
    private userConfigService: UserConfigService,
    private telegramAlerts: TelegramAlertsService,
    private spliceService: SpliceService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  /** To the browser (SSE) and, when set up in Settings, to Telegram. */
  private emit(node: any, event: string, data: any) {
    // Splices: who and how much, from LND's channel list (the transaction
    // alone says 0 sats for a splice the wallet has no output in).
    if (
      event === 'chain_transaction' &&
      /^splice:/.test(data?.description || '')
    ) {
      this.spliceService
        .spliceDetails(node.id)
        .then(map => map.get(data.id))
        .catch(() => undefined)
        .then(splice =>
          this.send(node, event, splice ? { ...data, splice } : data)
        );
      return;
    }
    this.send(node, event, data);
  }

  private send(node: any, event: string, data: any) {
    this.sseService.emit(node.id, event, data);
    if (node.pubkey) {
      this.telegramAlerts.handle(node.pubkey, node.connection, event, data);
    }
  }

  async onApplicationBootstrap(): Promise<void> {
    const disabled = this.configService.get('subscriptions.disableAll');
    if (disabled) {
      this.logger.info('All subscriptions are disabled');
      return;
    }

    this.startSubscription();
  }

  async startSubscription() {
    return forever(
      (next: any) => {
        return auto<any>(
          {
            // Get authenticated connection objects for each node
            getNodes: async () => {
              const accounts = this.accountsService.getAllAccounts();

              const validAccounts = [];

              for (const key in accounts) {
                if (accounts.hasOwnProperty(key)) {
                  const account = accounts[key];

                  if (
                    !account.encrypted &&
                    this.providerRegistry.hasProvider(account.type)
                  ) {
                    const provider = this.providerRegistry.getProvider(
                      account.type
                    );
                    const connection = provider.getSubscriptionConnection(
                      account.connection
                    );

                    validAccounts.push({
                      id: account.hash,
                      connection,
                    });
                  }
                }
              }

              return validAccounts;
            },

            // Try to connect to nodes
            checkNodes: [
              'getNodes',
              async ({ getNodes }) => {
                return map(getNodes, async ({ connection, id }) => {
                  try {
                    const info = await this.nodeService.getWalletInfo(id);

                    const network = getNetwork(info?.chains?.[0] || '');
                    const sliced = info.public_key.slice(0, 10);
                    const name = `${info.alias}(${sliced})[${network}]`;

                    return {
                      id,
                      name,
                      pubkey: info.public_key,
                      connection,
                      network,
                    };
                  } catch (err) {
                    this.logger.error('Error connecting to node', {
                      id,
                      err,
                    });
                  }
                });
              },
            ],

            // Check which nodes are available and remove duplicates
            checkAvailable: [
              'checkNodes',
              async ({ checkNodes }: { checkNodes: SubscriptionNode[] }) => {
                const unique = checkNodes.filter(Boolean);

                if (!unique.length) {
                  this.logger.error(`Unable to connect to any node.`);

                  throw new Error('UnableToConnectToAnyNode');
                }

                const names = unique.map(a => a.name);

                this.logger.info(`Connected to ${names.join(', ')}`);

                // A working connection starts the backoff again from scratch.
                this.retryCount = 0;

                return unique;
              },
            ],

            // Subscribe to node invoices
            invoices: [
              'checkAvailable',
              async ({ checkAvailable }, callback) => {
                const disabled = this.configService.get(
                  'subscriptions.disableInvoices'
                );
                if (disabled) {
                  this.logger.info('Invoice subscriptions are disabled');
                  return;
                }

                const names = checkAvailable.map(a => a.name);

                this.logger.info('Invoice subscription', {
                  connections: names.join(', '),
                });

                return each(
                  checkAvailable,
                  (node: any, cbk: any) => {
                    const sub = subscribeToInvoices({ lnd: node.connection });

                    this.subscriptions.push(sub);

                    sub.on('invoice_updated', data => {
                      this.logger.info('invoice_updated', { node: node.name });
                      this.emit(node, 'invoice_updated', data);

                      return;
                    });

                    sub.on('error', async err => {
                      sub.removeAllListeners();

                      this.logger.error(
                        `ErrorInInvoiceSubscribe: ${node.name}`,
                        { err }
                      );

                      cbk([
                        'ErrorInInvoiceSubscribe',
                        { node: node.name, err },
                      ]);
                    });
                  },
                  callback
                );
              },
            ],

            // Subscribe to node payments
            payments: [
              'checkAvailable',
              async ({ checkAvailable }, callback) => {
                const disabled = this.configService.get(
                  'subscriptions.disablePayments'
                );
                if (disabled) {
                  this.logger.info('Payment subscriptions are disabled');
                  return;
                }

                const names = checkAvailable.map(a => a.name);

                this.logger.info('Payment subscription', {
                  connections: names.join(', '),
                });

                return each(
                  checkAvailable,
                  (node: any, cbk: any) => {
                    const sub = subscribeToPastPayments({
                      lnd: node.connection,
                    });

                    this.subscriptions.push(sub);

                    sub.on('payment', data => {
                      this.logger.info('payment', { node: node.name });
                      this.emit(node, 'payment', data);

                      return;
                    });

                    sub.on('error', async err => {
                      sub.removeAllListeners();

                      this.logger.error(
                        `ErrorInPaymentSubscribe: ${node.name}`,
                        { err }
                      );

                      cbk([
                        'ErrorInPaymentSubscribe',
                        { node: node.name, err },
                      ]);
                    });
                  },
                  callback
                );
              },
            ],

            // Subscribe to node forwards
            forwards: [
              'checkAvailable',
              async ({ checkAvailable }, callback) => {
                const disabled = this.configService.get(
                  'subscriptions.disableForwards'
                );
                if (disabled) {
                  this.logger.info('Forward subscriptions are disabled');
                  return;
                }

                const names = checkAvailable.map(a => a.name);

                this.logger.info('Forward subscription', {
                  connections: names.join(', '),
                });

                return each(
                  checkAvailable,
                  (node: any, cbk: any) => {
                    const sub = subscribeToForwards({ lnd: node.connection });

                    this.subscriptions.push(sub);

                    sub.on('forward', data => {
                      this.logger.info('forward', { node: node.name });
                      this.emit(node, 'forward', data);

                      return;
                    });

                    sub.on('error', async err => {
                      sub.removeAllListeners();

                      this.logger.error(
                        `ErrorInForwardSubscribe: ${node.name}`,
                        { err }
                      );

                      cbk([
                        'ErrorInForwardSubscribe',
                        { node: node.name, err },
                      ]);
                    });
                  },
                  callback
                );
              },
            ],

            // Subscribe to node channels
            channels: [
              'checkAvailable',
              async ({ checkAvailable }, callback) => {
                const disabled = this.configService.get(
                  'subscriptions.disableChannels'
                );
                if (disabled) {
                  this.logger.info('Channel subscriptions are disabled');
                  return;
                }

                const names = checkAvailable.map(a => a.name);

                this.logger.info('Channels subscription', {
                  connections: names.join(', '),
                });

                return each(
                  checkAvailable,
                  (node: any, cbk: any) => {
                    const sub = subscribeToChannels({ lnd: node.connection });

                    this.subscriptions.push(sub);

                    sub.on('channel_active_changed', data => {
                      this.logger.info('channel_active_changed', {
                        node: node.name,
                      });
                      this.sseService.emit(
                        node.id,
                        'channel_active_changed',
                        data
                      );

                      return;
                    });

                    sub.on('channel_closed', data => {
                      this.logger.info('channel_closed', { node: node.name });
                      this.emit(node, 'channel_closed', data);

                      return;
                    });

                    sub.on('channel_opened', data => {
                      this.logger.info('channel_opened', { node: node.name });
                      this.emit(node, 'channel_opened', data);

                      return;
                    });

                    sub.on('channel_opening', data => {
                      this.logger.info('channel_opening', { node: node.name });
                      this.emit(node, 'channel_opening', data);

                      return;
                    });

                    sub.on('error', async err => {
                      sub.removeAllListeners();

                      this.logger.error(
                        `ErrorInChannelSubscribe: ${node.name}`,
                        { err }
                      );

                      cbk([
                        'ErrorInChannelSubscribe',
                        { node: node.name, err },
                      ]);
                    });
                  },
                  callback
                );
              },
            ],

            // XBT fork: on-chain transactions, so a payment to a receive address is told the
            // moment it reaches the node (unconfirmed) and again when it confirms.
            chain: [
              'checkAvailable',
              async ({ checkAvailable }, callback) => {
                const disabled = this.configService.get(
                  'subscriptions.disableChain'
                );
                if (disabled) {
                  this.logger.info(
                    'Chain transaction subscriptions are disabled'
                  );
                  return;
                }

                return each(
                  checkAvailable,
                  (node: any, cbk: any) => {
                    const sub = subscribeToTransactions({
                      lnd: node.connection,
                    });

                    this.subscriptions.push(sub);

                    sub.on('chain_transaction', data => {
                      this.logger.info('chain_transaction', {
                        node: node.name,
                      });
                      // The raw transaction is not needed by the page.
                      const tx = { ...(data || {}) };
                      delete tx.transaction;
                      this.emit(node, 'chain_transaction', tx);

                      return;
                    });

                    sub.on('error', async err => {
                      sub.removeAllListeners();

                      this.logger.error(`ErrorInChainSubscribe: ${node.name}`, {
                        err,
                      });

                      cbk(['ErrorInChainSubscribe', { node: node.name, err }]);
                    });
                  },
                  callback
                );
              },
            ],
          },
          async (err, results) => {
            this.subscriptions.forEach(sub => sub.removeAllListeners());
            this.subscriptions = [];
            this.logger.error(err?.message || '.....');
            // XBT fork: LND still starting (after a restart) is not a reason to stop
            // listening for good; it is retried like any other error below.
            if (err) {
              this.logger.error('AsyncAuto error:', err);
            } else {
              this.logger.error('AsyncAuto results:', results);
            }

            this.retryCount = this.retryCount + 1;

            // XBT fork: never give up. Upstream stopped after 4 failures for good, so after
            // a few LND restarts the page stopped getting live events until ThunderHub was
            // restarted. Back off up to 5 minutes and keep trying.
            const retryTime = Math.min(
              restartSubscriptionTimeMs * this.retryCount,
              maxRestartTimeMs
            );

            const message = `Restarting subscription (Retry: ${this.retryCount}) after ${retryTime} ms`;
            this.logger.warn(message);
            setTimeout(async () => {
              this.logger.warn('Restarting...');
              next(null, 'retry');
            }, retryTime);
          }
        );
      },
      async err => {
        this.logger.error('Initiating subscriptions failed: ', err);
      }
    );
  }
}
