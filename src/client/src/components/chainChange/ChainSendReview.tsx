import { FC, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  useCancelChainSendMutation,
  useConfirmChainSendMutation,
  usePrepareChainSendMutation,
} from '@/graphql/mutations/__generated__/chainSend.generated';
import { ChainSendInput } from '@/graphql/types';
import { getErrorContent } from '@/utils/error';
import { getLocale, t } from '@/i18n';
import { ChangeRow, FullAddress, ReviewRow } from './ChangeAddress';

const n = (v: number) => v.toLocaleString(getLocale());

type Proposal = NonNullable<
  ReturnType<typeof usePrepareChainSendMutation>[1]['data']
>['prepareChainSend'];

/**
 * An on-chain send in two steps: `review(input)` asks the server to build
 * it (coins, fee and the change address, nothing signed), the review shows
 * it, and only "Sign and send" signs and broadcasts exactly that.
 */
export const useChainSend = (onSent: (txid: string) => void) => {
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [prepare, { loading: preparing }] = usePrepareChainSendMutation({
    onError: error => toast.error(getErrorContent(error)),
    onCompleted: data => setProposal(data.prepareChainSend),
  });
  const [cancel] = useCancelChainSendMutation();
  const [confirm, { loading: sending }] = useConfirmChainSendMutation({
    onError: error => {
      setProposal(null);
      toast.error(getErrorContent(error));
    },
    onCompleted: data => {
      const txid = data.confirmChainSend.transaction_id;
      setProposal(null);
      toast.success(t('change.send.sent', { txid: txid.slice(0, 16) + '…' }));
      onSent(txid);
    },
    refetchQueries: [
      'GetNodeInfo',
      'GetNodeBalances',
      'GetUtxos',
      'GetChainTransactions',
      'GetPendingChainTransactions',
    ],
  });

  const review = (input: ChainSendInput) => prepare({ variables: { input } });
  const back = () => {
    if (proposal) cancel({ variables: { id: proposal.id } }).catch(() => null);
    setProposal(null);
  };
  const send = () => proposal && confirm({ variables: { id: proposal.id } });

  return { proposal, review, back, send, preparing, sending };
};

export const ChainSendReview: FC<{
  proposal: Proposal;
  sending: boolean;
  onBack: () => void;
  onSend: () => void;
}> = ({ proposal: p, sending, onBack, onSend }) => (
  <div className="flex flex-col gap-2" data-testid="chain-send-review">
    <span className="text-sm font-medium">{t('change.send.reviewTitle')}</span>
    <div className="divide-y divide-border rounded border border-border text-xs">
      <ReviewRow label={t('change.send.destination')}>
        <FullAddress address={p.address} type={p.address_type} />
      </ReviewRow>
      <ReviewRow label={t('change.send.amount')}>
        <span className="font-mono font-medium">{n(p.amount)} sats</span>
      </ReviewRow>
      <ReviewRow label={t('change.send.fee')}>
        <span className="font-mono">
          {t('change.send.feeDetail', {
            fee: n(p.fee),
            rate: p.fee_rate,
            vsize: p.vsize,
          })}
        </span>
      </ReviewRow>
      <ReviewRow label={t('change.send.inputs')}>
        <span className="font-mono">
          {t('change.send.inputsDetail', {
            count: p.inputs.length,
            total: n(p.input_total),
          })}
        </span>
      </ReviewRow>
      <ChangeRow
        address={p.change_address}
        type={p.change_type}
        tokens={p.change}
      />
    </div>
    {p.reserve > 0 && (
      <p className="text-[11px] text-muted-foreground">
        {t('change.send.reserve', { reserve: n(p.reserve) })}
      </p>
    )}
    {p.fee_rate < 1 && (
      <p className="text-[11px] text-orange-600 dark:text-orange-400">
        {t('change.send.lowRate')}
      </p>
    )}
    <p className="text-[11px] text-muted-foreground">
      {t('change.send.expires')}
    </p>
    <div className="flex gap-2">
      <Button
        variant="outline"
        className="flex-1"
        disabled={sending}
        onClick={onBack}
      >
        {t('common.cancel')}
      </Button>
      <Button className="flex-1" disabled={sending} onClick={onSend}>
        {sending ? (
          <Loader2 className="animate-spin" size={16} />
        ) : (
          t('change.send.confirm')
        )}
      </Button>
    </div>
  </div>
);

/** The send the on-chain forms describe: fee rate (decimals) or target. */
export const chainSendInput = ({
  address,
  sendAll,
  tokens,
  type,
  amount,
}: {
  address: string;
  sendAll: boolean;
  tokens: number;
  type: string;
  amount: number;
}): ChainSendInput => ({
  address: address.trim(),
  ...(sendAll ? { send_all: true } : { tokens }),
  ...(type === 'target'
    ? { target_confirmations: Math.round(amount) }
    : { fee_rate: amount }),
});
