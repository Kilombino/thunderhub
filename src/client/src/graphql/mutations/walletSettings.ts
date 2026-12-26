import { gql } from '@apollo/client';

export const SET_WALLET_SETTINGS = gql`
  mutation SetWalletSettings($input: WalletSettingsInput!) {
    setWalletSettings(input: $input) {
      change_type
    }
  }
`;

export const CREATE_WALLET_RETURN_ADDRESS = gql`
  mutation CreateWalletReturnAddress {
    createWalletReturnAddress {
      address
      type
    }
  }
`;
