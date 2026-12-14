import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type GetAutomationQueryVariables = Types.Exact<{ [key: string]: never }>;

export type GetAutomationQuery = {
  __typename?: 'Query';
  getAutomation: {
    __typename?: 'AutomationState';
    available: boolean;
    config: string;
    last_runs?: string | null;
  };
};

export type GetAutomationPreviewQueryVariables = Types.Exact<{
  [key: string]: never;
}>;

export type GetAutomationPreviewQuery = {
  __typename?: 'Query';
  getAutomationPreview: {
    __typename?: 'AutomationPreview';
    closes: Array<{
      __typename?: 'AutomationCloseDecision';
      id: string;
      alias: string;
      criteria: Array<string>;
      decision: string;
      reason: string;
    }>;
    fees: Array<{
      __typename?: 'AutomationFeeProposal';
      id: string;
      alias: string;
      ratio: number;
      current_ppm: number;
      current_base_msat: number;
      proposed_ppm: number;
      proposed_base_msat: number;
      reason: string;
      change: boolean;
    }>;
    rebalances: Array<{
      __typename?: 'AutomationRebalancePlan';
      from_id: string;
      from_alias: string;
      to_id: string;
      to_alias: string;
      amount: number;
      max_fee_ppm: number;
      max_fee: number;
      fee_allowed: number;
      sources?: Array<string> | null;
      inbound_pct?: number | null;
    }>;
    targets: Array<{
      __typename?: 'AutomationTargetStatus';
      id: string;
      alias: string;
      inbound_pct: number;
      inbound_target_pct: number;
      fee_ppm: number;
      peer_fee_ppm: number;
      max_cost_pct: number;
      state: string;
    }>;
    candidates: Array<{
      __typename?: 'AutomationCandidate';
      public_key: string;
      alias: string;
      channels: number;
      capacity: number;
      median_fee_ppm: number;
      updated_at?: string | null;
      splice: boolean;
      score: number;
    }>;
    idle: Array<{
      __typename?: 'AutomationIdleChannel';
      id: string;
      alias: string;
      ratio: number;
      last_forward?: string | null;
      reason: string;
      suggestion: string;
    }>;
    reserve: {
      __typename?: 'AutomationReserve';
      onchain_confirmed: number;
      reserve: number;
      free: number;
      sat_per_vbyte?: number | null;
      open_decision: string;
    };
    summary: {
      __typename?: 'AutomationSummary';
      income_7d: number;
      income_30d: number;
      rebalance_cost_7d: number;
      rebalance_cost_30d: number;
      rebalance_cost_today: number;
      rebalances_30d: number;
      fee_changes_7d: number;
      fee_changes_30d: number;
      opens_30d: number;
      simulated_cost_30d: number;
    };
  };
};

export type GetAutomationLogQueryVariables = Types.Exact<{
  limit?: Types.InputMaybe<Types.Scalars['Int']['input']>;
}>;

export type GetAutomationLogQuery = {
  __typename?: 'Query';
  getAutomationLog: Array<{
    __typename?: 'AutomationLogEntry';
    id: number;
    at: string;
    module: string;
    action: string;
    target: string;
    detail: string;
    cost_sats: number;
    simulated: boolean;
    ok: boolean;
  }>;
};

export const GetAutomationDocument = gql`
  query GetAutomation {
    getAutomation {
      available
      config
      last_runs
    }
  }
`;

/**
 * __useGetAutomationQuery__
 *
 * To run a query within a React component, call `useGetAutomationQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetAutomationQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetAutomationQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetAutomationQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetAutomationQuery,
    GetAutomationQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetAutomationQuery, GetAutomationQueryVariables>(
    GetAutomationDocument,
    options
  );
}
export function useGetAutomationLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetAutomationQuery,
    GetAutomationQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<GetAutomationQuery, GetAutomationQueryVariables>(
    GetAutomationDocument,
    options
  );
}
// @ts-ignore
export function useGetAutomationSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetAutomationQuery,
    GetAutomationQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetAutomationQuery,
  GetAutomationQueryVariables
>;
export function useGetAutomationSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetAutomationQuery,
        GetAutomationQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetAutomationQuery | undefined,
  GetAutomationQueryVariables
>;
export function useGetAutomationSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetAutomationQuery,
        GetAutomationQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetAutomationQuery,
    GetAutomationQueryVariables
  >(GetAutomationDocument, options);
}
export type GetAutomationQueryHookResult = ReturnType<
  typeof useGetAutomationQuery
>;
export type GetAutomationLazyQueryHookResult = ReturnType<
  typeof useGetAutomationLazyQuery
>;
export type GetAutomationSuspenseQueryHookResult = ReturnType<
  typeof useGetAutomationSuspenseQuery
>;
export type GetAutomationQueryResult = Apollo.QueryResult<
  GetAutomationQuery,
  GetAutomationQueryVariables
>;
export const GetAutomationPreviewDocument = gql`
  query GetAutomationPreview {
    getAutomationPreview {
      closes {
        id
        alias
        criteria
        decision
        reason
      }
      fees {
        id
        alias
        ratio
        current_ppm
        current_base_msat
        proposed_ppm
        proposed_base_msat
        reason
        change
      }
      rebalances {
        from_id
        from_alias
        to_id
        to_alias
        amount
        max_fee_ppm
        max_fee
        fee_allowed
        sources
        inbound_pct
      }
      targets {
        id
        alias
        inbound_pct
        inbound_target_pct
        fee_ppm
        peer_fee_ppm
        max_cost_pct
        state
      }
      candidates {
        public_key
        alias
        channels
        capacity
        median_fee_ppm
        updated_at
        splice
        score
      }
      idle {
        id
        alias
        ratio
        last_forward
        reason
        suggestion
      }
      reserve {
        onchain_confirmed
        reserve
        free
        sat_per_vbyte
        open_decision
      }
      summary {
        income_7d
        income_30d
        rebalance_cost_7d
        rebalance_cost_30d
        rebalance_cost_today
        rebalances_30d
        fee_changes_7d
        fee_changes_30d
        opens_30d
        simulated_cost_30d
      }
    }
  }
`;

/**
 * __useGetAutomationPreviewQuery__
 *
 * To run a query within a React component, call `useGetAutomationPreviewQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetAutomationPreviewQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetAutomationPreviewQuery({
 *   variables: {
 *   },
 * });
 */
