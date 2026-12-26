import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { SpliceModule } from '../splice/splice.module';
import { MempoolModule } from '../../mempool/mempool.module';
import { ChainResolver } from './chain.resolver';
import { ChainSendService } from './chainSend.service';
import { WalletSettingsModule } from '../walletSettings/walletSettings.module';

@Module({
  imports: [NodeModule, MempoolModule, SpliceModule, WalletSettingsModule],
  providers: [ChainResolver, ChainSendService],
})
export class ChainModule {}
