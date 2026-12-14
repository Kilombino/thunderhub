import { Field, Float, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AutomationState {
  @Field({ description: 'A database is available to keep the settings' })
  available: boolean;
  @Field({ description: 'The settings as JSON (AutomationConfig)' })
  config: string;
  @Field({ nullable: true, description: 'Last run of each module, as JSON' })
  last_runs?: string;
}

@ObjectType()
export class AutomationFeeProposal {
  @Field() id: string;
  @Field() alias: string;
  @Field(() => Float) ratio: number;
  @Field(() => Int) current_ppm: number;
  @Field(() => Int) current_base_msat: number;
  @Field(() => Int) proposed_ppm: number;
  @Field(() => Int) proposed_base_msat: number;
  @Field({ description: 'update, override, same, small, recent or excluded' })
  reason: string;
  @Field() change: boolean;
}

@ObjectType()
export class AutomationRebalancePlan {
  @Field() from_id: string;
  @Field() from_alias: string;
  @Field() to_id: string;
  @Field() to_alias: string;
  @Field(() => Float) amount: number;
  @Field(() => Int) max_fee_ppm: number;
  @Field(() => Float) max_fee: number;
  @Field(() => Float, { description: 'Fee allowed now by the daily budget' })
  fee_allowed: number;
  @Field(() => [String], {
    nullable: true,
    description: 'Targets strategy: every channel it may leave through',
  })
  sources?: string[];
  @Field(() => Int, { nullable: true }) inbound_pct?: number;
}

@ObjectType()
export class AutomationTargetStatus {
  @Field() id: string;
  @Field() alias: string;
  @Field(() => Int) inbound_pct: number;
  @Field(() => Float) inbound_target_pct: number;
  @Field(() => Int) fee_ppm: number;
  @Field(() => Int) peer_fee_ppm: number;
  @Field(() => Float) max_cost_pct: number;
  @Field({
    description: 'plan, waiting, full, fee, inactive, private or missing',
  })
  state: string;
}

@ObjectType()
export class AutomationImportResult {
  @Field(() => AutomationState) state: AutomationState;
  @Field(() => [String]) notes: string[];
}

@ObjectType()
export class AutomationCandidate {
  @Field() public_key: string;
  @Field() alias: string;
  @Field(() => Int) channels: number;
  @Field(() => Float) capacity: number;
  @Field(() => Int) median_fee_ppm: number;
  @Field({ nullable: true }) updated_at?: string;
  @Field() splice: boolean;
  @Field(() => Float) score: number;
}

@ObjectType()
export class AutomationIdleChannel {
  @Field() id: string;
  @Field() alias: string;
  @Field(() => Float) ratio: number;
  @Field({ nullable: true }) last_forward?: string;
  @Field() reason: string;
  @Field() suggestion: string;
}

@ObjectType()
export class AutomationReserve {
  @Field(() => Float) onchain_confirmed: number;
  @Field(() => Float) reserve: number;
  @Field(() => Float, { description: 'Spendable above the reserve' })
  free: number;
  @Field(() => Float, { nullable: true }) sat_per_vbyte?: number;
  @Field({ description: 'Why an automatic open would or would not go now' })
  open_decision: string;
}

@ObjectType()
export class AutomationSummary {
  @Field(() => Float) income_7d: number;
  @Field(() => Float) income_30d: number;
  @Field(() => Float) rebalance_cost_7d: number;
  @Field(() => Float) rebalance_cost_30d: number;
  @Field(() => Float) rebalance_cost_today: number;
  @Field(() => Int) rebalances_30d: number;
  @Field(() => Int) fee_changes_7d: number;
  @Field(() => Int) fee_changes_30d: number;
  @Field(() => Int) opens_30d: number;
  @Field(() => Float, { description: 'Simulated: what rebalancing would cost' })
  simulated_cost_30d: number;
}

@ObjectType()
export class AutomationCloseDecision {
  @Field() id: string;
  @Field() alias: string;
  @Field(() => [String]) criteria: string[];
  @Field({ description: 'close, alert or skip' }) decision: string;
  @Field({
    description:
      'ok, healthy, too_new, htlcs, splice, week_limit, offline or rebalance_target',
  })
  reason: string;
}

@ObjectType()
export class AutomationPreview {
  @Field(() => [AutomationCloseDecision]) closes: AutomationCloseDecision[];
  @Field(() => [AutomationFeeProposal]) fees: AutomationFeeProposal[];
  @Field(() => [AutomationRebalancePlan])
  rebalances: AutomationRebalancePlan[];
  @Field(() => [AutomationTargetStatus]) targets: AutomationTargetStatus[];
  @Field(() => [AutomationCandidate]) candidates: AutomationCandidate[];
  @Field(() => [AutomationIdleChannel]) idle: AutomationIdleChannel[];
  @Field(() => AutomationReserve) reserve: AutomationReserve;
  @Field(() => AutomationSummary) summary: AutomationSummary;
}

@ObjectType()
export class AutomationLogEntry {
  @Field(() => Int) id: number;
  @Field() at: string;
  @Field() module: string;
  @Field() action: string;
  @Field() target: string;
  @Field() detail: string;
  @Field(() => Float) cost_sats: number;
  @Field() simulated: boolean;
  @Field() ok: boolean;
}
