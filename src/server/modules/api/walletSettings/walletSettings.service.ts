import { Inject, Injectable } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { eq } from 'drizzle-orm';
import { AuthenticatedLnd, createChainAddress } from 'lightning';
import { DRIZZLE, DrizzleProvider } from '../../database/drizzle.provider';
import { NodeService } from '../../node/node.service';
import { to } from '../../node/lnd/lnd.helpers';
import {
  ChangeType,
  WalletSettingsData,
  addressType,
  isChangeType,
  parseWalletSettings,
  resolveChangeType,
  walletKitAddressType,
} from './walletSettings.helpers';

/**
 * On-chain wallet settings, kept per node in the database (in memory when
 * there is none), and the change addresses that follow them.
 */
@Injectable()
export class WalletSettingsService {
  private memory = new Map<string, WalletSettingsData>();

  constructor(
    @Inject(DRIZZLE) private readonly drizzle: DrizzleProvider,
    private nodeService: NodeService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  private get db() {
    return this.drizzle as any;
  }

  private async pubkey(accountId: string): Promise<string> {
    const info = await this.nodeService.getWalletInfo(accountId);
    return info.public_key;
  }

  async get(accountId: string): Promise<WalletSettingsData> {
    const pubkey = await this.pubkey(accountId);
    if (!this.drizzle) {
      return this.memory.get(pubkey) || parseWalletSettings(null);
    }
    const { db, schema } = this.db;
    const rows = await db
      .select()
      .from(schema.walletSettings)
      .where(eq(schema.walletSettings.node_public_key, pubkey));
    return parseWalletSettings(rows[0]?.data);
  }

  async set(
    accountId: string,
    input: { change_type?: string }
  ): Promise<WalletSettingsData> {
    const current = await this.get(accountId);
    if (input.change_type != null && !isChangeType(input.change_type)) {
      throw new Error('The change type must be p2wpkh or p2tr');
    }
    const next: WalletSettingsData = {
      ...current,
      ...(isChangeType(input.change_type)
        ? { change_type: input.change_type }
        : {}),
    };
    const pubkey = await this.pubkey(accountId);
    if (!this.drizzle) {
      this.memory.set(pubkey, next);
      return next;
    }
    const { db, schema } = this.db;
    const data = JSON.stringify(next);
    await db
      .insert(schema.walletSettings)
      .values({ node_public_key: pubkey, data })
      .onConflictDoUpdate({
        target: schema.walletSettings.node_public_key,
        set: { data, updated_at: new Date().toISOString() },
      });
    this.logger.info('Wallet settings saved', next);
    return next;
  }

  /** The Settings change type, or the one this operation asks for. */
  async changeType(
    accountId: string,
    requested?: string | null
  ): Promise<ChangeType> {
    return resolveChangeType(
      requested,
      (await this.get(accountId)).change_type
    );
  }

  /**
   * A new address of the wallet of the given type. Change addresses come
   * from the wallet's internal (change) branch, as LND's own change does
   * (WalletKit NextAddr); if the node refuses that, a fresh receive
   * address of the same type.
   */
  async newAddress(
    lnd: AuthenticatedLnd,
    type: ChangeType,
    change = true
  ): Promise<{ address: string; type: ChangeType }> {
    const wallet = (lnd as any)?.wallet;
    if (wallet?.nextAddr) {
      const address = await new Promise<string | null>(resolve => {
        wallet.nextAddr(
          { account: '', type: walletKitAddressType(type), change },
          (err: any, res: any) => resolve(err ? null : res?.addr || null)
        );
      });
      if (address && addressType(address) === type) {
        return { address, type };
      }
    }
    const { address } = await to<{ address: string }>(
      createChainAddress({ lnd, format: type })
    );
    if (addressType(address) !== type) {
      throw new Error(`The wallet gave a change address that is not ${type}`);
    }
    return { address, type };
  }

  /** A change address of the type the settings ask for. */
  async changeAddress(accountId: string, lnd: AuthenticatedLnd) {
    return this.newAddress(lnd, await this.changeType(accountId));
  }
}
