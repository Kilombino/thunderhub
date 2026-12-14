import { gql } from '@apollo/client';

export const GET_OWN_OFFERS = gql`
  query GetOwnOffers {
    getOwnOffers {
      offer_id
      bolt12
      description
      issuer
      label
      amount
      expires_at
      created_at
      active
      expired
      invoices_issued
      num_paths
      names_node
      path_introduction_nodes
    }
  }
`;
