import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type GetOwnOffersQueryVariables = Types.Exact<{ [key: string]: never }>;

export type GetOwnOffersQuery = {
  __typename?: 'Query';
  getOwnOffers: Array<{
    __typename?: 'OwnBolt12Offer';
    offer_id: string;
    bolt12: string;
    description?: string | null;
    issuer?: string | null;
    label?: string | null;
    amount: number;
    expires_at?: string | null;
    created_at: string;
    active: boolean;
    expired: boolean;
    invoices_issued: number;
    num_paths: number;
    names_node: boolean;
    path_introduction_nodes: Array<string>;
  }>;
};

export const GetOwnOffersDocument = gql`
  query GetOwnOffers {
    getOwnOffers {
      offer_id
      bolt12
      description
      issuer
      label
      amount
      expires_at
      created_at
      active
      expired
      invoices_issued
      num_paths
      names_node
      path_introduction_nodes
    }
  }
`;

/**
 * __useGetOwnOffersQuery__
 *
 * To run a query within a React component, call `useGetOwnOffersQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetOwnOffersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetOwnOffersQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetOwnOffersQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetOwnOffersQuery,
    GetOwnOffersQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetOwnOffersQuery, GetOwnOffersQueryVariables>(
    GetOwnOffersDocument,
    options
  );
}
export function useGetOwnOffersLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetOwnOffersQuery,
    GetOwnOffersQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<GetOwnOffersQuery, GetOwnOffersQueryVariables>(
    GetOwnOffersDocument,
    options
  );
}
// @ts-ignore
export function useGetOwnOffersSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetOwnOffersQuery,
    GetOwnOffersQueryVariables
  >
): Apollo.UseSuspenseQueryResult<GetOwnOffersQuery, GetOwnOffersQueryVariables>;
export function useGetOwnOffersSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetOwnOffersQuery,
        GetOwnOffersQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetOwnOffersQuery | undefined,
  GetOwnOffersQueryVariables
>;
export function useGetOwnOffersSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetOwnOffersQuery,
        GetOwnOffersQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<GetOwnOffersQuery, GetOwnOffersQueryVariables>(
    GetOwnOffersDocument,
    options
  );
}
export type GetOwnOffersQueryHookResult = ReturnType<
  typeof useGetOwnOffersQuery
>;
export type GetOwnOffersLazyQueryHookResult = ReturnType<
  typeof useGetOwnOffersLazyQuery
>;
export type GetOwnOffersSuspenseQueryHookResult = ReturnType<
  typeof useGetOwnOffersSuspenseQuery
>;
export type GetOwnOffersQueryResult = Apollo.QueryResult<
  GetOwnOffersQuery,
  GetOwnOffersQueryVariables
>;
