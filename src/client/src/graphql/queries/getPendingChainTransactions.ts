import { gql } from '@apollo/client';

export const GET_PENDING_CHAIN_TRANSACTIONS = gql`
  query GetPendingChainTransactions {
    getPendingChainTransactions {
      id
      created_at
      label
      kind
      tokens
      fee
      vsize
      fee_rate
      can_rbf
      rbf_refusal
      min_rbf_rate
      can_cpfp
      cpfp_vout
      cpfp_tokens
      splice {
        partner_public_key
        peer_label
        peer_kind
        initiator
        local_delta
        remote_delta
        fee
        our_fee
        state
        confirmations
        inferred
      }
    }
  }
`;
