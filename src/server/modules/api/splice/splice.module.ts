import { WalletSettingsModule } from '../walletSettings/walletSettings.module';
import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { MempoolModule } from '../../mempool/mempool.module';
import { SpliceResolver } from './splice.resolver';
import { SpliceService } from './splice.service';

@Module({
  imports: [WalletSettingsModule, NodeModule, MempoolModule],
  providers: [SpliceResolver, SpliceService],
  exports: [SpliceService],
})
export class SpliceModule {}
