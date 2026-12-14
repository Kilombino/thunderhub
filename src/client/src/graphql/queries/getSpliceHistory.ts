import { gql } from '@apollo/client';

export const GET_SPLICE_HISTORY = gql`
  query GetSpliceHistory {
    getSpliceHistory {
      channel_id
      original_channel_point
      channel_point
      partner_public_key
      peer_alias
      is_open
      closing_txid
      capacity
      original_capacity
      splices {
        txid
        time
        confirmed
        block_height
        capacity_before
        capacity_after
        amount
        direction
        fee
        vsize
        initiator
        initiator_inferred
        labeled
        approximate
      }
    }
  }
`;
