import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type SaveTelegramAlertsMutationVariables = Types.Exact<{
  input: Types.TelegramAlertsInput;
}>;

export type SaveTelegramAlertsMutation = {
  __typename?: 'Mutation';
  saveTelegramAlerts: {
    __typename?: 'TelegramAlertsConfig';
    available: boolean;
    configured: boolean;
    enabled: boolean;
    token_hint?: string | null;
    chat_id?: string | null;
    language: string;
    events: {
      __typename?: 'TelegramAlertEvents';
      invoices: boolean;
      payments: boolean;
      chain_in: boolean;
      chain_out: boolean;
      channel_open: boolean;
      channel_close: boolean;
      splices: boolean;
      forwards: boolean;
      automation: boolean;
    };
  };
};

export type TestTelegramAlertsMutationVariables = Types.Exact<{
  [key: string]: never;
}>;

export type TestTelegramAlertsMutation = {
  __typename?: 'Mutation';
  testTelegramAlerts: boolean;
};

export type DeleteTelegramAlertsMutationVariables = Types.Exact<{
  [key: string]: never;
}>;

export type DeleteTelegramAlertsMutation = {
  __typename?: 'Mutation';
  deleteTelegramAlerts: boolean;
};

export const SaveTelegramAlertsDocument = gql`
  mutation SaveTelegramAlerts($input: TelegramAlertsInput!) {
    saveTelegramAlerts(input: $input) {
      available
      configured
      enabled
      token_hint
      chat_id
      language
      events {
        invoices
        payments
        chain_in
        chain_out
        channel_open
        channel_close
        splices
        forwards
        automation
      }
    }
  }
`;
export type SaveTelegramAlertsMutationFn = Apollo.MutationFunction<
  SaveTelegramAlertsMutation,
  SaveTelegramAlertsMutationVariables
>;

/**
 * __useSaveTelegramAlertsMutation__
 *
 * To run a mutation, you first call `useSaveTelegramAlertsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSaveTelegramAlertsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [saveTelegramAlertsMutation, { data, loading, error }] = useSaveTelegramAlertsMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useSaveTelegramAlertsMutation(
  baseOptions?: Apollo.MutationHookOptions<
    SaveTelegramAlertsMutation,
    SaveTelegramAlertsMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    SaveTelegramAlertsMutation,
    SaveTelegramAlertsMutationVariables
  >(SaveTelegramAlertsDocument, options);
}
export type SaveTelegramAlertsMutationHookResult = ReturnType<
  typeof useSaveTelegramAlertsMutation
>;
export type SaveTelegramAlertsMutationResult =
  Apollo.MutationResult<SaveTelegramAlertsMutation>;
export type SaveTelegramAlertsMutationOptions = Apollo.BaseMutationOptions<
  SaveTelegramAlertsMutation,
  SaveTelegramAlertsMutationVariables
>;
export const TestTelegramAlertsDocument = gql`
  mutation TestTelegramAlerts {
    testTelegramAlerts
  }
`;
export type TestTelegramAlertsMutationFn = Apollo.MutationFunction<
  TestTelegramAlertsMutation,
  TestTelegramAlertsMutationVariables
>;

/**
 * __useTestTelegramAlertsMutation__
 *
 * To run a mutation, you first call `useTestTelegramAlertsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useTestTelegramAlertsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [testTelegramAlertsMutation, { data, loading, error }] = useTestTelegramAlertsMutation({
 *   variables: {
 *   },
 * });
 */
export function useTestTelegramAlertsMutation(
  baseOptions?: Apollo.MutationHookOptions<
    TestTelegramAlertsMutation,
    TestTelegramAlertsMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    TestTelegramAlertsMutation,
    TestTelegramAlertsMutationVariables
  >(TestTelegramAlertsDocument, options);
}
export type TestTelegramAlertsMutationHookResult = ReturnType<
  typeof useTestTelegramAlertsMutation
>;
export type TestTelegramAlertsMutationResult =
  Apollo.MutationResult<TestTelegramAlertsMutation>;
export type TestTelegramAlertsMutationOptions = Apollo.BaseMutationOptions<
  TestTelegramAlertsMutation,
  TestTelegramAlertsMutationVariables
>;
export const DeleteTelegramAlertsDocument = gql`
  mutation DeleteTelegramAlerts {
    deleteTelegramAlerts
  }
`;
export type DeleteTelegramAlertsMutationFn = Apollo.MutationFunction<
  DeleteTelegramAlertsMutation,
  DeleteTelegramAlertsMutationVariables
>;

/**
 * __useDeleteTelegramAlertsMutation__
 *
 * To run a mutation, you first call `useDeleteTelegramAlertsMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteTelegramAlertsMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteTelegramAlertsMutation, { data, loading, error }] = useDeleteTelegramAlertsMutation({
 *   variables: {
 *   },
 * });
 */
export function useDeleteTelegramAlertsMutation(
  baseOptions?: Apollo.MutationHookOptions<
    DeleteTelegramAlertsMutation,
    DeleteTelegramAlertsMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    DeleteTelegramAlertsMutation,
    DeleteTelegramAlertsMutationVariables
  >(DeleteTelegramAlertsDocument, options);
}
export type DeleteTelegramAlertsMutationHookResult = ReturnType<
  typeof useDeleteTelegramAlertsMutation
>;
export type DeleteTelegramAlertsMutationResult =
  Apollo.MutationResult<DeleteTelegramAlertsMutation>;
export type DeleteTelegramAlertsMutationOptions = Apollo.BaseMutationOptions<
  DeleteTelegramAlertsMutation,
  DeleteTelegramAlertsMutationVariables
>;
