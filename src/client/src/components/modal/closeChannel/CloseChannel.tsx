import { useState } from 'react';
import { AlertTriangle, ChevronRight, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCloseChannelMutation } from '@/graphql/mutations/__generated__/closeChannel.generated';
import { useBitcoinFees } from '@/hooks/UseBitcoinFees';
import { useConfigState } from '@/context/ConfigContext';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { getErrorContent } from '../../../utils/error';
import { t } from '@/i18n';
import { Switch } from '@/components/ui/switch';
import { CloseFacts, CloseIntoChannel } from './CloseIntoChannel';

type CloseChannelProps = {
  channelId: string;
  channelName: string;
  channelPoint?: string;
  facts?: CloseFacts;
  callback?: () => void;
};

export const CloseChannel = ({
  channelId,
  channelName,
  channelPoint,
  facts,
  callback,
}: CloseChannelProps) => {
  const [intoChannel, setIntoChannel] = useState(false);
  const { fetchFees } = useConfigState();
  const { fast, halfHour, hour, minimum, dontShow } = useBitcoinFees();

  const [isForce, setIsForce] = useState(false);
  const [feeType, setFeeType] = useState<'auto' | 'fee' | 'target'>('fee');
  const [amount, setAmount] = useState<number | undefined>();
  const [isConfirmed, setIsConfirmed] = useState(false);

  const [closeChannel, { loading }] = useCloseChannelMutation({
    onCompleted: () => {
      toast.success(
        isForce ? t('channels.close.forceStarted') : t('channels.close.started')
      );
      setIsConfirmed(false);
      callback?.();
    },
    onError: error => toast.error(getErrorContent(error)),
    refetchQueries: [
      'GetChannels',
      'GetPendingChannels',
      'GetClosedChannels',
      'GetChannelAmountInfo',
    ],
  });

  const handleClose = () => {
    let details:
      | { target: number }
      | { tokens: number }
      | Record<string, unknown> =
      feeType === 'target' ? { target: amount } : { tokens: amount };

    if (isForce) {
      details = {};
    }

    closeChannel({
      variables: {
        id: channelId,
        forceClose: isForce,
        ...details,
      },
    });
  };

  const feeSpeedValue =
    amount === fast
      ? 'fast'
      : amount === halfHour
        ? 'half'
        : amount === hour
          ? 'hour'
          : '';

  const dedupedFees = (() => {
    const seen = new Set<number>();
    const options: { value: string; label: string }[] = [];
    const entries = [
      { value: 'fast', rate: fast, label: t('channels.close.fastest') },
      { value: 'half', rate: halfHour, label: t('channels.close.halfHour') },
      { value: 'hour', rate: hour, label: t('channels.close.hour') },
    ];
    for (const e of entries) {
      if (!seen.has(e.rate)) {
        seen.add(e.rate);
        options.push({ value: e.value, label: `${e.label} (${e.rate})` });
      }
    }
    return options;
  })();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold">
          {t('channels.close.title', { peer: channelName })}
        </span>
        <span className="text-xs text-muted-foreground">
          {isForce
            ? t('channels.close.forceHelp')
            : t('channels.close.coopHelp')}
        </span>
      </div>

      {/* Cooperative by default; force close is the second, warned choice. */}
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        className="w-full"
        value={isForce ? 'force' : 'coop'}
        onValueChange={value => {
          if (!value) return;
          const force = value === 'force';
          if (force) setAmount(undefined);
          setIsForce(force);
          setIsConfirmed(false);
        }}
      >
        <ToggleGroupItem value="coop" className="flex-1">
          {t('channels.close.coop')}
        </ToggleGroupItem>
        <ToggleGroupItem value="force" className="flex-1">
          {t('channels.close.force')}
        </ToggleGroupItem>
      </ToggleGroup>

      {isForce && (
        <div className="flex items-start gap-2 rounded border border-destructive/40 p-2 text-xs text-destructive">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          {t('channels.close.forceWarning')}
        </div>
      )}

      {!isForce && (
        <>
          <Separator />

          {/* Fee type */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t('channels.close.fee')}{' '}
                {fetchFees && !dontShow && (
                  <Badge variant="secondary" className="ml-1.5">
                    min {minimum} sat/vB
                  </Badge>
                )}
              </span>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={feeType}
                onValueChange={value => {
                  if (!value) return;
                  setAmount(undefined);
                  setFeeType(value as 'auto' | 'fee' | 'target');
                }}
              >
                {fetchFees && !dontShow && (
                  <ToggleGroupItem value="auto">Auto</ToggleGroupItem>
                )}
                <ToggleGroupItem value="fee">
                  {t('channels.close.feeRate')}
                </ToggleGroupItem>
                <ToggleGroupItem value="target">
                  {t('channels.close.target')}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            {feeType === 'auto' ? (
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                className="w-full"
                value={feeSpeedValue}
                onValueChange={value => {
                  if (!value) return;
                  if (value === 'fast') setAmount(fast);
                  else if (value === 'half') setAmount(halfHour);
                  else if (value === 'hour') setAmount(hour);
                }}
              >
                {dedupedFees.map(f => (
                  <ToggleGroupItem
                    key={f.value}
                    value={f.value}
                    className="flex-1"
                  >
                    {f.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            ) : (
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-muted-foreground">
                  {feeType === 'target'
                    ? t('channels.close.targetBlocks')
                    : t('channels.close.feeSatsVbyte')}
                </label>
                <Input
                  placeholder={
                    feeType === 'target' ? t('channels.close.blocks') : 'sat/vB'
                  }
                  type="number"
                  value={amount != null && amount > 0 ? amount : ''}
                  onChange={e => setAmount(Number(e.target.value))}
                />
              </div>
            )}
          </div>
        </>
      )}

      {!isForce && facts && (
        <>
          <Separator />
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium">
                {t('channels.closeSplice.option')}
              </span>
              <span className="text-xs text-muted-foreground">
                {t('channels.closeSplice.optionHelp')}
              </span>
            </div>
            <Switch
              checked={intoChannel}
              onCheckedChange={v => {
                setIntoChannel(v);
                setIsConfirmed(false);
              }}
              aria-label={t('channels.closeSplice.option')}
            />
          </div>
        </>
      )}

      {!isForce && facts && intoChannel ? (
        <CloseIntoChannel
          channelId={channelId}
          channelPoint={channelPoint}
          facts={facts}
          closeFeeRate={feeType !== 'target' ? amount : undefined}
          closeTarget={feeType === 'target' ? amount : undefined}
          onDone={callback}
        />
      ) : isConfirmed ? (
        <div className="mt-1 flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            disabled={loading}
            onClick={() => setIsConfirmed(false)}
          >
            {t('channels.close.cancel')}
          </Button>
          <Button
            variant="destructive"
            className="flex-1"
            disabled={loading}
            onClick={handleClose}
          >
            {loading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              t('channels.close.confirm')
            )}
          </Button>
        </div>
      ) : (
        <Button
          variant="destructive"
          disabled={!amount && !isForce}
          className="mt-1 w-full"
          onClick={() => setIsConfirmed(true)}
        >
          {isForce
            ? t('channels.close.forceButton')
            : t('channels.close.button')}{' '}
          <ChevronRight size={18} />
        </Button>
      )}
    </div>
  );
};
