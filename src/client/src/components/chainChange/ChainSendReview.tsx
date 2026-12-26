import { FC, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  useCancelChainSendMutation,
  useConfirmChainSendMutation,
  useEstimateChainSendQuery,
  usePrepareChainSendMutation,
} from '@/graphql/mutations/__generated__/chainSend.generated';
import { ChainSendInput } from '@/graphql/types';
import { chainSendInput } from './chainSend.helpers';

export { chainSendInput };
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
}> = ({ proposal: p, sending, onBack, onSend }) => {
  // The review can open below a long form (the coin list): bring it and
  // its buttons into view once.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'end' });
  }, [p.id]);
  return (
    <div
      className="flex flex-col gap-2"
      data-testid="chain-send-review"
      ref={ref}
    >
      <span className="text-sm font-medium">
        {t('change.send.reviewTitle')}
      </span>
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
          <span className="flex flex-col items-start gap-0.5 font-mono sm:items-end">
            <span>
              {t('change.send.inputsDetail', {
                count: p.inputs.length,
                total: n(p.input_total),
              })}
            </span>
            {p.inputs.map(i => (
              <span
                key={`${i.transaction_id}:${i.transaction_vout}`}
                className="text-[10px] text-muted-foreground"
                data-review-coin={`${i.transaction_id}:${i.transaction_vout}`}
              >
                {i.transaction_id.slice(0, 8)}…{i.transaction_id.slice(-8)}:
                {i.transaction_vout} · {n(i.tokens)}
              </span>
            ))}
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
};

/**
 * The fee the form's send would pay, asked of the server (the same
 * planning prepareChainSend signs, nothing leased), a moment after the
 * form stops changing. Null while incomplete or when it can't be built.
 */
export const useChainSendEstimate = (
  form: Parameters<typeof chainSendInput>[0],
  ready: boolean
) => {
  const input = ready ? chainSendInput(form) : null;
  const key = input ? JSON.stringify(input) : '';
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(key), 500);
    return () => clearTimeout(timer);
  }, [key]);
  const { data, loading, error } = useEstimateChainSendQuery({
    variables: { input: debounced ? JSON.parse(debounced) : null },
    skip: !debounced,
    fetchPolicy: 'network-only',
  });
  if (!key || key !== debounced) return { estimate: null, pending: !!key };
  return {
    estimate: error ? null : data?.estimateChainSend || null,
    pending: loading,
    error: error ? getErrorContent(error) : null,
  };
};

/** "(~231 sats · 1.51 sat/vB)" next to the fee field. */
export const ChainSendFeeHint: FC<{
  hint: ReturnType<typeof useChainSendEstimate>;
}> = ({ hint }) => {
  if (hint.pending) return <>(…)</>;
  if (!hint.estimate) {
    return hint.error ? (
      <span
        className="text-orange-600 dark:text-orange-400"
        data-testid="send-fee-error"
      >
        ({hint.error})
      </span>
    ) : null;
  }
  return (
    <span data-testid="send-fee-estimate">
      (~
      {t('change.send.feeHint', {
        fee: n(hint.estimate.fee),
        rate: hint.estimate.fee_rate,
      })}
      )
    </span>
  );
};
