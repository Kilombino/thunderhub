import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type PrepareChainSendMutationVariables = Types.Exact<{
  input: Types.ChainSendInput;
}>;

export type PrepareChainSendMutation = {
  __typename?: 'Mutation';
  prepareChainSend: {
    __typename?: 'ChainSendProposal';
    id: string;
    address: string;
    address_type: string;
    amount: number;
    send_all: boolean;
    input_total: number;
    fee: number;
    vsize: number;
    fee_rate: number;
    requested_fee_rate: number;
    change: number;
    change_address?: string | null;
    change_type?: string | null;
    reserve: number;
    expires_at: string;
    inputs: Array<{
      __typename?: 'ChainSendInputCoin';
      transaction_id: string;
      transaction_vout: number;
      tokens: number;
    }>;
  };
};

export type ConfirmChainSendMutationVariables = Types.Exact<{
  id: Types.Scalars['String']['input'];
}>;

export type ConfirmChainSendMutation = {
  __typename?: 'Mutation';
  confirmChainSend: {
    __typename?: 'ChainSendResult';
    transaction_id: string;
    broadcast: boolean;
  };
};

export type CancelChainSendMutationVariables = Types.Exact<{
  id: Types.Scalars['String']['input'];
}>;

export type CancelChainSendMutation = {
  __typename?: 'Mutation';
  cancelChainSend: boolean;
};

export const PrepareChainSendDocument = gql`
  mutation PrepareChainSend($input: ChainSendInput!) {
    prepareChainSend(input: $input) {
      id
      address
      address_type
      amount
      send_all
      inputs {
        transaction_id
        transaction_vout
        tokens
      }
      input_total
      fee
      vsize
      fee_rate
      requested_fee_rate
      change
      change_address
      change_type
      reserve
      expires_at
    }
  }
`;
export type PrepareChainSendMutationFn = Apollo.MutationFunction<
  PrepareChainSendMutation,
  PrepareChainSendMutationVariables
>;

/**
 * __usePrepareChainSendMutation__
 *
 * To run a mutation, you first call `usePrepareChainSendMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `usePrepareChainSendMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [prepareChainSendMutation, { data, loading, error }] = usePrepareChainSendMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function usePrepareChainSendMutation(
  baseOptions?: Apollo.MutationHookOptions<
    PrepareChainSendMutation,
    PrepareChainSendMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    PrepareChainSendMutation,
    PrepareChainSendMutationVariables
  >(PrepareChainSendDocument, options);
}
export type PrepareChainSendMutationHookResult = ReturnType<
  typeof usePrepareChainSendMutation
>;
export type PrepareChainSendMutationResult =
  Apollo.MutationResult<PrepareChainSendMutation>;
export type PrepareChainSendMutationOptions = Apollo.BaseMutationOptions<
  PrepareChainSendMutation,
  PrepareChainSendMutationVariables
>;
export const ConfirmChainSendDocument = gql`
  mutation ConfirmChainSend($id: String!) {
    confirmChainSend(id: $id) {
      transaction_id
      broadcast
    }
  }
`;
export type ConfirmChainSendMutationFn = Apollo.MutationFunction<
  ConfirmChainSendMutation,
  ConfirmChainSendMutationVariables
>;

/**
 * __useConfirmChainSendMutation__
 *
 * To run a mutation, you first call `useConfirmChainSendMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useConfirmChainSendMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [confirmChainSendMutation, { data, loading, error }] = useConfirmChainSendMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useConfirmChainSendMutation(
  baseOptions?: Apollo.MutationHookOptions<
    ConfirmChainSendMutation,
    ConfirmChainSendMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    ConfirmChainSendMutation,
    ConfirmChainSendMutationVariables
  >(ConfirmChainSendDocument, options);
}
export type ConfirmChainSendMutationHookResult = ReturnType<
  typeof useConfirmChainSendMutation
>;
export type ConfirmChainSendMutationResult =
  Apollo.MutationResult<ConfirmChainSendMutation>;
export type ConfirmChainSendMutationOptions = Apollo.BaseMutationOptions<
  ConfirmChainSendMutation,
  ConfirmChainSendMutationVariables
>;
export const CancelChainSendDocument = gql`
  mutation CancelChainSend($id: String!) {
    cancelChainSend(id: $id)
  }
`;
export type CancelChainSendMutationFn = Apollo.MutationFunction<
  CancelChainSendMutation,
  CancelChainSendMutationVariables
>;

/**
 * __useCancelChainSendMutation__
 *
 * To run a mutation, you first call `useCancelChainSendMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCancelChainSendMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [cancelChainSendMutation, { data, loading, error }] = useCancelChainSendMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useCancelChainSendMutation(
  baseOptions?: Apollo.MutationHookOptions<
    CancelChainSendMutation,
    CancelChainSendMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    CancelChainSendMutation,
    CancelChainSendMutationVariables
  >(CancelChainSendDocument, options);
}
export type CancelChainSendMutationHookResult = ReturnType<
  typeof useCancelChainSendMutation
>;
export type CancelChainSendMutationResult =
  Apollo.MutationResult<CancelChainSendMutation>;
export type CancelChainSendMutationOptions = Apollo.BaseMutationOptions<
  CancelChainSendMutation,
  CancelChainSendMutationVariables
>;
