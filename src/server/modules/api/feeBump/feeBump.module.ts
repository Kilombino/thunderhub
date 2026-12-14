import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { MempoolModule } from '../../mempool/mempool.module';
import { FeeBumpResolver } from './feeBump.resolver';
import { FeeBumpService } from './feeBump.service';

@Module({
  imports: [NodeModule, MempoolModule],
  providers: [FeeBumpResolver, FeeBumpService],
})
export class FeeBumpModule {}
