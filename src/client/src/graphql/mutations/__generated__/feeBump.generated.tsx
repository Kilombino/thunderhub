import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type PrepareFeeBumpMutationVariables = Types.Exact<{
  transaction_id: Types.Scalars['String']['input'];
  method: Types.Scalars['String']['input'];
  fee_rate: Types.Scalars['Float']['input'];
  change_type?: Types.InputMaybe<Types.Scalars['String']['input']>;
}>;

export type PrepareFeeBumpMutation = {
  __typename?: 'Mutation';
  prepareFeeBump: {
    __typename?: 'FeeBumpProposal';
    id: string;
    method: string;
    transaction_id: string;
    requested_rate: number;
    fee: number;
    vsize: number;
    fee_rate: number;
    package_rate?: number | null;
    original_fee: number;
    original_rate: number;
    wallet_output: number;
    wallet_address?: string | null;
    wallet_address_type?: string | null;
  };
};

export type ConfirmFeeBumpMutationVariables = Types.Exact<{
  id: Types.Scalars['String']['input'];
}>;

export type ConfirmFeeBumpMutation = {
  __typename?: 'Mutation';
  confirmFeeBump: {
    __typename?: 'FeeBumpResult';
    transaction_id: string;
    broadcast: boolean;
  };
};

export type CancelFeeBumpMutationVariables = Types.Exact<{
  id: Types.Scalars['String']['input'];
}>;

export type CancelFeeBumpMutation = {
  __typename?: 'Mutation';
  cancelFeeBump: boolean;
};

export const PrepareFeeBumpDocument = gql`
  mutation PrepareFeeBump(
    $transaction_id: String!
    $method: String!
    $fee_rate: Float!
    $change_type: String
  ) {
    prepareFeeBump(
      transaction_id: $transaction_id
      method: $method
      fee_rate: $fee_rate
      change_type: $change_type
    ) {
      id
      method
      transaction_id
      requested_rate
      fee
      vsize
      fee_rate
      package_rate
      original_fee
      original_rate
      wallet_output
      wallet_address
      wallet_address_type
    }
  }
`;
export type PrepareFeeBumpMutationFn = Apollo.MutationFunction<
  PrepareFeeBumpMutation,
  PrepareFeeBumpMutationVariables
>;

/**
 * __usePrepareFeeBumpMutation__
 *
 * To run a mutation, you first call `usePrepareFeeBumpMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `usePrepareFeeBumpMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [prepareFeeBumpMutation, { data, loading, error }] = usePrepareFeeBumpMutation({
 *   variables: {
 *      transaction_id: // value for 'transaction_id'
 *      method: // value for 'method'
 *      fee_rate: // value for 'fee_rate'
 *      change_type: // value for 'change_type'
 *   },
 * });
 */
export function usePrepareFeeBumpMutation(
  baseOptions?: Apollo.MutationHookOptions<
    PrepareFeeBumpMutation,
    PrepareFeeBumpMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    PrepareFeeBumpMutation,
    PrepareFeeBumpMutationVariables
  >(PrepareFeeBumpDocument, options);
}
export type PrepareFeeBumpMutationHookResult = ReturnType<
  typeof usePrepareFeeBumpMutation
>;
export type PrepareFeeBumpMutationResult =
  Apollo.MutationResult<PrepareFeeBumpMutation>;
export type PrepareFeeBumpMutationOptions = Apollo.BaseMutationOptions<
  PrepareFeeBumpMutation,
  PrepareFeeBumpMutationVariables
>;
export const ConfirmFeeBumpDocument = gql`
  mutation ConfirmFeeBump($id: String!) {
    confirmFeeBump(id: $id) {
      transaction_id
      broadcast
    }
  }
`;
export type ConfirmFeeBumpMutationFn = Apollo.MutationFunction<
  ConfirmFeeBumpMutation,
  ConfirmFeeBumpMutationVariables
>;

/**
 * __useConfirmFeeBumpMutation__
 *
 * To run a mutation, you first call `useConfirmFeeBumpMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useConfirmFeeBumpMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [confirmFeeBumpMutation, { data, loading, error }] = useConfirmFeeBumpMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useConfirmFeeBumpMutation(
  baseOptions?: Apollo.MutationHookOptions<
    ConfirmFeeBumpMutation,
    ConfirmFeeBumpMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    ConfirmFeeBumpMutation,
    ConfirmFeeBumpMutationVariables
  >(ConfirmFeeBumpDocument, options);
}
export type ConfirmFeeBumpMutationHookResult = ReturnType<
  typeof useConfirmFeeBumpMutation
>;
export type ConfirmFeeBumpMutationResult =
  Apollo.MutationResult<ConfirmFeeBumpMutation>;
export type ConfirmFeeBumpMutationOptions = Apollo.BaseMutationOptions<
  ConfirmFeeBumpMutation,
  ConfirmFeeBumpMutationVariables
>;
export const CancelFeeBumpDocument = gql`
  mutation CancelFeeBump($id: String!) {
    cancelFeeBump(id: $id)
  }
`;
export type CancelFeeBumpMutationFn = Apollo.MutationFunction<
  CancelFeeBumpMutation,
  CancelFeeBumpMutationVariables
>;

/**
 * __useCancelFeeBumpMutation__
 *
 * To run a mutation, you first call `useCancelFeeBumpMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCancelFeeBumpMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [cancelFeeBumpMutation, { data, loading, error }] = useCancelFeeBumpMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useCancelFeeBumpMutation(
  baseOptions?: Apollo.MutationHookOptions<
    CancelFeeBumpMutation,
    CancelFeeBumpMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    CancelFeeBumpMutation,
    CancelFeeBumpMutationVariables
  >(CancelFeeBumpDocument, options);
}
export type CancelFeeBumpMutationHookResult = ReturnType<
  typeof useCancelFeeBumpMutation
>;
export type CancelFeeBumpMutationResult =
  Apollo.MutationResult<CancelFeeBumpMutation>;
export type CancelFeeBumpMutationOptions = Apollo.BaseMutationOptions<
  CancelFeeBumpMutation,
  CancelFeeBumpMutationVariables
>;
