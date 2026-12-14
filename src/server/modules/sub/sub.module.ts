import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { UserConfigModule } from '../api/userConfig/userConfig.module';
import { NodeModule } from '../node/node.module';
import { SseModule } from '../sse/sse.module';
import { SubService } from './sub.service';
import { TelegramAlertsModule } from '../api/telegramAlerts/telegramAlerts.module';

@Module({
  imports: [
    UserConfigModule,
    NodeModule,
    AccountsModule,
    SseModule,
    TelegramAlertsModule,
  ],
  providers: [SubService],
})
export class SubModule {}
