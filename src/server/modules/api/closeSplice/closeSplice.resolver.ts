import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../security/security.decorators';
import { UserId } from '../../security/security.types';
import { CloseSpliceService } from './closeSplice.service';
import { CloseAndSpliceInput, CloseSpliceJob } from './closeSplice.types';

@Resolver()
export class CloseSpliceResolver {
  constructor(private closeSpliceService: CloseSpliceService) {}

  @Query(() => [CloseSpliceJob])
  async getCloseSpliceJobs(@CurrentUser() { id }: UserId) {
    return this.closeSpliceService.list(id);
  }

  @Mutation(() => CloseSpliceJob, {
    description:
      'Cooperative close, then splice exactly its output into another channel',
  })
  async closeAndSplice(
    @CurrentUser() { id }: UserId,
    @Args('input') input: CloseAndSpliceInput
  ) {
    return this.closeSpliceService.create(id, input);
  }

  @Mutation(() => Boolean)
  async cancelCloseSplice(
    @CurrentUser() { id }: UserId,
    @Args('id') jobId: string
  ) {
    return this.closeSpliceService.cancel(id, jobId);
  }
}
