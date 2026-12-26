import { Args, Float, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../security/security.decorators';
import { UserId } from '../../security/security.types';
import { FeeBumpService } from './feeBump.service';
import {
  FeeBumpProposal,
  FeeBumpResult,
  PendingChainTransaction,
} from './feeBump.types';

@Resolver()
export class FeeBumpResolver {
  constructor(private feeBumpService: FeeBumpService) {}

  @Query(() => [PendingChainTransaction])
  async getPendingChainTransactions(@CurrentUser() { id }: UserId) {
    return this.feeBumpService.listPending(id);
  }

  @Mutation(() => FeeBumpProposal)
  async prepareFeeBump(
    @CurrentUser() { id }: UserId,
    @Args('transaction_id') transactionId: string,
    @Args('method', { description: 'rbf or cpfp' }) method: string,
    @Args('fee_rate', { type: () => Float }) feeRate: number,
    @Args('change_type', {
      nullable: true,
      description: 'CPFP: type of the child output; empty: Settings',
    })
    changeType?: string
  ) {
    if (method !== 'rbf' && method !== 'cpfp') {
      throw new Error('method must be rbf or cpfp');
    }
    return this.feeBumpService.prepare(
      id,
      transactionId,
      method,
      feeRate,
      changeType
    );
  }

  @Mutation(() => FeeBumpResult)
  async confirmFeeBump(
    @CurrentUser() { id }: UserId,
    @Args('id') bumpId: string,
    @Args('dry_run', { nullable: true, defaultValue: false }) dryRun: boolean
  ) {
    return this.feeBumpService.confirm(id, bumpId, dryRun);
  }

  @Mutation(() => Boolean)
  async cancelFeeBump(
    @CurrentUser() { id }: UserId,
    @Args('id') bumpId: string
  ) {
    return this.feeBumpService.cancel(id, bumpId);
  }
}
