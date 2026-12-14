import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type GetSpliceHistoryQueryVariables = Types.Exact<{
  [key: string]: never;
}>;

export type GetSpliceHistoryQuery = {
  __typename?: 'Query';
  getSpliceHistory: Array<{
    __typename?: 'SpliceHistoryChannel';
    channel_id: string;
    original_channel_point: string;
    channel_point: string;
    partner_public_key: string;
    peer_alias?: string | null;
    is_open: boolean;
    closing_txid?: string | null;
    capacity: number;
    original_capacity?: number | null;
    splices: Array<{
      __typename?: 'SpliceHistoryEntry';
      txid: string;
      time?: string | null;
      confirmed: boolean;
      block_height?: number | null;
      capacity_before?: number | null;
      capacity_after?: number | null;
      amount?: number | null;
      direction: string;
      fee?: number | null;
      vsize?: number | null;
      initiator?: string | null;
      initiator_inferred: boolean;
      labeled: boolean;
      approximate: boolean;
    }>;
  }>;
};

export const GetSpliceHistoryDocument = gql`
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

/**
 * __useGetSpliceHistoryQuery__
 *
 * To run a query within a React component, call `useGetSpliceHistoryQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetSpliceHistoryQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetSpliceHistoryQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetSpliceHistoryQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetSpliceHistoryQuery,
    GetSpliceHistoryQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetSpliceHistoryQuery, GetSpliceHistoryQueryVariables>(
    GetSpliceHistoryDocument,
    options
  );
}
export function useGetSpliceHistoryLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetSpliceHistoryQuery,
    GetSpliceHistoryQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetSpliceHistoryQuery,
    GetSpliceHistoryQueryVariables
  >(GetSpliceHistoryDocument, options);
}
// @ts-ignore
export function useGetSpliceHistorySuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetSpliceHistoryQuery,
    GetSpliceHistoryQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetSpliceHistoryQuery,
  GetSpliceHistoryQueryVariables
>;
export function useGetSpliceHistorySuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetSpliceHistoryQuery,
        GetSpliceHistoryQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetSpliceHistoryQuery | undefined,
  GetSpliceHistoryQueryVariables
>;
export function useGetSpliceHistorySuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetSpliceHistoryQuery,
        GetSpliceHistoryQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetSpliceHistoryQuery,
    GetSpliceHistoryQueryVariables
  >(GetSpliceHistoryDocument, options);
}
export type GetSpliceHistoryQueryHookResult = ReturnType<
  typeof useGetSpliceHistoryQuery
>;
export type GetSpliceHistoryLazyQueryHookResult = ReturnType<
  typeof useGetSpliceHistoryLazyQuery
>;
export type GetSpliceHistorySuspenseQueryHookResult = ReturnType<
  typeof useGetSpliceHistorySuspenseQuery
>;
export type GetSpliceHistoryQueryResult = Apollo.QueryResult<
  GetSpliceHistoryQuery,
  GetSpliceHistoryQueryVariables
>;
