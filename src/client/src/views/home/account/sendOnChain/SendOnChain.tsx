import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import {
  ChainSendFeeHint,
  ChainSendReview,
  chainSendInput,
  useChainSend,
  useChainSendEstimate,
} from '@/components/chainChange/ChainSendReview';
import { CoinPicker, pickedCoins } from '@/components/chainChange/CoinPicker';
import {
  ChangeTypeToggle,
  useChangeTypeChoice,
} from '@/components/chainChange/ChangeAddress';
import { useGetUtxosQuery } from '@/graphql/queries/__generated__/getUtxos.generated';
import { useBitcoinFees } from '../../../../hooks/UseBitcoinFees';
import { Price } from '../../../../components/price/Price';
import { useConfigState } from '../../../../context/ConfigContext';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Loader2 } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useTranslation } from '@/i18n';

export const SendOnChainCard = ({ setOpen }: { setOpen: () => void }) => {
  const { t } = useTranslation();
  const { fast, halfHour, hour, minimum, dontShow } = useBitcoinFees();
  const { fetchFees } = useConfigState();

  const [address, setAddress] = useState('');
  const [tokens, setTokens] = useState(0);
  const [type, setType] = useState(dontShow || !fetchFees ? 'fee' : 'none');
  const [amount, setAmount] = useState(0);
  const [sendAll, setSendAll] = useState(false);
  // Coin control: the ticked coins, and this send's change type.
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [changeType, setChangeType] = useChangeTypeChoice();
  const { data: coinData } = useGetUtxosQuery({
    fetchPolicy: 'cache-first',
    skip: picked.size === 0,
  });
  const coins = pickedCoins(coinData?.getUtxos || [], picked);
  const [customFee, setCustomFee] = useState(false);

  const canSend = address !== '' && (sendAll || tokens > 0) && amount > 0;

  const chainSend = useChainSend(() => setOpen());
  const loading = chainSend.preparing;

  useEffect(() => {
    if (type === 'none' && amount === 0) {
      setAmount(fast);
    }
  }, [type, amount, fast]);

  // What the send would really pay (the builder's own estimate), not a
  // guess at a typical size.
  const feeHint = useChainSendEstimate(
    { address, sendAll, tokens, type, amount, coins, changeType },
    canSend
  );
  const feeEstimate = () => {
    if (type === 'target')
      return (
        <>
          (~{t('wallet.sendOnChain.blocksCount', { count: amount })}){' '}
          <ChainSendFeeHint hint={feeHint} />
        </>
      );
    return <ChainSendFeeHint hint={feeHint} />;
  };

  // Deduplicate fee speeds
  const feeSpeeds = [
    { label: t('wallet.fees.fastest'), value: fast },
    ...(halfHour !== fast
      ? [{ label: t('wallet.fees.halfHour'), value: halfHour }]
      : []),
    ...(hour !== halfHour
      ? [{ label: t('wallet.fees.hour'), value: hour }]
      : []),
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Address */}
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-muted-foreground">
          {t('wallet.sendOnChain.address')}
        </label>
        <Input
          value={address}
          placeholder="bc1..."
          onChange={e => setAddress(e.target.value)}
        />
      </div>

      <Separator />

      <CoinPicker picked={picked} onChange={setPicked} />
      <ChangeTypeToggle value={changeType} onChange={setChangeType} />

      <Separator />

      {/* Send All toggle */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">
          {t('wallet.sendOnChain.sendAll')}
        </span>
        <Switch checked={sendAll} onCheckedChange={setSendAll} />
      </div>

      {/* Amount */}
      {!sendAll && (
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground">
            {t('wallet.sendOnChain.amount')}{' '}
            <span className="text-foreground">
              <Price amount={tokens} />
            </span>
          </label>
          <Input
            placeholder="sats"
            type="number"
            value={tokens && tokens > 0 ? tokens : ''}
            onChange={e => setTokens(Number(e.target.value))}
          />
        </div>
      )}

      <Separator />

      {/* Fee type */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">
          {t('wallet.sendOnChain.feeType')}
        </span>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={type}
          onValueChange={v => {
            if (!v) return;
            setType(v);
            setCustomFee(false);
            if (v === 'none') setAmount(fast);
            else setAmount(0);
          }}
        >
          {fetchFees && !dontShow && (
            <ToggleGroupItem value="none">
              {t('wallet.fees.auto')}
            </ToggleGroupItem>
          )}
          <ToggleGroupItem value="fee">
            {t('wallet.sendOnChain.fee')}
          </ToggleGroupItem>
          <ToggleGroupItem value="target">
            {t('wallet.sendOnChain.target')}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {/* Fee amount */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            {t('wallet.sendOnChain.feeAmount')}{' '}
            <span className="text-foreground/60">{feeEstimate()}</span>
            {!dontShow && (
              <Badge variant="secondary" className="ml-1.5 text-[10px]">
                {t('wallet.fees.minimum', { minimum })}
              </Badge>
            )}
          </span>
        </div>

        {type === 'none' ? (
          <>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              className="w-full"
              value={customFee ? 'custom' : String(amount)}
              onValueChange={v => {
                if (!v) return;
                if (v === 'custom') {
                  setCustomFee(true);
                  setAmount(0);
                } else {
                  setCustomFee(false);
                  setAmount(Number(v));
                }
              }}
            >
              {feeSpeeds.map(s => (
                <ToggleGroupItem
                  key={s.value}
                  value={String(s.value)}
                  className="flex-1"
                >
                  {s.label} ({s.value})
                </ToggleGroupItem>
              ))}
              <ToggleGroupItem value="custom" className="flex-1">
                {t('wallet.fees.custom')}
              </ToggleGroupItem>
            </ToggleGroup>
            {customFee && (
              <Input
                value={amount && amount > 0 ? amount : ''}
                placeholder="sats/vB"
                type="number"
                onChange={e => setAmount(Number(e.target.value))}
              />
            )}
          </>
        ) : (
          <Input
            value={amount && amount > 0 ? amount : ''}
            placeholder={
              type === 'target' ? t('wallet.sendOnChain.blocks') : 'sats/vB'
            }
            type="number"
            onChange={e => setAmount(Number(e.target.value))}
          />
        )}
      </div>

      {/* Send / Confirm */}
      {chainSend.proposal ? (
        <ChainSendReview
          proposal={chainSend.proposal}
          sending={chainSend.sending}
          onBack={chainSend.back}
          onSend={chainSend.send}
        />
      ) : (
        <Button
          variant="outline"
          disabled={!canSend || loading}
          className="w-full"
          onClick={() =>
            chainSend.review(
              chainSendInput({
                address,
                sendAll,
                tokens,
                type,
                amount,
                coins,
                changeType,
              })
            )
          }
        >
          {loading ? (
            <Loader2 className="animate-spin" size={16} />
          ) : (
            t('change.send.review')
          )}
        </Button>
      )}
    </div>
  );
};
