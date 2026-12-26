import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../security/security.decorators';
import { UserId } from '../../security/security.types';
import { NodeService } from '../../node/node.service';
import { WalletSettingsService } from './walletSettings.service';
import {
  WalletAddress,
  WalletSettings,
  WalletSettingsInput,
} from './walletSettings.types';

@Resolver()
export class WalletSettingsResolver {
  constructor(
    private walletSettings: WalletSettingsService,
    private nodeService: NodeService
  ) {}

  @Query(() => WalletSettings)
  async getWalletSettings(@CurrentUser() { id }: UserId) {
    return this.walletSettings.get(id);
  }

  @Mutation(() => WalletSettings)
  async setWalletSettings(
    @CurrentUser() { id }: UserId,
    @Args('input') input: WalletSettingsInput
  ) {
    return this.walletSettings.set(id, input);
  }

  /**
   * A new receive address of the wallet, of the change type in the
   * settings: where funds moved back to the wallet go (a splice out to
   * this node, for instance), shown before they are moved.
   */
  @Mutation(() => WalletAddress)
  async createWalletReturnAddress(@CurrentUser() { id }: UserId) {
    const lnd = this.nodeService.getAuthenticatedLnd(id);
    const type = await this.walletSettings.changeType(id);
    return this.walletSettings.newAddress(lnd, type, false);
  }
}
