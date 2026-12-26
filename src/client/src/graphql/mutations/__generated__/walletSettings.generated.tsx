import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type SetWalletSettingsMutationVariables = Types.Exact<{
  input: Types.WalletSettingsInput;
}>;

export type SetWalletSettingsMutation = {
  __typename?: 'Mutation';
  setWalletSettings: { __typename?: 'WalletSettings'; change_type: string };
};

export type CreateWalletReturnAddressMutationVariables = Types.Exact<{
  [key: string]: never;
}>;

export type CreateWalletReturnAddressMutation = {
  __typename?: 'Mutation';
  createWalletReturnAddress: {
    __typename?: 'WalletAddress';
    address: string;
    type: string;
  };
};

export const SetWalletSettingsDocument = gql`
  mutation SetWalletSettings($input: WalletSettingsInput!) {
    setWalletSettings(input: $input) {
      change_type
    }
  }
`;
export type SetWalletSettingsMutationFn = Apollo.MutationFunction<
  SetWalletSettingsMutation,
  SetWalletSettingsMutationVariables
>;

/**
 * __useSetWalletSettingsMutation__
 *
 * To run a mutation, you first call `useSetWalletSettingsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSetWalletSettingsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [setWalletSettingsMutation, { data, loading, error }] = useSetWalletSettingsMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useSetWalletSettingsMutation(
  baseOptions?: Apollo.MutationHookOptions<
    SetWalletSettingsMutation,
    SetWalletSettingsMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    SetWalletSettingsMutation,
    SetWalletSettingsMutationVariables
  >(SetWalletSettingsDocument, options);
}
export type SetWalletSettingsMutationHookResult = ReturnType<
  typeof useSetWalletSettingsMutation
>;
export type SetWalletSettingsMutationResult =
  Apollo.MutationResult<SetWalletSettingsMutation>;
export type SetWalletSettingsMutationOptions = Apollo.BaseMutationOptions<
  SetWalletSettingsMutation,
  SetWalletSettingsMutationVariables
>;
export const CreateWalletReturnAddressDocument = gql`
  mutation CreateWalletReturnAddress {
    createWalletReturnAddress {
      address
      type
    }
  }
`;
export type CreateWalletReturnAddressMutationFn = Apollo.MutationFunction<
  CreateWalletReturnAddressMutation,
  CreateWalletReturnAddressMutationVariables
>;

/**
 * __useCreateWalletReturnAddressMutation__
 *
 * To run a mutation, you first call `useCreateWalletReturnAddressMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateWalletReturnAddressMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createWalletReturnAddressMutation, { data, loading, error }] = useCreateWalletReturnAddressMutation({
 *   variables: {
 *   },
 * });
 */
export function useCreateWalletReturnAddressMutation(
  baseOptions?: Apollo.MutationHookOptions<
    CreateWalletReturnAddressMutation,
    CreateWalletReturnAddressMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    CreateWalletReturnAddressMutation,
    CreateWalletReturnAddressMutationVariables
  >(CreateWalletReturnAddressDocument, options);
}
export type CreateWalletReturnAddressMutationHookResult = ReturnType<
  typeof useCreateWalletReturnAddressMutation
>;
export type CreateWalletReturnAddressMutationResult =
  Apollo.MutationResult<CreateWalletReturnAddressMutation>;
export type CreateWalletReturnAddressMutationOptions =
  Apollo.BaseMutationOptions<
    CreateWalletReturnAddressMutation,
    CreateWalletReturnAddressMutationVariables
  >;
