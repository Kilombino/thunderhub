import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';

@InputType()
export class CloseAndSpliceInput {
  @Field({ description: 'Channel to close cooperatively (its id)' })
  channel_id: string;
  @Field({ description: 'Channel that takes the coins (channel point)' })
  target_channel_point: string;
  @Field({ nullable: true, description: 'Close fee rate, sat/vB' })
  close_tokens_per_vbyte?: number;
  @Field(() => Int, { nullable: true })
  close_target_confirmations?: number;
  @Field(() => Int, { nullable: true, description: 'Splice fee rate, sat/vB' })
  splice_sat_per_vbyte?: number;
  @Field(() => Int, { nullable: true })
  splice_target_conf?: number;
}

@ObjectType()
export class CloseSpliceJob {
  @Field()
  id: string;
  @Field()
  close_channel_id: string;
  @Field()
  close_peer_key: string;
  @Field({ nullable: true })
  close_peer_label?: string;
  @Field({ nullable: true })
  closing_txid?: string;
  @Field({ nullable: true })
  close_output?: string;
  @Field({ nullable: true })
  close_amount?: number;
  @Field()
  target_channel_point: string;
  @Field()
  target_peer_key: string;
  @Field({ nullable: true })
  target_peer_label?: string;
  @Field({
    description:
      'closing, ready, waiting_target, splicing, spliced, done, failed or cancelled',
  })
  status: string;
  @Field({ nullable: true })
  detail?: string;
  @Field({ nullable: true })
  splice_txid?: string;
  @Field(() => Int)
  attempts: number;
  @Field()
  created_at: string;
  @Field()
  updated_at: string;
}
