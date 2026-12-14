import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Info, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { useEstimateSpliceLazyQuery } from '@/graphql/queries/__generated__/estimateSplice.generated';
import { useCloseAndSpliceMutation } from '@/graphql/mutations/__generated__/closeSplice.generated';
import { useSpliceStatus } from '@/views/channels/splice/SpliceView';
import { getErrorContent } from '@/utils/error';
import { getLocale, t } from '@/i18n';

/** A cooperative close of a 2-of-2 to two P2TR outputs: about 170 vB at most. */
const CLOSE_VSIZE = 170;

/** What a cooperative close gives back: the opener pays the close fee. */
export const estimateCloseReturn = (
  localBalance: number,
  commitFee: number,
  weOpened: boolean,
  feeRate: number
) => {
  if (!weOpened) return { amount: localBalance, fee: 0 };
  const fee = Math.ceil(feeRate * CLOSE_VSIZE);
  return { amount: Math.max(0, localBalance + commitFee - fee), fee };
};

const sats = (n: number) => `${Math.round(n).toLocaleString(getLocale())} sats`;

export type CloseFacts = {
  local_balance: number;
  commit_fee: number;
  we_opened: boolean;
  capacity: number;
};

/**
 * Advanced close: cooperative close to the wallet, then, once it has a
 * confirmation, a splice-in of exactly that output into another channel.
 * The server keeps the job (it survives restarts) and tells each step.
 */
