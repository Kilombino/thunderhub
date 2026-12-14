import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type CloseAndSpliceMutationVariables = Types.Exact<{
  input: Types.CloseAndSpliceInput;
}>;

export type CloseAndSpliceMutation = {
  __typename?: 'Mutation';
  closeAndSplice: {
    __typename?: 'CloseSpliceJob';
    id: string;
    status: string;
    closing_txid?: string | null;
    target_peer_label?: string | null;
  };
};

export type CancelCloseSpliceMutationVariables = Types.Exact<{
  id: Types.Scalars['String']['input'];
}>;

export type CancelCloseSpliceMutation = {
  __typename?: 'Mutation';
  cancelCloseSplice: boolean;
};

export const CloseAndSpliceDocument = gql`
  mutation CloseAndSplice($input: CloseAndSpliceInput!) {
    closeAndSplice(input: $input) {
      id
      status
      closing_txid
      target_peer_label
    }
  }
`;
export type CloseAndSpliceMutationFn = Apollo.MutationFunction<
  CloseAndSpliceMutation,
  CloseAndSpliceMutationVariables
>;

/**
 * __useCloseAndSpliceMutation__
 *
 * To run a mutation, you first call `useCloseAndSpliceMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCloseAndSpliceMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [closeAndSpliceMutation, { data, loading, error }] = useCloseAndSpliceMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCloseAndSpliceMutation(
  baseOptions?: Apollo.MutationHookOptions<
    CloseAndSpliceMutation,
    CloseAndSpliceMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    CloseAndSpliceMutation,
    CloseAndSpliceMutationVariables
  >(CloseAndSpliceDocument, options);
}
export type CloseAndSpliceMutationHookResult = ReturnType<
  typeof useCloseAndSpliceMutation
>;
export type CloseAndSpliceMutationResult =
  Apollo.MutationResult<CloseAndSpliceMutation>;
export type CloseAndSpliceMutationOptions = Apollo.BaseMutationOptions<
  CloseAndSpliceMutation,
  CloseAndSpliceMutationVariables
>;
export const CancelCloseSpliceDocument = gql`
  mutation CancelCloseSplice($id: String!) {
    cancelCloseSplice(id: $id)
  }
`;
export type CancelCloseSpliceMutationFn = Apollo.MutationFunction<
  CancelCloseSpliceMutation,
  CancelCloseSpliceMutationVariables
>;

/**
 * __useCancelCloseSpliceMutation__
 *
 * To run a mutation, you first call `useCancelCloseSpliceMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCancelCloseSpliceMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [cancelCloseSpliceMutation, { data, loading, error }] = useCancelCloseSpliceMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useCancelCloseSpliceMutation(
  baseOptions?: Apollo.MutationHookOptions<
    CancelCloseSpliceMutation,
    CancelCloseSpliceMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    CancelCloseSpliceMutation,
    CancelCloseSpliceMutationVariables
  >(CancelCloseSpliceDocument, options);
}
export type CancelCloseSpliceMutationHookResult = ReturnType<
  typeof useCancelCloseSpliceMutation
>;
export type CancelCloseSpliceMutationResult =
  Apollo.MutationResult<CancelCloseSpliceMutation>;
export type CancelCloseSpliceMutationOptions = Apollo.BaseMutationOptions<
  CancelCloseSpliceMutation,
  CancelCloseSpliceMutationVariables
>;
