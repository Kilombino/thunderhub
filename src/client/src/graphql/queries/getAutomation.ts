import { gql } from '@apollo/client';

export const GET_AUTOMATION = gql`
  query GetAutomation {
    getAutomation {
      available
      config
      last_runs
    }
  }
`;

export const GET_AUTOMATION_PREVIEW = gql`
  query GetAutomationPreview {
    getAutomationPreview {
      closes {
        id
        alias
        criteria
        decision
        reason
      }
      fees {
        id
        alias
        ratio
        current_ppm
        current_base_msat
        proposed_ppm
        proposed_base_msat
        reason
        change
      }
      rebalances {
        from_id
        from_alias
        to_id
        to_alias
        amount
        max_fee_ppm
        max_fee
        fee_allowed
        sources
        inbound_pct
      }
      targets {
        id
        alias
        inbound_pct
        inbound_target_pct
        fee_ppm
        peer_fee_ppm
        max_cost_pct
        state
      }
      candidates {
        public_key
        alias
        channels
        capacity
        median_fee_ppm
        updated_at
        splice
        score
      }
      idle {
        id
        alias
        ratio
        last_forward
        reason
        suggestion
      }
      reserve {
        onchain_confirmed
        reserve
        free
        sat_per_vbyte
        open_decision
      }
      summary {
        income_7d
        income_30d
        rebalance_cost_7d
        rebalance_cost_30d
        rebalance_cost_today
        rebalances_30d
        fee_changes_7d
        fee_changes_30d
        opens_30d
        simulated_cost_30d
      }
    }
  }
`;

export const GET_AUTOMATION_LOG = gql`
  query GetAutomationLog($limit: Int) {
    getAutomationLog(limit: $limit) {
      id
      at
      module
      action
      target
      detail
      cost_sats
      simulated
      ok
    }
  }
`;
