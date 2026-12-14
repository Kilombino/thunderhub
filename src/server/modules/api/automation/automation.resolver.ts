import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../security/security.decorators';
import { UserId } from '../../security/security.types';
import { AutomationService, Module } from './automation.service';
import {
  AutomationImportResult,
  AutomationLogEntry,
  AutomationPreview,
  AutomationState,
} from './automation.types';

@Resolver()
export class AutomationResolver {
  constructor(private automationService: AutomationService) {}

  @Query(() => AutomationState)
  async getAutomation(@CurrentUser() { id }: UserId) {
    return this.automationService.getState(id);
  }

  @Query(() => AutomationPreview)
  async getAutomationPreview(@CurrentUser() { id }: UserId) {
    return this.automationService.preview(id);
  }

  @Query(() => [AutomationLogEntry])
  async getAutomationLog(
    @CurrentUser() { id }: UserId,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number
  ) {
    return this.automationService.getLog(id, limit || 200);
  }

  @Mutation(() => AutomationState)
  async saveAutomation(
    @CurrentUser() { id }: UserId,
    @Args('config') config: string
  ) {
    return this.automationService.save(id, config);
  }

  /**
   * Settings from charge-lnd (its config file) and LNDg (AR-* settings and
   * targets as JSON). Modules stay as they are (off, simulated).
   */
  @Mutation(() => AutomationImportResult)
  async importAutomation(
    @CurrentUser() { id }: UserId,
    @Args('charge_lnd', { nullable: true }) chargeLnd?: string,
    @Args('lndg', { nullable: true }) lndg?: string
  ) {
    return this.automationService.importFrom(id, chargeLnd, lndg);
  }

  /** Runs one module now, always as a simulation. */
  @Mutation(() => [AutomationLogEntry])
  async simulateAutomation(
    @CurrentUser() { id }: UserId,
    @Args('module') module: string
  ) {
    return this.automationService.run(id, module as Module, true);
  }
}
