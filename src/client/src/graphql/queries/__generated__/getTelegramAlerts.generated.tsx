import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type GetTelegramAlertsQueryVariables = Types.Exact<{
  [key: string]: never;
}>;

export type GetTelegramAlertsQuery = {
  __typename?: 'Query';
  getTelegramAlerts: {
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

export const GetTelegramAlertsDocument = gql`
  query GetTelegramAlerts {
    getTelegramAlerts {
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

/**
 * __useGetTelegramAlertsQuery__
 *
 * To run a query within a React component, call `useGetTelegramAlertsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetTelegramAlertsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetTelegramAlertsQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetTelegramAlertsQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetTelegramAlertsQuery,
    GetTelegramAlertsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<
    GetTelegramAlertsQuery,
    GetTelegramAlertsQueryVariables
  >(GetTelegramAlertsDocument, options);
}
export function useGetTelegramAlertsLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetTelegramAlertsQuery,
    GetTelegramAlertsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetTelegramAlertsQuery,
    GetTelegramAlertsQueryVariables
  >(GetTelegramAlertsDocument, options);
}
// @ts-ignore
export function useGetTelegramAlertsSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetTelegramAlertsQuery,
    GetTelegramAlertsQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetTelegramAlertsQuery,
  GetTelegramAlertsQueryVariables
>;
export function useGetTelegramAlertsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetTelegramAlertsQuery,
        GetTelegramAlertsQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetTelegramAlertsQuery | undefined,
  GetTelegramAlertsQueryVariables
>;
export function useGetTelegramAlertsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetTelegramAlertsQuery,
        GetTelegramAlertsQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetTelegramAlertsQuery,
    GetTelegramAlertsQueryVariables
  >(GetTelegramAlertsDocument, options);
}
export type GetTelegramAlertsQueryHookResult = ReturnType<
  typeof useGetTelegramAlertsQuery
>;
export type GetTelegramAlertsLazyQueryHookResult = ReturnType<
  typeof useGetTelegramAlertsLazyQuery
>;
export type GetTelegramAlertsSuspenseQueryHookResult = ReturnType<
  typeof useGetTelegramAlertsSuspenseQuery
>;
export type GetTelegramAlertsQueryResult = Apollo.QueryResult<
  GetTelegramAlertsQuery,
  GetTelegramAlertsQueryVariables
>;
