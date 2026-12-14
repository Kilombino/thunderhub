import { gql } from '@apollo/client';

export const GET_TELEGRAM_ALERTS = gql`
  query GetTelegramAlerts {
    getTelegramAlerts {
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
