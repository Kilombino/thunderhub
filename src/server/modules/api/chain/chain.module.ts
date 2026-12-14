import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { SpliceModule } from '../splice/splice.module';
import { MempoolModule } from '../../mempool/mempool.module';
import { ChainResolver } from './chain.resolver';

@Module({
  imports: [NodeModule, MempoolModule, SpliceModule],
  providers: [ChainResolver],
})
export class ChainModule {}