export function useGetAutomationPreviewQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetAutomationPreviewQuery,
    GetAutomationPreviewQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<
    GetAutomationPreviewQuery,
    GetAutomationPreviewQueryVariables
  >(GetAutomationPreviewDocument, options);
}
export function useGetAutomationPreviewLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetAutomationPreviewQuery,
    GetAutomationPreviewQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetAutomationPreviewQuery,
    GetAutomationPreviewQueryVariables
  >(GetAutomationPreviewDocument, options);
}
// @ts-ignore
export function useGetAutomationPreviewSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetAutomationPreviewQuery,
    GetAutomationPreviewQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetAutomationPreviewQuery,
  GetAutomationPreviewQueryVariables
>;
export function useGetAutomationPreviewSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetAutomationPreviewQuery,
        GetAutomationPreviewQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetAutomationPreviewQuery | undefined,
  GetAutomationPreviewQueryVariables
>;
export function useGetAutomationPreviewSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetAutomationPreviewQuery,
        GetAutomationPreviewQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetAutomationPreviewQuery,
    GetAutomationPreviewQueryVariables
  >(GetAutomationPreviewDocument, options);
}
export type GetAutomationPreviewQueryHookResult = ReturnType<
  typeof useGetAutomationPreviewQuery
>;
export type GetAutomationPreviewLazyQueryHookResult = ReturnType<
  typeof useGetAutomationPreviewLazyQuery
>;
export type GetAutomationPreviewSuspenseQueryHookResult = ReturnType<
  typeof useGetAutomationPreviewSuspenseQuery
>;
export type GetAutomationPreviewQueryResult = Apollo.QueryResult<
  GetAutomationPreviewQuery,
  GetAutomationPreviewQueryVariables
>;
export const GetAutomationLogDocument = gql`
  query GetAutomationLog($limit: Int) {
    getAutomationLog(limit: $limit) {
      id
      at
      module
      action
      target
      detail
      cost_sats
      simulated
      ok
    }
  }
`;

/**
 * __useGetAutomationLogQuery__
 *
 * To run a query within a React component, call `useGetAutomationLogQuery` and pass it any options that fit your needs.
 * When your component renders, `useGetAutomationLogQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useGetAutomationLogQuery({
 *   variables: {
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useGetAutomationLogQuery(
  baseOptions?: Apollo.QueryHookOptions<
    GetAutomationLogQuery,
    GetAutomationLogQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useQuery<GetAutomationLogQuery, GetAutomationLogQueryVariables>(
    GetAutomationLogDocument,
    options
  );
}
export function useGetAutomationLogLazyQuery(
  baseOptions?: Apollo.LazyQueryHookOptions<
    GetAutomationLogQuery,
    GetAutomationLogQueryVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useLazyQuery<
    GetAutomationLogQuery,
    GetAutomationLogQueryVariables
  >(GetAutomationLogDocument, options);
}
// @ts-ignore
export function useGetAutomationLogSuspenseQuery(
  baseOptions?: Apollo.SuspenseQueryHookOptions<
    GetAutomationLogQuery,
    GetAutomationLogQueryVariables
  >
): Apollo.UseSuspenseQueryResult<
  GetAutomationLogQuery,
  GetAutomationLogQueryVariables
>;
export function useGetAutomationLogSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetAutomationLogQuery,
        GetAutomationLogQueryVariables
      >
): Apollo.UseSuspenseQueryResult<
  GetAutomationLogQuery | undefined,
  GetAutomationLogQueryVariables
>;
export function useGetAutomationLogSuspenseQuery(
  baseOptions?:
    | Apollo.SkipToken
    | Apollo.SuspenseQueryHookOptions<
        GetAutomationLogQuery,
        GetAutomationLogQueryVariables
      >
) {
  const options =
    baseOptions === Apollo.skipToken
      ? baseOptions
      : { ...defaultOptions, ...baseOptions };
  return Apollo.useSuspenseQuery<
    GetAutomationLogQuery,
    GetAutomationLogQueryVariables
  >(GetAutomationLogDocument, options);
}
export type GetAutomationLogQueryHookResult = ReturnType<
  typeof useGetAutomationLogQuery
>;
export type GetAutomationLogLazyQueryHookResult = ReturnType<
  typeof useGetAutomationLogLazyQuery
>;
export type GetAutomationLogSuspenseQueryHookResult = ReturnType<
  typeof useGetAutomationLogSuspenseQuery
>;
export type GetAutomationLogQueryResult = Apollo.QueryResult<
  GetAutomationLogQuery,
  GetAutomationLogQueryVariables
>;
