import { Field, InputType, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class TelegramAlertEvents {
  @Field() invoices: boolean;
  @Field() payments: boolean;
  @Field() chain_in: boolean;
  @Field() chain_out: boolean;
  @Field() channel_open: boolean;
  @Field() channel_close: boolean;
  @Field() splices: boolean;
  @Field() forwards: boolean;
  @Field() automation: boolean;
}

@InputType()
export class TelegramAlertEventsInput {
  @Field() invoices: boolean;
  @Field() payments: boolean;
  @Field() chain_in: boolean;
  @Field() chain_out: boolean;
  @Field() channel_open: boolean;
  @Field() channel_close: boolean;
  @Field() splices: boolean;
  @Field() forwards: boolean;
  @Field({ nullable: true }) automation?: boolean;
}

@ObjectType()
export class TelegramAlertsConfig {
  @Field({ description: 'A database is available to keep the settings' })
  available: boolean;
  @Field()
  configured: boolean;
  @Field()
  enabled: boolean;
  @Field({ nullable: true, description: 'Last characters of the bot token' })
  token_hint?: string;
  @Field({ nullable: true })
  chat_id?: string;
  @Field()
  language: string;
  @Field(() => TelegramAlertEvents)
  events: TelegramAlertEvents;
}

@InputType()
export class TelegramAlertsInput {
  @Field({ nullable: true, description: 'Empty keeps the saved token' })
  bot_token?: string;
  @Field()
  chat_id: string;
  @Field()
  enabled: boolean;
  @Field()
  language: string;
  @Field(() => TelegramAlertEventsInput)
  events: TelegramAlertEventsInput;
}
