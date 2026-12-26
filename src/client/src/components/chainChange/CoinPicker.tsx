import { FC, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Coins, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { shorten } from '@/components/generic/helpers';
import { useGetUtxosQuery } from '@/graphql/queries/__generated__/getUtxos.generated';
import { getLocale, t } from '@/i18n';
import { AddressTypeBadge } from './ChangeAddress';
import { coinKey, pickedCoins } from './chainSend.helpers';

export { pickedCoins };

const n = (v: number) => v.toLocaleString(getLocale());

/**
 * Coin control for an on-chain send: the wallet's coins (the server
 * already leaves out leased ones and those spent by unconfirmed
 * transactions), each with its amount, address, type and confirmations.
 */
export const CoinPicker: FC<{
  picked: Set<string>;
  onChange: (next: Set<string>) => void;
}> = ({ picked, onChange }) => {
  const [open, setOpen] = useState(false);
  const { data, loading } = useGetUtxosQuery({
    fetchPolicy: 'network-only',
    skip: !open && picked.size === 0,
  });
  const coins = useMemo(
    () =>
      [...(data?.getUtxos || [])].sort(
        (a, b) =>
          Number(b.confirmation_count > 0) - Number(a.confirmation_count > 0) ||
          b.tokens - a.tokens
      ),
    [data]
  );
  const ticked = pickedCoins(coins, picked);
  const total = ticked.reduce((s, c) => s + c.tokens, 0);

  const toggle = (key: string) => {
    const next = new Set(picked);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next);
  };

  return (
    <div
      className="flex w-full min-w-0 flex-col gap-1 overflow-hidden"
      data-testid="send-coin-picker"
    >
      <button
        type="button"
        className="flex items-center justify-between gap-2 border-none bg-transparent p-0 text-xs font-medium text-muted-foreground hover:text-foreground"
        onClick={() => setOpen(!open)}
      >
        <span className="inline-flex items-center gap-1">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <Coins size={14} />
          {t('change.coins.toggle')}
        </span>
        <span className="text-[11px]">
          {picked.size
            ? t('change.coins.selected', {
                count: ticked.length,
                total: n(total),
              })
            : t('change.coins.none')}
        </span>
      </button>
      {open && (
        <>
          <p className="text-[11px] text-muted-foreground">
            {t('change.coins.help')}
          </p>
          {loading ? (
            <div className="flex justify-center py-2">
              <Loader2 className="animate-spin" size={16} />
            </div>
          ) : !coins.length ? (
            <p className="text-xs text-muted-foreground">
              {t('change.coins.empty')}
            </p>
          ) : (
            <div className="flex max-h-56 w-full min-w-0 flex-col gap-1 overflow-y-auto overflow-x-hidden rounded border border-border p-1">
              {coins.map(c => {
                const key = coinKey(c);
                return (
                  <label
                    key={key}
                    className="flex min-w-0 cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-muted/50"
                    title={`${key}\n${c.address}`}
                    data-coin={key}
                  >
                    <Checkbox
                      className="shrink-0"
                      checked={picked.has(key)}
                      onCheckedChange={() => toggle(key)}
                    />
                    <span className="flex w-0 min-w-0 flex-1 flex-col overflow-hidden">
                      <span className="truncate font-mono">
                        {shorten(c.transaction_id, 8)}:{c.transaction_vout}
                      </span>
                      <span className="truncate font-mono text-[10px] text-muted-foreground">
                        {c.address}
                      </span>
                    </span>
                    <span className="shrink-0">
                      <AddressTypeBadge type={c.address_format} short />
                    </span>
                    <span className="w-14 shrink-0 text-right text-muted-foreground">
                      {c.confirmation_count > 0
                        ? t('change.coins.confs', {
                            count: c.confirmation_count,
                          })
                        : t('change.coins.unconfirmed')}
                    </span>
                    <span className="w-24 shrink-0 text-right font-mono">
                      {n(c.tokens)}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
          {picked.size > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="self-end"
              onClick={() => onChange(new Set())}
            >
              {t('change.coins.clear')}
            </Button>
          )}
        </>
      )}
    </div>
  );
};
