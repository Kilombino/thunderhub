import { useApolloClient } from '@apollo/client';
import { FC, useCallback, useEffect, useRef } from 'react';
import { getNodeLink, getTransactionLink } from '../components/generic/helpers';
import { useNotificationState } from '../context/NotificationContext';
import { useEventLog, EventField } from '../context/EventLogContext';
import { formatSats } from '../utils/helpers';
import { useChannelInfo } from './UseChannelInfo';
import { useNodeDetails } from './UseNodeDetails';
import { useSse, useSseEvent } from './useSse';
import toast from 'react-hot-toast';
import { t } from '@/i18n';
import { spliceAmounts, spliceBy, splicePeer } from '../views/chain/spliceText';

const refetchTimeMs = 1000 * 1;
const BALANCE_POLL_MS = 60 * 1000;

const PeerAlias: FC<{ pubkey: string }> = ({ pubkey }) => {
  const { alias } = useNodeDetails(pubkey);

  return <div>{getNodeLink(pubkey, alias)}</div>;
};

const ChannelPeerAlias: FC<{ id: string }> = ({ id }) => {
  const {
    peer: { alias, pubkey },
  } = useChannelInfo(id);

  return <div> {getNodeLink(pubkey, alias)}</div>;
};

export const useListener = (disabled?: boolean) => {
  const { channels, forwardAttempts, forwards, invoices, payments, chain } =
    useNotificationState();
  // LND tells a transaction when it reaches the node and again when it confirms: each once.
  const chainSeen = useRef<Set<string>>(new Set());

  const { addEvent } = useEventLog();

  const refetchQueryTimeout: { current: ReturnType<typeof setTimeout> | null } =
    useRef(null);

  const client = useApolloClient();

  const { status } = useSse(disabled);

  // Queries asked for since the last refetch: events close together add up
  // instead of the last one replacing the others.
  const pendingQueries = useRef<Set<string>>(new Set());

  const handleRefetchQueries = useCallback(
    (extra: string[] = []) => {
      extra.forEach(q => pendingQueries.current.add(q));
      if (!!refetchQueryTimeout.current) {
        clearTimeout(refetchQueryTimeout.current);
      }

      refetchQueryTimeout.current = setTimeout(async () => {
        const queries = [...pendingQueries.current];
        pendingQueries.current.clear();
        client.refetchQueries({
          include: ['GetNodeBalances', 'GetNodeInfo', ...queries],
        });
      }, refetchTimeMs);
    },
    [client]
  );

  useEffect(() => {
    return () => {
      if (!!refetchQueryTimeout.current) {
        clearTimeout(refetchQueryTimeout.current);
      }
    };
  }, []);

  // XBT fork: events sent while the page was not listening (connection lost,
  // tab asleep) are never repeated, so read the balances again when the
  // connection comes back, when the tab is shown again and once a minute.
  const wasConnected = useRef(false);
  useEffect(() => {
    if (status === 'connected') {
      if (wasConnected.current) {
        handleRefetchQueries(['GetChainTransactions', 'GetUtxos']);
      }
      wasConnected.current = true;
    }
  }, [status, handleRefetchQueries]);

  useEffect(() => {
    if (disabled) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') handleRefetchQueries();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        client.refetchQueries({ include: ['GetNodeBalances'] });
      }
    }, BALANCE_POLL_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      clearInterval(timer);
    };
  }, [disabled, client, handleRefetchQueries]);

  const handleInvoice = useCallback(
    (message: any) => {
      // Balances are read again whatever the notification settings say.
      handleRefetchQueries(['GetInvoices']);
      if (!invoices) return;

      const { tokens, is_confirmed, description, description_hash, received } =
        message;

      if (is_confirmed) {
        toast.success(
          t('live.invoicePaid', { amount: formatSats(received || tokens) }) +
            (description ? `\n${description}` : ''),
          { duration: 10_000 }
        );
        addEvent({
          title: 'Invoice Paid',
          summary: [{ label: 'Amount', value: formatSats(received) }],
          details: [
            { label: 'Description', value: description },
            { label: 'Description Hash', value: description_hash },
          ],
        });
      } else {
        addEvent({
          title: 'New Invoice Created',
          summary: [{ label: 'Amount', value: formatSats(tokens) }],
          details: [
            { label: 'Description', value: description },
            { label: 'Description Hash', value: description_hash },
          ],
        });
      }
    },
    [handleRefetchQueries, invoices, addEvent]
  );

  const handlePayment = useCallback(
    (message: any) => {
      handleRefetchQueries(['GetPayments']);
      if (!payments) return;

      const { hops, fee, destination, tokens } = message;
      toast.success(
        t('live.paymentSent', {
          amount: formatSats(tokens),
          fee: formatSats(fee || 0),
        }),
        { duration: 8_000 }
      );

      const hopFields: EventField[] = hops.map((h: any, index: number) => ({
        label: `Hop ${index + 1}`,
        value: h.channel,
      }));

      addEvent({
        title: 'New Payment',
        summary: [
          { label: 'Amount', value: formatSats(tokens) },
          { label: 'Destination', value: <PeerAlias pubkey={destination} /> },
        ],
        details: [
          ...(fee ? [{ label: 'Fee', value: formatSats(fee) }] : []),
          ...hopFields,
        ],
      });
    },
    [handleRefetchQueries, payments, addEvent]
  );

  const handleForward = useCallback(
    (message: any) => {
      const {
        is_confirmed,
        is_receive,
        is_send,
        out_channel,
        fee,
        in_channel,
        tokens,
      } = message;

      if (is_send || is_receive) return;

      if (!is_confirmed && forwardAttempts) {
        addEvent({
          title: 'Forward Attempt',
          summary: [{ label: 'Tokens', value: formatSats(tokens) }],
          details: [
            { label: 'In Peer', value: <ChannelPeerAlias id={in_channel} /> },
            { label: 'Out Peer', value: <ChannelPeerAlias id={out_channel} /> },
            { label: 'In Channel', value: in_channel },
            { label: 'Out Channel', value: out_channel },
            ...(fee ? [{ label: 'Fee', value: formatSats(fee) }] : []),
          ],
          status: 'error',
        });
      }

      if (is_confirmed && forwards) {
        addEvent({
          title: 'Successful Forward',
          summary: fee ? [{ label: 'Fee', value: formatSats(fee) }] : [],
          details: [
            { label: 'In Peer', value: <ChannelPeerAlias id={in_channel} /> },
            { label: 'Out Peer', value: <ChannelPeerAlias id={out_channel} /> },
            { label: 'In Channel', value: in_channel },
            { label: 'Out Channel', value: out_channel },
          ],
        });
        handleRefetchQueries(['GetForwards']);
      }
    },
    [handleRefetchQueries, forwardAttempts, forwards, addEvent]
  );

  const handleClosed = useCallback(
    (message: any) => {
      handleRefetchQueries([
        'GetChannels',
        'GetPendingChannels',
        'GetClosedChannels',
      ]);
      if (!channels) return;
      toast(
        t('live.channelClosed', {
          amount: formatSats(message?.final_local_balance || 0),
        }),
        { duration: 10_000, icon: '🔒' }
      );

      const {
        capacity,
        close_transaction_id,
        id,
        is_breach_close,
        is_cooperative_close,
        is_funding_cancel,
        is_local_force_close,
        is_remote_force_close,
        partner_public_key,
        transaction_id,
      } = message;

      const getCloseType = (): string => {
        const types: string[] = [];

        if (is_breach_close) {
          types.push('Breach');
        }
        if (is_cooperative_close) {
          types.push('Cooperative');
        }
        if (is_funding_cancel) {
          types.push('Funding Cancel');
        }
        if (is_local_force_close) {
          types.push('Local Force Close');
        }
        if (is_remote_force_close) {
          types.push('Remote Force Close');
        }

        return types.join(', ');
      };

      addEvent({
        title: 'Channel Closed',
        summary: [
          { label: 'Reason', value: getCloseType() },
          { label: 'Capacity', value: formatSats(capacity) },
        ],
        details: [
          { label: 'Id', value: id },
          {
            label: 'Peer',
            value: <PeerAlias pubkey={partner_public_key} />,
          },
          ...(transaction_id
            ? [{ label: 'Tx', value: getTransactionLink(transaction_id) }]
            : []),
          ...(close_transaction_id
            ? [
                {
                  label: 'Closing Tx',
                  value: getTransactionLink(close_transaction_id),
                },
              ]
            : []),
        ],
      });
    },
    [handleRefetchQueries, channels, addEvent]
  );

  const handleOpen = useCallback(
    (message: any) => {
      handleRefetchQueries(['GetChannels', 'GetPendingChannels']);
      if (!channels) return;
      toast(
        t('live.channelOpened', { amount: formatSats(message?.capacity || 0) }),
        { duration: 8_000, icon: '🌱' }
      );

      const {
        id,
        partner_public_key,
        remote_balance,
        local_balance,
        capacity,
        is_partner_initiated,
        is_private,
      } = message;

      addEvent({
        title: 'Channel Opened',
        summary: [
          { label: 'Capacity', value: formatSats(capacity) },
          {
            label: 'Initiated By',
            value: is_partner_initiated ? 'Your Peer' : 'You',
          },
        ],
        details: [
          { label: 'Id', value: id },
          {
            label: 'Peer',
            value: <PeerAlias pubkey={partner_public_key} />,
          },
          { label: 'Private', value: is_private ? 'Yes' : 'No' },
          { label: 'Local', value: formatSats(local_balance) },
          { label: 'Remote', value: formatSats(remote_balance) },
        ],
      });
    },
    [handleRefetchQueries, channels, addEvent]
  );

  const handleOpening = useCallback(
    (message: any) => {
      if (!channels) return;

      addEvent({
        title: 'Channel Opening',
        summary: [
          {
            label: 'Transaction',
            value: getTransactionLink(message.transaction_id),
          },
        ],
      });
      handleRefetchQueries(['GetChannels', 'GetPendingChannels']);
    },
    [handleRefetchQueries, channels, addEvent]
  );

  // XBT fork: an on-chain payment coming in, told as it arrives (unconfirmed) and when it confirms.
  const handleChain = useCallback(
    (message: any) => {
      const { id, is_outgoing, is_confirmed, tokens, output_addresses } =
        message || {};
      if (!id) return;
      const key = `${id}:${is_confirmed ? 1 : 0}`;
      if (chainSeen.current.has(key)) return;
      chainSeen.current.add(key);
      // Sends too: the wallet balance and the pending list change with them.
      handleRefetchQueries([
        'GetChainTransactions',
        'GetUtxos',
        'GetPendingChainTransactions',
      ]);
      if (!chain) return;
      if (/^splice:/.test(message?.description || '')) {
        const sp = message?.splice;
        toast(
          sp
            ? t('chain.splice.toast', {
                peer: splicePeer(sp),
                amounts: spliceAmounts(sp),
                by: spliceBy(sp),
              })
            : t('chain.splice.toastPlain'),
          { duration: 10_000, icon: '🔀' }
        );
        return;
      }
      if (is_outgoing) {
        if (is_confirmed) {
          toast.success(
            t('live.chainSentConfirmed', {
              amount: formatSats(Math.abs(tokens || 0)),
            }),
            { duration: 8_000 }
          );
        }
        return;
      }
      const amount = formatSats(tokens);
      addEvent({
        title: is_confirmed
          ? t('wallet.receiveOnChain.confirmedTitle')
          : t('wallet.receiveOnChain.incomingTitle'),
        summary: [{ label: 'Amount', value: amount }],
        details: [
          { label: 'Tx', value: getTransactionLink(id) },
          ...(output_addresses?.length
            ? [{ label: 'Address', value: output_addresses.join(', ') }]
            : []),
        ],
      });
      toast.success(
        is_confirmed
          ? t('wallet.receiveOnChain.confirmed', { amount })
          : t('wallet.receiveOnChain.incoming', { amount }),
        { duration: 10_000 }
      );
    },
    [handleRefetchQueries, chain, addEvent]
  );

  useSseEvent('chain_transaction', handleChain);
  useSseEvent('invoice_updated', handleInvoice);
  useSseEvent('payment', handlePayment);
  useSseEvent('forward', handleForward);
  useSseEvent('channel_closed', handleClosed);
  useSseEvent('channel_opened', handleOpen);
  useSseEvent('channel_opening', handleOpening);
};
