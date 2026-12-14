import { gql } from '@apollo/client';

export const CREATE_OFFER = gql`
  mutation CreateOffer($input: CreateOfferInput!) {
    createOffer(input: $input) {
      created
      offer {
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
  }
`;

export const SET_OFFER_ACTIVE = gql`
  mutation SetOfferActive($offer_id: String!, $active: Boolean!) {
    setOfferActive(offer_id: $offer_id, active: $active)
  }
`;
