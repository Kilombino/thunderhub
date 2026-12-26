import { Field, Float, Int, ObjectType } from '@nestjs/graphql';
import { SpliceTxDetails } from '../splice/splice.types';

@ObjectType()
export class PendingChainTransaction {
  @Field()
  id: string;
  @Field()
  created_at: string;
  @Field({ nullable: true })
  label?: string;
  @Field({
    description:
      'send, receive, channel_open, channel_close, splice, sweep or other',
  })
  kind: string;
  @Field({ description: 'Net change to the wallet, sats' })
  tokens: number;
  @Field({ nullable: true, description: 'Whole-transaction fee, sats' })
  fee?: number;
  @Field(() => Int, { nullable: true })
  vsize?: number;
  @Field(() => Float, { nullable: true })
  fee_rate?: number;
  @Field()
  can_rbf: boolean;
  @Field({ nullable: true, description: 'Why RBF is not offered' })
  rbf_refusal?: string;
  @Field(() => Float, { nullable: true })
  min_rbf_rate?: number;
  @Field()
  can_cpfp: boolean;
  @Field(() => Int, { nullable: true })
  cpfp_vout?: number;
  @Field({ nullable: true })
  cpfp_tokens?: number;
  @Field(() => SpliceTxDetails, { nullable: true })
  splice?: SpliceTxDetails;
}

@ObjectType()
export class FeeBumpProposal {
  @Field()
  id: string;
  @Field({ description: 'rbf or cpfp' })
  method: string;
  @Field()
  transaction_id: string;
  @Field(() => Float)
  requested_rate: number;
  @Field({ description: 'Fee of the new transaction (replacement or child)' })
  fee: number;
  @Field(() => Int)
  vsize: number;
  @Field(() => Float, { description: 'Rate of the new transaction alone' })
  fee_rate: number;
  @Field(() => Float, {
    nullable: true,
    description: 'CPFP: rate of parent and child together',
  })
  package_rate?: number;
  @Field({ description: 'Fee the original transaction pays' })
  original_fee: number;
  @Field(() => Float)
  original_rate: number;
  @Field({ description: 'Sats that go back to the wallet' })
  wallet_output: number;
  @Field({ nullable: true, description: 'Address those sats go to' })
  wallet_address?: string;
  @Field({ nullable: true, description: 'p2wpkh, p2tr...' })
  wallet_address_type?: string;
}

@ObjectType()
export class FeeBumpResult {
  @Field()
  transaction_id: string;
  @Field({ description: 'The new transaction was handed to the network' })
  broadcast: boolean;
  @Field({ nullable: true, description: 'Signed transaction (dry run only)' })
  transaction?: string;
}
