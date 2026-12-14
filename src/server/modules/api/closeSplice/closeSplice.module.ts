import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { SpliceModule } from '../splice/splice.module';
import { TelegramAlertsModule } from '../telegramAlerts/telegramAlerts.module';
import { CloseSpliceResolver } from './closeSplice.resolver';
import { CloseSpliceService } from './closeSplice.service';

@Module({
  imports: [NodeModule, SpliceModule, TelegramAlertsModule],
  providers: [CloseSpliceResolver, CloseSpliceService],
})
export class CloseSpliceModule {}
