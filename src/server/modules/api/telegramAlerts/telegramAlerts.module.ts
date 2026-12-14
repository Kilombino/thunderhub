import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { FetchModule } from '../../fetch/fetch.module';
import { TelegramAlertsResolver } from './telegramAlerts.resolver';
import { TelegramAlertsService } from './telegramAlerts.service';

@Module({
  imports: [NodeModule, FetchModule],
  providers: [TelegramAlertsResolver, TelegramAlertsService],
  exports: [TelegramAlertsService],
})
export class TelegramAlertsModule {}
