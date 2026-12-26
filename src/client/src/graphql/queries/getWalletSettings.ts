import { gql } from '@apollo/client';

export const GET_WALLET_SETTINGS = gql`
  query GetWalletSettings {
    getWalletSettings {
      change_type
    }
  }
`;
