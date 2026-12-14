import type { PartialMessages } from '../../index';

export const live: PartialMessages['live'] = {
  invoicePaid: '⚡ Recibido {amount}',
  paymentSent: '💸 Pagado {amount} (comisión {fee})',
  chainSentConfirmed: '⛓️ Confirmado: enviados {amount} on-chain',
  channelOpened: 'Canal abierto ({amount})',
  channelClosed: 'Canal cerrado: vuelven {amount} a la cartera',
};
