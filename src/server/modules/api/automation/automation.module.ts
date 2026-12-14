import { Module } from '@nestjs/common';
import { NodeModule } from '../../node/node.module';
import { AccountsModule } from '../../accounts/accounts.module';
import { TelegramAlertsModule } from '../telegramAlerts/telegramAlerts.module';
import { AutomationResolver } from './automation.resolver';
import { AutomationService } from './automation.service';

@Module({
  imports: [NodeModule, AccountsModule, TelegramAlertsModule],
  providers: [AutomationResolver, AutomationService],
})
export class AutomationModule {}
