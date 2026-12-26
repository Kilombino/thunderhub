import { gql } from '@apollo/client';

export const GET_PENDING_HTLCS = gql`
  query GetPendingHtlcs {
    getPendingHtlcs {
      channel_id
      partner_public_key
      partner_node_info {
        node {
          alias
        }
      }
      is_outgoing
      tokens
      timeout
      blocks_left
      hash
      kind
      counterpart_channel
      counterpart_public_key
      counterpart_node_info {
        node {
          alias
        }
      }
    }
  }
`;
