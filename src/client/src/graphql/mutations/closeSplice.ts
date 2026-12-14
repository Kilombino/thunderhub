import { gql } from '@apollo/client';

export const CLOSE_AND_SPLICE = gql`
  mutation CloseAndSplice($input: CloseAndSpliceInput!) {
    closeAndSplice(input: $input) {
      id
      status
      closing_txid
      target_peer_label
    }
  }
`;

export const CANCEL_CLOSE_SPLICE = gql`
  mutation CancelCloseSplice($id: String!) {
    cancelCloseSplice(id: $id)
  }
`;
