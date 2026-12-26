import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type GetWalletSettingsQueryVariables = Types.Exact<{
  [key: string]: never;
}>;

export type GetWalletSettingsQuery = {
  __typename?: 'Query';
  getWalletSettings: { __typename?: 'WalletSettings'; change_type: string };
};

export const GetWalletSettingsDocument = gql`
  query GetWalletSettings {
    getWalletSettings {
      change_type
    }
  }
`;

/**
 * __useGetWalletSettingsQuery__
 *
 * To run a query within a React component, call `useGetWalletSettingsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetWalletSettingsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetWalletSettingsQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetWalletSettingsQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetWalletSettingsQuery,
    GetWalletSettingsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<
    GetWalletSettingsQuery,
    GetWalletSettingsQueryVariables
  >(GetWalletSettingsDocument, options);
}
export function useGetWalletSettingsLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetWalletSettingsQuery,
    GetWalletSettingsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetWalletSettingsQuery,
    GetWalletSettingsQueryVariables
  >(GetWalletSettingsDocument, options);
}
// @ts-ignore
export function useGetWalletSettingsSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetWalletSettingsQuery,
    GetWalletSettingsQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetWalletSettingsQuery,
  GetWalletSettingsQueryVariables
>;
export function useGetWalletSettingsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetWalletSettingsQuery,
        GetWalletSettingsQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetWalletSettingsQuery | undefined,
  GetWalletSettingsQueryVariables
>;
export function useGetWalletSettingsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetWalletSettingsQuery,
        GetWalletSettingsQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetWalletSettingsQuery,
    GetWalletSettingsQueryVariables
  >(GetWalletSettingsDocument, options);
}
export type GetWalletSettingsQueryHookResult = ReturnType<
  typeof useGetWalletSettingsQuery
>;
export type GetWalletSettingsLazyQueryHookResult = ReturnType<
  typeof useGetWalletSettingsLazyQuery
>;
export type GetWalletSettingsSuspenseQueryHookResult = ReturnType<
  typeof useGetWalletSettingsSuspenseQuery
>;
export type GetWalletSettingsQueryResult = Apollo.QueryResult<
  GetWalletSettingsQuery,
  GetWalletSettingsQueryVariables
>;
