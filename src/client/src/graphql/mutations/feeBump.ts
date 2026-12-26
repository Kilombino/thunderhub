import { gql } from '@apollo/client';

export const PREPARE_FEE_BUMP = gql`
  mutation PrepareFeeBump(
    $transaction_id: String!
    $method: String!
    $fee_rate: Float!
    $change_type: String
  ) {
    prepareFeeBump(
      transaction_id: $transaction_id
      method: $method
      fee_rate: $fee_rate
      change_type: $change_type
    ) {
      id
      method
      transaction_id
      requested_rate
      fee
      vsize
      fee_rate
      package_rate
      original_fee
      original_rate
      wallet_output
      wallet_address
      wallet_address_type
    }
  }
`;

export const CONFIRM_FEE_BUMP = gql`
  mutation ConfirmFeeBump($id: String!) {
    confirmFeeBump(id: $id) {
      transaction_id
      broadcast
    }
  }
`;

export const CANCEL_FEE_BUMP = gql`
  mutation CancelFeeBump($id: String!) {
    cancelFeeBump(id: $id)
  }
`;
