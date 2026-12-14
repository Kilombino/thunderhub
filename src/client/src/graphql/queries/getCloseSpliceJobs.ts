import { gql } from '@apollo/client';

export const GET_CLOSE_SPLICE_JOBS = gql`
  query GetCloseSpliceJobs {
    getCloseSpliceJobs {
      id
      close_channel_id
      close_peer_key
      close_peer_label
      closing_txid
      close_output
      close_amount
      target_channel_point
      target_peer_key
      target_peer_label
      status
      detail
      splice_txid
      attempts
      created_at
      updated_at
    }
  }
`;
