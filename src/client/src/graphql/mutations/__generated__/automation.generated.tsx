import * as Types from '../../types';

import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
const defaultOptions = {} as const;
export type SaveAutomationMutationVariables = Types.Exact<{
  config: Types.Scalars['String']['input'];
}>;

export type SaveAutomationMutation = {
  __typename?: 'Mutation';
  saveAutomation: {
    __typename?: 'AutomationState';
    available: boolean;
    config: string;
    last_runs?: string | null;
  };
};

export type SimulateAutomationMutationVariables = Types.Exact<{
  module: Types.Scalars['String']['input'];
}>;

export type SimulateAutomationMutation = {
  __typename?: 'Mutation';
  simulateAutomation: Array<{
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

export type ImportAutomationMutationVariables = Types.Exact<{
  charge_lnd?: Types.InputMaybe<Types.Scalars['String']['input']>;
  lndg?: Types.InputMaybe<Types.Scalars['String']['input']>;
}>;

export type ImportAutomationMutation = {
  __typename?: 'Mutation';
  importAutomation: {
    __typename?: 'AutomationImportResult';
    notes: Array<string>;
    state: {
      __typename?: 'AutomationState';
      available: boolean;
      config: string;
      last_runs?: string | null;
    };
  };
};

export const SaveAutomationDocument = gql`
  mutation SaveAutomation($config: String!) {
    saveAutomation(config: $config) {
      available
      config
      last_runs
    }
  }
`;
export type SaveAutomationMutationFn = Apollo.MutationFunction<
  SaveAutomationMutation,
  SaveAutomationMutationVariables
>;

/**
 * __useSaveAutomationMutation__
 *
 * To run a mutation, you first call `useSaveAutomationMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSaveAutomationMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [saveAutomationMutation, { data, loading, error }] = useSaveAutomationMutation({
 *   variables: {
 *      config: // value for 'config'
 *   },
 * });
 */
export function useSaveAutomationMutation(
  baseOptions?: Apollo.MutationHookOptions<
    SaveAutomationMutation,
    SaveAutomationMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    SaveAutomationMutation,
    SaveAutomationMutationVariables
  >(SaveAutomationDocument, options);
}
export type SaveAutomationMutationHookResult = ReturnType<
  typeof useSaveAutomationMutation
>;
export type SaveAutomationMutationResult =
  Apollo.MutationResult<SaveAutomationMutation>;
export type SaveAutomationMutationOptions = Apollo.BaseMutationOptions<
  SaveAutomationMutation,
  SaveAutomationMutationVariables
>;
export const SimulateAutomationDocument = gql`
  mutation SimulateAutomation($module: String!) {
    simulateAutomation(module: $module) {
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
export type SimulateAutomationMutationFn = Apollo.MutationFunction<
  SimulateAutomationMutation,
  SimulateAutomationMutationVariables
>;

/**
 * __useSimulateAutomationMutation__
 *
 * To run a mutation, you first call `useSimulateAutomationMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSimulateAutomationMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [simulateAutomationMutation, { data, loading, error }] = useSimulateAutomationMutation({
 *   variables: {
 *      module: // value for 'module'
 *   },
 * });
 */
export function useSimulateAutomationMutation(
  baseOptions?: Apollo.MutationHookOptions<
    SimulateAutomationMutation,
    SimulateAutomationMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    SimulateAutomationMutation,
    SimulateAutomationMutationVariables
  >(SimulateAutomationDocument, options);
}
export type SimulateAutomationMutationHookResult = ReturnType<
  typeof useSimulateAutomationMutation
>;
export type SimulateAutomationMutationResult =
  Apollo.MutationResult<SimulateAutomationMutation>;
export type SimulateAutomationMutationOptions = Apollo.BaseMutationOptions<
  SimulateAutomationMutation,
  SimulateAutomationMutationVariables
>;
export const ImportAutomationDocument = gql`
  mutation ImportAutomation($charge_lnd: String, $lndg: String) {
    importAutomation(charge_lnd: $charge_lnd, lndg: $lndg) {
      notes
      state {
        available
        config
        last_runs
      }
    }
  }
`;
export type ImportAutomationMutationFn = Apollo.MutationFunction<
  ImportAutomationMutation,
  ImportAutomationMutationVariables
>;

/**
 * __useImportAutomationMutation__
 *
 * To run a mutation, you first call `useImportAutomationMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useImportAutomationMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [importAutomationMutation, { data, loading, error }] = useImportAutomationMutation({
 *   variables: {
 *      charge_lnd: // value for 'charge_lnd'
 *      lndg: // value for 'lndg'
 *   },
 * });
 */
export function useImportAutomationMutation(
  baseOptions?: Apollo.MutationHookOptions<
    ImportAutomationMutation,
    ImportAutomationMutationVariables
  >
) {
  const options = { ...defaultOptions, ...baseOptions };
  return Apollo.useMutation<
    ImportAutomationMutation,
    ImportAutomationMutationVariables
  >(ImportAutomationDocument, options);
}
export type ImportAutomationMutationHookResult = ReturnType<
  typeof useImportAutomationMutation
>;
export type ImportAutomationMutationResult =
  Apollo.MutationResult<ImportAutomationMutation>;
export type ImportAutomationMutationOptions = Apollo.BaseMutationOptions<
  ImportAutomationMutation,
  ImportAutomationMutationVariables
>;
