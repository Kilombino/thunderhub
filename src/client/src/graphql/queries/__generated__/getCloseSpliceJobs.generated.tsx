import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type GetCloseSpliceJobsQueryVariables = Types.Exact<{
  [key: string]: never;
}>;

export type GetCloseSpliceJobsQuery = {
  __typename?: 'Query';
  getCloseSpliceJobs: Array<{
    __typename?: 'CloseSpliceJob';
    id: string;
    close_channel_id: string;
    close_peer_key: string;
    close_peer_label?: string | null;
    closing_txid?: string | null;
    close_output?: string | null;
    close_amount?: number | null;
    target_channel_point: string;
    target_peer_key: string;
    target_peer_label?: string | null;
    status: string;
    detail?: string | null;
    splice_txid?: string | null;
    attempts: number;
    created_at: string;
    updated_at: string;
  }>;
};

export const GetCloseSpliceJobsDocument = gql`
  query GetCloseSpliceJobs {
    getCloseSpliceJobs {
      id
      close_channel_id
      close_peer_key
      close_peer_label
      closing_txid
      close_output
      close_amount
      target_channel_point
      target_peer_key
      target_peer_label
      status
      detail
      splice_txid
      attempts
      created_at
      updated_at
    }
  }
`;

/**
 * __useGetCloseSpliceJobsQuery__
 *
 * To run a query within a React component, call `useGetCloseSpliceJobsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetCloseSpliceJobsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetCloseSpliceJobsQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetCloseSpliceJobsQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetCloseSpliceJobsQuery,
    GetCloseSpliceJobsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<
    GetCloseSpliceJobsQuery,
    GetCloseSpliceJobsQueryVariables
  >(GetCloseSpliceJobsDocument, options);
}
export function useGetCloseSpliceJobsLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetCloseSpliceJobsQuery,
    GetCloseSpliceJobsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetCloseSpliceJobsQuery,
    GetCloseSpliceJobsQueryVariables
  >(GetCloseSpliceJobsDocument, options);
}
// @ts-ignore
export function useGetCloseSpliceJobsSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetCloseSpliceJobsQuery,
    GetCloseSpliceJobsQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetCloseSpliceJobsQuery,
  GetCloseSpliceJobsQueryVariables
>;
export function useGetCloseSpliceJobsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetCloseSpliceJobsQuery,
        GetCloseSpliceJobsQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetCloseSpliceJobsQuery | undefined,
  GetCloseSpliceJobsQueryVariables
>;
export function useGetCloseSpliceJobsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetCloseSpliceJobsQuery,
        GetCloseSpliceJobsQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetCloseSpliceJobsQuery,
    GetCloseSpliceJobsQueryVariables
  >(GetCloseSpliceJobsDocument, options);
}
export type GetCloseSpliceJobsQueryHookResult = ReturnType<
  typeof useGetCloseSpliceJobsQuery
>;
export type GetCloseSpliceJobsLazyQueryHookResult = ReturnType<
  typeof useGetCloseSpliceJobsLazyQuery
>;
export type GetCloseSpliceJobsSuspenseQueryHookResult = ReturnType<
  typeof useGetCloseSpliceJobsSuspenseQuery
>;
export type GetCloseSpliceJobsQueryResult = Apollo.QueryResult<
  GetCloseSpliceJobsQuery,
  GetCloseSpliceJobsQueryVariables
>;
