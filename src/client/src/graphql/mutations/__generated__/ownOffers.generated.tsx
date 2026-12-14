import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type CreateOfferMutationVariables = Types.Exact<{
  input: Types.CreateOfferInput;
}>;

export type CreateOfferMutation = {
  __typename?: 'Mutation';
  createOffer: {
    __typename?: 'CreateOfferResult';
    created: boolean;
    offer: {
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
    };
  };
};

export type SetOfferActiveMutationVariables = Types.Exact<{
  offer_id: Types.Scalars['String']['input'];
  active: Types.Scalars['Boolean']['input'];
}>;

export type SetOfferActiveMutation = {
  __typename?: 'Mutation';
  setOfferActive: boolean;
};

export const CreateOfferDocument = gql`
  mutation CreateOffer($input: CreateOfferInput!) {
    createOffer(input: $input) {
      created
      offer {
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
  }
`;
export type CreateOfferMutationFn = Apollo.MutationFunction<
  CreateOfferMutation,
  CreateOfferMutationVariables
>;

/**
 * __useCreateOfferMutation__
 *
 * To run a mutation, you first call `useCreateOfferMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateOfferMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createOfferMutation, { data, loading, error }] = useCreateOfferMutation({
 *   variables: {
 *      input: // value for 'input'
 *   },
 * });
 */
export function useCreateOfferMutation(
  baseOptions?: Apollo.MutationHookOptions<
    CreateOfferMutation,
    CreateOfferMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<CreateOfferMutation, CreateOfferMutationVariables>(
    CreateOfferDocument,
    options
  );
}
export type CreateOfferMutationHookResult = ReturnType<
  typeof useCreateOfferMutation
>;
export type CreateOfferMutationResult =
  Apollo.MutationResult<CreateOfferMutation>;
export type CreateOfferMutationOptions = Apollo.BaseMutationOptions<
  CreateOfferMutation,
  CreateOfferMutationVariables
>;
export const SetOfferActiveDocument = gql`
  mutation SetOfferActive($offer_id: String!, $active: Boolean!) {
    setOfferActive(offer_id: $offer_id, active: $active)
  }
`;
export type SetOfferActiveMutationFn = Apollo.MutationFunction<
  SetOfferActiveMutation,
  SetOfferActiveMutationVariables
>;

/**
 * __useSetOfferActiveMutation__
 *
 * To run a mutation, you first call `useSetOfferActiveMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSetOfferActiveMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [setOfferActiveMutation, { data, loading, error }] = useSetOfferActiveMutation({
 *   variables: {
 *      offer_id: // value for 'offer_id'
 *      active: // value for 'active'
 *   },
 * });
 */
export function useSetOfferActiveMutation(
  baseOptions?: Apollo.MutationHookOptions<
    SetOfferActiveMutation,
    SetOfferActiveMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    SetOfferActiveMutation,
    SetOfferActiveMutationVariables
  >(SetOfferActiveDocument, options);
}
export type SetOfferActiveMutationHookResult = ReturnType<
  typeof useSetOfferActiveMutation
>;
export type SetOfferActiveMutationResult =
  Apollo.MutationResult<SetOfferActiveMutation>;
export type SetOfferActiveMutationOptions = Apollo.BaseMutationOptions<
  SetOfferActiveMutation,
  SetOfferActiveMutationVariables
>;
