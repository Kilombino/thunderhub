import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { CoinControlResolver } from './coinControl.resolver';
import { CoinControlService } from './coinControl.service';
import { WalletSettingsModule } from '../walletSettings/walletSettings.module';

@Module({
  imports: [NodeModule, WalletSettingsModule],
  providers: [CoinControlResolver, CoinControlService],
})
export class CoinControlModule {}
