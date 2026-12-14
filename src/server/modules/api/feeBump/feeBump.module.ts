import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { SpliceModule } from '../splice/splice.module';
import { MempoolModule } from '../../mempool/mempool.module';
import { FeeBumpResolver } from './feeBump.resolver';
import { FeeBumpService } from './feeBump.service';

@Module({
  imports: [NodeModule, MempoolModule, SpliceModule],
  providers: [FeeBumpResolver, FeeBumpService],
})
export class FeeBumpModule {}
