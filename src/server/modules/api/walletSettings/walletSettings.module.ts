import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { WalletSettingsResolver } from './walletSettings.resolver';
import { WalletSettingsService } from './walletSettings.service';

@Module({
  imports: [NodeModule],
  providers: [WalletSettingsResolver, WalletSettingsService],
  exports: [WalletSettingsService],
})
export class WalletSettingsModule {}
