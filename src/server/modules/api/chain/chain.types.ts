import { Field, Float, InputType, Int, ObjectType } from '@nestjs/graphql';
import { SpliceTxDetails } from '../splice/splice.types';

@ObjectType()
export class Utxo {
  @Field()
  address: string;
  @Field()
  address_format: string;
  @Field()
  confirmation_count: number;
  @Field()
  output_script: string;
  @Field()
  tokens: number;
  @Field()
  transaction_id: string;
  @Field()
  transaction_vout: number;
}

@ObjectType()
export class ChainTransaction {
  @Field({ nullable: true })
  block_id?: string;
  @Field({ nullable: true })
  confirmation_count?: number;
  @Field({ nullable: true })
  confirmation_height?: number;
  @Field()
  created_at: string;
  @Field({ nullable: true })
  description?: string;
  @Field({ nullable: true })
  fee?: number;
  @Field()
  id: string;
  @Field()
  is_confirmed: boolean;
  @Field()
  is_outgoing: boolean;
  @Field(() => [String])
  output_addresses: string[];
  @Field()
  tokens: number;
  @Field({ nullable: true })
  transaction?: string;
  @Field({ nullable: true, description: 'Virtual size of the transaction' })
  vsize?: number;
  @Field(() => Int, {
    nullable: true,
    description:
      'Unconfirmed only: index of the largest wallet-owned output, spendable by a CPFP child',
  })
  cpfp_vout?: number;
  @Field({ nullable: true })
  cpfp_tokens?: number;
  @Field(() => SpliceTxDetails, {
    nullable: true,
    description: 'Splice transactions: peer, who started it and the amounts',
  })
  splice?: SpliceTxDetails;
}

@ObjectType()
export class ChainFeeBump {
  @Field()
  transaction_id: string;
  @Field(() => Int)
  transaction_vout: number;
  @Field({ description: 'Fee rate requested for the child (sat/vB)' })
  child_fee_rate: number;
  @Field({ description: 'Estimated child fee in sats' })
  child_fee: number;
  @Field({ description: 'Maximum fee LND may spend on the child (sats)' })
  budget: number;
  @Field({ description: 'Estimated parent + child fee rate (sat/vB)' })
  package_fee_rate: number;
  @Field()
  status: string;
}

@ObjectType()
export class ChainAddressSend {
  @Field()
  confirmationCount: number;
  @Field()
  id: string;
  @Field()
  isConfirmed: boolean;
  @Field()
  isOutgoing: boolean;
  @Field({ nullable: true })
  tokens: number;
}

@InputType()
export class ChainSendOutpointInput {
  @Field()
  transaction_id: string;
  @Field(() => Int)
  transaction_vout: number;
}

@InputType()
export class ChainSendInput {
  @Field()
  address: string;
  @Field({ nullable: true, description: 'Sats to send (not with send_all)' })
  tokens?: number;
  @Field({
    nullable: true,
    description: 'Send every coin (or every chosen coin)',
  })
  send_all?: boolean;
  @Field(() => Float, {
    nullable: true,
    description: 'Fee rate in sat/vB, decimals allowed',
  })
  fee_rate?: number;
  @Field(() => Int, {
    nullable: true,
    description: 'Without fee_rate: confirmation target for LND estimate',
  })
  target_confirmations?: number;
  @Field(() => [ChainSendOutpointInput], {
    nullable: true,
    description: 'Coin control: spend exactly these coins',
  })
  outpoints?: ChainSendOutpointInput[];
  @Field({
    nullable: true,
    description: 'Change type of this send (p2wpkh or p2tr); empty: Settings',
  })
  change_type?: string;
}

@ObjectType()
export class ChainSendInputCoin {
  @Field()
  transaction_id: string;
  @Field(() => Int)
  transaction_vout: number;
  @Field()
  tokens: number;
}

@ObjectType()
export class ChainSendProposal {
  @Field()
  id: string;
  @Field()
  address: string;
  @Field()
  address_type: string;
  @Field()
  amount: number;
  @Field()
  send_all: boolean;
  @Field(() => [ChainSendInputCoin])
  inputs: ChainSendInputCoin[];
  @Field()
  input_total: number;
  @Field()
  fee: number;
  @Field(() => Int)
  vsize: number;
  @Field(() => Float)
  fee_rate: number;
  @Field(() => Float)
  requested_fee_rate: number;
  @Field({ description: 'Sats back to the wallet (0: no change)' })
  change: number;
  @Field({ nullable: true })
  change_address?: string;
  @Field({ nullable: true, description: 'p2wpkh or p2tr' })
  change_type?: string;
  @Field({ description: 'What the wallet must keep for anchor channels' })
  reserve: number;
  @Field()
  expires_at: string;
}

@ObjectType()
export class ChainSendResult {
  @Field()
  transaction_id: string;
  @Field()
  broadcast: boolean;
  @Field({ nullable: true })
  transaction?: string;
}

@ObjectType()
export class ChainSendEstimate {
  @Field({ description: 'Sats that arrive (send all: everything minus fee)' })
  amount: number;
  @Field({
    description: 'Fee the send would pay, as prepareChainSend builds it',
  })
  fee: number;
  @Field(() => Int)
  vsize: number;
  @Field(() => Float)
  fee_rate: number;
  @Field(() => Float)
  requested_fee_rate: number;
  @Field(() => Int)
  inputs: number;
  @Field()
  change: number;
  @Field({ nullable: true })
  change_type?: string;
  @Field()
  reserve: number;
}
