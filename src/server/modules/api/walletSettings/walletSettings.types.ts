import { Field, InputType, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class WalletSettings {
  @Field({
    description:
      'Address type of the change of every transaction ThunderHub builds: p2wpkh (default) or p2tr',
  })
  change_type: string;
}

@InputType()
export class WalletSettingsInput {
  @Field({ nullable: true, description: 'p2wpkh or p2tr' })
  change_type?: string;
}

@ObjectType()
export class WalletAddress {
  @Field()
  address: string;
  @Field({ description: 'p2wpkh or p2tr' })
  type: string;
}