export const CloseIntoChannel = ({
  channelId,
  channelPoint,
  facts,
  closeFeeRate,
  closeTarget,
  onDone,
}: {
  channelId: string;
  channelPoint?: string;
  facts: CloseFacts;
  closeFeeRate?: number;
  closeTarget?: number;
  onDone?: () => void;
}) => {
  const { data } = useSpliceStatus();
  const [target, setTarget] = useState('');
  const [rateText, setRateText] = useState('');
  const [confirming, setConfirming] = useState(false);

  const candidates = useMemo(
    () =>
      (data?.getSpliceStatus.channels || [])
        .filter(
          c =>
            c.can_splice &&
            c.channel_point !== channelPoint &&
            c.original_channel_point !== channelPoint
        )
        .sort((a, b) => b.capacity - a.capacity),
    [data, channelPoint]
  );
  const channel = candidates.find(c => c.original_channel_point === target);

  // The close fee rate the user typed; a target in blocks is shown as 2 sat/vB.
  const rate = closeFeeRate || (closeTarget ? 2 : 1);
  const back = estimateCloseReturn(
    facts.local_balance,
    facts.commit_fee,
    facts.we_opened,
    rate
  );

  const spliceRate = Number(rateText) || 0;
  const [estimate, { data: est, loading: estimating, error: estError }] =
    useEstimateSpliceLazyQuery({ fetchPolicy: 'network-only' });

  useEffect(() => {
    if (!channel || back.amount <= 0) return;
    estimate({
      variables: {
        input: {
          channel_point: channel.channel_point,
          direction: 'in',
          use_max: false,
          amount: back.amount,
          ...(spliceRate > 0
            ? { sat_per_vbyte: spliceRate, force_low_fee: false }
            : { target_conf: 6 }),
        },
      },
    });
  }, [channel, back.amount, spliceRate, estimate]);

  const e = est?.estimateSplice;
  // Coin control spends one coin: a 1-input splice is about this size.
  const spliceFee = e ? e.fee : null;
  const added = spliceFee != null ? back.amount - spliceFee : back.amount;

  const [run, { loading }] = useCloseAndSpliceMutation({
    onError: error => toast.error(getErrorContent(error)),
    onCompleted: () => {
      toast.success(t('channels.closeSplice.started'), { duration: 10_000 });
      onDone?.();
    },
    refetchQueries: ['GetChannels', 'GetPendingChannels', 'GetCloseSpliceJobs'],
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded border border-border p-2 text-xs">
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            {t('channels.closeSplice.returns')}
          </span>
          <span className="font-mono">≈ {sats(back.amount)}</span>
        </div>
        <span className="text-muted-foreground">
          {facts.we_opened
            ? t('channels.closeSplice.weOpened', {
                local: sats(facts.local_balance),
                fee: sats(back.fee),
              })
            : t('channels.closeSplice.theyOpened')}
        </span>
      </div>

      {back.amount <= 0 && (
        <p className="text-xs text-destructive">
          {t('channels.closeSplice.nothingBack')}
        </p>
      )}

      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        {t('channels.closeSplice.target')}
        <NativeSelect
          value={target}
          onChange={ev => setTarget(ev.target.value)}
          aria-label={t('channels.closeSplice.target')}
        >
          <NativeSelectOption value="">
            {t('channels.closeSplice.choose')}
          </NativeSelectOption>
          {candidates.map(c => (
            <NativeSelectOption
              key={c.original_channel_point}
              value={c.original_channel_point}
            >
              {`${c.peer_alias || c.partner_public_key.slice(0, 16)} · ${sats(
                c.capacity
              )} · ${t('channels.closeSplice.localRemote', {
                local: c.local_balance.toLocaleString(getLocale()),
                remote: c.remote_balance.toLocaleString(getLocale()),
              })}`}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>

      <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
        {t('channels.closeSplice.spliceRate')}
        <Input
          inputMode="numeric"
          placeholder={t('channels.closeSplice.spliceRateAuto')}
          value={rateText}
          onChange={ev => setRateText(ev.target.value.replace(/\D/g, ''))}
        />
      </label>

      {channel && (
        <div className="divide-y divide-border rounded border border-border text-xs">
          <Row label={t('channels.closeSplice.capacity')}>
            {sats(channel.capacity)} <ArrowRight className="inline size-3" />{' '}
            {sats(channel.capacity + added)}
          </Row>
          <Row label={t('channels.closeSplice.yourBalance')}>
            {sats(channel.local_balance)}{' '}
            <ArrowRight className="inline size-3" />{' '}
            {sats(channel.local_balance + added)}
          </Row>
          <Row label={t('channels.closeSplice.spliceFee')}>
            {estimating ? (
              <Loader2 className="inline size-3 animate-spin" />
            ) : e ? (
              `≈ ${sats(e.fee)} · ${e.sat_per_vbyte} sat/vB`
            ) : estError ? (
              t('channels.closeSplice.noEstimate')
            ) : (
              '—'
            )}
          </Row>
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info size={14} className="mt-0.5 shrink-0" />
        {t('channels.closeSplice.how')}
      </p>

      {confirming ? (
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            disabled={loading}
            onClick={() => setConfirming(false)}
          >
            {t('channels.close.cancel')}
          </Button>
          <Button
            className="flex-1"
            disabled={loading || !channel}
            onClick={() =>
              channel &&
              run({
                variables: {
                  input: {
                    channel_id: channelId,
                    target_channel_point: channel.original_channel_point,
                    ...(closeFeeRate
                      ? { close_tokens_per_vbyte: closeFeeRate }
                      : {}),
                    ...(closeTarget
                      ? { close_target_confirmations: closeTarget }
                      : {}),
                    ...(spliceRate > 0
                      ? { splice_sat_per_vbyte: spliceRate }
                      : { splice_target_conf: 6 }),
                  },
                },
              })
            }
          >
            {loading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              t('channels.closeSplice.confirm')
            )}
          </Button>
        </div>
      ) : (
        <Button
          disabled={
            !channel || back.amount <= 0 || (!closeFeeRate && !closeTarget)
          }
          onClick={() => setConfirming(true)}
        >
          {t('channels.closeSplice.button')}
        </Button>
      )}
    </div>
  );
};

const Row = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-center justify-between gap-2 px-2 py-1.5">
    <span className="text-muted-foreground">{label}</span>
    <span className="text-right font-mono">{children}</span>
  </div>
);
