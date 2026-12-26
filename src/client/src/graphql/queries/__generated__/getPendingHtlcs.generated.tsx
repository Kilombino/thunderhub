import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type GetPendingHtlcsQueryVariables = Types.Exact<{
  [key: string]: never;
}>;

export type GetPendingHtlcsQuery = {
  __typename?: 'Query';
  getPendingHtlcs: Array<{
    __typename?: 'PendingHtlc';
    channel_id: string;
    partner_public_key: string;
    is_outgoing: boolean;
    tokens: number;
    timeout: number;
    blocks_left: number;
    hash: string;
    kind: string;
    counterpart_channel?: string | null;
    counterpart_public_key?: string | null;
    partner_node_info: {
      __typename?: 'Node';
      node?: { __typename?: 'NodeType'; alias: string } | null;
    };
    counterpart_node_info?: {
      __typename?: 'Node';
      node?: { __typename?: 'NodeType'; alias: string } | null;
    } | null;
  }>;
};

export const GetPendingHtlcsDocument = gql`
  query GetPendingHtlcs {
    getPendingHtlcs {
      channel_id
      partner_public_key
      partner_node_info {
        node {
          alias
        }
      }
      is_outgoing
      tokens
      timeout
      blocks_left
      hash
      kind
      counterpart_channel
      counterpart_public_key
      counterpart_node_info {
        node {
          alias
        }
      }
    }
  }
`;

/**
 * __useGetPendingHtlcsQuery__
 *
 * To run a query within a React component, call `useGetPendingHtlcsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetPendingHtlcsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetPendingHtlcsQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetPendingHtlcsQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetPendingHtlcsQuery,
    GetPendingHtlcsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetPendingHtlcsQuery, GetPendingHtlcsQueryVariables>(
    GetPendingHtlcsDocument,
    options
  );
}
export function useGetPendingHtlcsLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetPendingHtlcsQuery,
    GetPendingHtlcsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetPendingHtlcsQuery,
    GetPendingHtlcsQueryVariables
  >(GetPendingHtlcsDocument, options);
}
// @ts-ignore
export function useGetPendingHtlcsSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetPendingHtlcsQuery,
    GetPendingHtlcsQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetPendingHtlcsQuery,
  GetPendingHtlcsQueryVariables
>;
export function useGetPendingHtlcsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetPendingHtlcsQuery,
        GetPendingHtlcsQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetPendingHtlcsQuery | undefined,
  GetPendingHtlcsQueryVariables
>;
export function useGetPendingHtlcsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetPendingHtlcsQuery,
        GetPendingHtlcsQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetPendingHtlcsQuery,
    GetPendingHtlcsQueryVariables
  >(GetPendingHtlcsDocument, options);
}
export type GetPendingHtlcsQueryHookResult = ReturnType<
  typeof useGetPendingHtlcsQuery
>;
export type GetPendingHtlcsLazyQueryHookResult = ReturnType<
  typeof useGetPendingHtlcsLazyQuery
>;
export type GetPendingHtlcsSuspenseQueryHookResult = ReturnType<
  typeof useGetPendingHtlcsSuspenseQuery
>;
export type GetPendingHtlcsQueryResult = Apollo.QueryResult<
  GetPendingHtlcsQuery,
  GetPendingHtlcsQueryVariables
>;
