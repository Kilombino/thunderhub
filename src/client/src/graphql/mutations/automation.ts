import { gql } from '@apollo/client';

export const SAVE_AUTOMATION = gql`
  mutation SaveAutomation($config: String!) {
    saveAutomation(config: $config) {
      available
      config
      last_runs
    }
  }
`;

export const SIMULATE_AUTOMATION = gql`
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
