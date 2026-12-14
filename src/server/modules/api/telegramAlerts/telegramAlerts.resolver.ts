import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../security/security.decorators';
import { UserId } from '../../security/security.types';
import { TelegramAlertsService } from './telegramAlerts.service';
import {
  TelegramAlertsConfig,
  TelegramAlertsInput,
} from './telegramAlerts.types';

@Resolver()
export class TelegramAlertsResolver {
  constructor(private telegramAlertsService: TelegramAlertsService) {}

  @Query(() => TelegramAlertsConfig)
  async getTelegramAlerts(@CurrentUser() { id }: UserId) {
    return this.telegramAlertsService.getConfig(id);
  }

  @Mutation(() => TelegramAlertsConfig)
  async saveTelegramAlerts(
    @CurrentUser() { id }: UserId,
    @Args('input') input: TelegramAlertsInput
  ) {
    return this.telegramAlertsService.save(id, input);
  }

  @Mutation(() => Boolean)
  async deleteTelegramAlerts(@CurrentUser() { id }: UserId) {
    return this.telegramAlertsService.remove(id);
  }

  @Mutation(() => Boolean)
  async testTelegramAlerts(@CurrentUser() { id }: UserId) {
    return this.telegramAlertsService.test(id);
  }
}
