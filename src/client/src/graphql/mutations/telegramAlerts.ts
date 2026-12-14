import { gql } from '@apollo/client';

export const SAVE_TELEGRAM_ALERTS = gql`
  mutation SaveTelegramAlerts($input: TelegramAlertsInput!) {
    saveTelegramAlerts(input: $input) {
      available
      configured
      enabled
      token_hint
      chat_id
      language
      events {
        invoices
        payments
        chain_in
        chain_out
        channel_open
        channel_close
        splices
        forwards
        automation
      }
    }
  }
`;

export const TEST_TELEGRAM_ALERTS = gql`
  mutation TestTelegramAlerts {
    testTelegramAlerts
  }
`;

export const DELETE_TELEGRAM_ALERTS = gql`
  mutation DeleteTelegramAlerts {
    deleteTelegramAlerts
  }
`;
