import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type GetPendingChainTransactionsQueryVariables = Types.Exact<{
  [key: string]: never;
}>;

export type GetPendingChainTransactionsQuery = {
  __typename?: 'Query';
  getPendingChainTransactions: Array<{
    __typename?: 'PendingChainTransaction';
    id: string;
    created_at: string;
    label?: string | null;
    kind: string;
    tokens: number;
    fee?: number | null;
    vsize?: number | null;
    fee_rate?: number | null;
    can_rbf: boolean;
    rbf_refusal?: string | null;
    min_rbf_rate?: number | null;
    can_cpfp: boolean;
    cpfp_vout?: number | null;
    cpfp_tokens?: number | null;
    splice?: {
      __typename?: 'SpliceTxDetails';
      partner_public_key: string;
      peer_label: string;
      peer_kind: string;
      initiator: string;
      local_delta: number;
      remote_delta: number;
      fee?: number | null;
      our_fee?: number | null;
      state: string;
      confirmations?: number | null;
      inferred?: boolean | null;
    } | null;
  }>;
};

export const GetPendingChainTransactionsDocument = gql`
  query GetPendingChainTransactions {
    getPendingChainTransactions {
      id
      created_at
      label
      kind
      tokens
      fee
      vsize
      fee_rate
      can_rbf
      rbf_refusal
      min_rbf_rate
      can_cpfp
      cpfp_vout
      cpfp_tokens
      splice {
        partner_public_key
        peer_label
        peer_kind
        initiator
        local_delta
        remote_delta
        fee
        our_fee
        state
        confirmations
        inferred
      }
    }
  }
`;

/**
 * __useGetPendingChainTransactionsQuery__
 *
 * To run a query within a React component, call `useGetPendingChainTransactionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetPendingChainTransactionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetPendingChainTransactionsQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetPendingChainTransactionsQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetPendingChainTransactionsQuery,
    GetPendingChainTransactionsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<
    GetPendingChainTransactionsQuery,
    GetPendingChainTransactionsQueryVariables
  >(GetPendingChainTransactionsDocument, options);
}
export function useGetPendingChainTransactionsLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetPendingChainTransactionsQuery,
    GetPendingChainTransactionsQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetPendingChainTransactionsQuery,
    GetPendingChainTransactionsQueryVariables
  >(GetPendingChainTransactionsDocument, options);
}
// @ts-ignore
export function useGetPendingChainTransactionsSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetPendingChainTransactionsQuery,
    GetPendingChainTransactionsQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetPendingChainTransactionsQuery,
  GetPendingChainTransactionsQueryVariables
>;
export function useGetPendingChainTransactionsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetPendingChainTransactionsQuery,
        GetPendingChainTransactionsQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetPendingChainTransactionsQuery | undefined,
  GetPendingChainTransactionsQueryVariables
>;
export function useGetPendingChainTransactionsSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetPendingChainTransactionsQuery,
        GetPendingChainTransactionsQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetPendingChainTransactionsQuery,
    GetPendingChainTransactionsQueryVariables
  >(GetPendingChainTransactionsDocument, options);
}
export type GetPendingChainTransactionsQueryHookResult = ReturnType<
  typeof useGetPendingChainTransactionsQuery
>;
export type GetPendingChainTransactionsLazyQueryHookResult = ReturnType<
  typeof useGetPendingChainTransactionsLazyQuery
>;
export type GetPendingChainTransactionsSuspenseQueryHookResult = ReturnType<
  typeof useGetPendingChainTransactionsSuspenseQuery
>;
export type GetPendingChainTransactionsQueryResult = Apollo.QueryResult<
  GetPendingChainTransactionsQuery,
  GetPendingChainTransactionsQueryVariables
>;
