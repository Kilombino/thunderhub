import { gql } from '@apollo/client';

export const PREPARE_CHAIN_SEND = gql`
  mutation PrepareChainSend($input: ChainSendInput!) {
    prepareChainSend(input: $input) {
      id
      address
      address_type
      amount
      send_all
      inputs {
        transaction_id
        transaction_vout
        tokens
      }
      input_total
      fee
      vsize
      fee_rate
      requested_fee_rate
      change
      change_address
      change_type
      reserve
      expires_at
    }
  }
`;

export const CONFIRM_CHAIN_SEND = gql`
  mutation ConfirmChainSend($id: String!) {
    confirmChainSend(id: $id) {
      transaction_id
      broadcast
    }
  }
`;

export const CANCEL_CHAIN_SEND = gql`
  mutation CancelChainSend($id: String!) {
    cancelChainSend(id: $id)
  }
`;

export const ESTIMATE_CHAIN_SEND = gql`
  query EstimateChainSend($input: ChainSendInput!) {
    estimateChainSend(input: $input) {
      amount
      fee
      vsize
      fee_rate
      requested_fee_rate
      inputs
      change
      change_type
      reserve
    }
  }
`;
