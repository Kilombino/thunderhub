import { Inject } from '@nestjs/common';
import { Context, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { toWithError } from 'src/server/utils/async';
import { Logger } from 'winston';
import { ContextType } from 'src/server/app.module';
import { NodeService } from '../../node/node.service';
import { CurrentUser } from '../../security/security.decorators';
import { UserId } from '../../security/security.types';
import { Channel, SingleChannelParentType } from './channels.types';
import { ChannelMetadataService } from './channel-metadata.service';
import { NoteOwnerService } from './note-owner.service';
import { hasInflightCapFeature, htlcTotals } from './htlcs.helpers';

@Resolver(Channel)
export class ChannelResolver {
  constructor(
    private nodeService: NodeService,
    private channelMetadataService: ChannelMetadataService,
    private noteOwnerService: NoteOwnerService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  @ResolveField()
  async time_offline(@Parent() { time_offline }: Channel) {
    return Math.round((time_offline || 0) / 1000);
  }

  @ResolveField()
  async time_online(@Parent() { time_online }: Channel) {
    return Math.round((time_online || 0) / 1000);
  }

  @ResolveField()
  async pending_resume(@Parent() { pending_payments }: Channel) {
    // The outgoing count used to add up the incoming one (upstream bug).
    const t = htlcTotals(pending_payments);
    return {
      incoming_tokens: t.incoming_tokens,
      outgoing_tokens: t.outgoing_tokens,
      incoming_amount: t.incoming_count,
      outgoing_amount: t.outgoing_count,
      total_tokens: t.tokens,
      total_amount: t.count,
    };
  }

  /**
   * Whether the peer sets feature bit 516/517 (it raises the in-flight
   * cap after a splice): from its init message while connected, else from
   * its node announcement. Null when neither is known.
   */
  @ResolveField(() => Boolean, { nullable: true })
  async peer_inflight_cap(
    @CurrentUser() user: UserId,
    @Parent()
    {
      partner_public_key,
      peer_features,
    }: Channel & { peer_features?: { bit: number }[] | null }
  ): Promise<boolean | null> {
    if (peer_features) return hasInflightCapFeature(peer_features);
    const [node] = await toWithError(
      this.nodeService.getNode(user.id, partner_public_key, true)
    );
    return hasInflightCapFeature((node as any)?.features);
  }

  @ResolveField()
  async partner_fee_info(
    @CurrentUser() user: UserId,
    @Parent()
    { id, partner_fee_info: { localKey } }: SingleChannelParentType
  ) {
    const [channel, error] = await toWithError(
      this.nodeService.getChannel(user.id, id)
    );

    if (error) {
      this.logger.debug(`Error getting channel with id ${id}`, { error });
      return null;
    }

    let node_policies = null;
    let partner_node_policies = null;

    if (channel) {
      channel.policies.forEach(policy => {
        if (localKey && localKey === policy.public_key) {
          node_policies = {
            ...policy,
            node: { publicKey: policy.public_key },
          };
        } else {
          partner_node_policies = {
            ...policy,
            node: { publicKey: policy.public_key },
          };
        }
      });
    }

    return {
      ...channel,
      node_policies,
      partner_node_policies,
    };
  }

  @ResolveField(() => String, { nullable: true })
  async note(
    @CurrentUser() user: UserId,
    @Parent() { id }: Channel,
    @Context() { loaders }: ContextType
  ): Promise<string | null> {
    if (!this.channelMetadataService.isEnabled()) return null;
    const [owner, error] = await toWithError(
      this.noteOwnerService.getOwner(user)
    );
    if (error || !owner) return null;
    return loaders.channelNotesLoader.load({ owner, channelId: id });
  }
}
