import { FC, ReactNode, useState } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useGetWalletSettingsQuery } from '@/graphql/queries/__generated__/getWalletSettings.generated';
import { Badge } from '@/components/ui/badge';
import { t, TranslationKey } from '@/i18n';
import { getLocale } from '@/i18n';

const TYPES = ['p2wpkh', 'p2tr', 'p2wsh', 'p2pkh', 'p2sh'];

/** P2WPKH (bc1q), P2TR (bc1p)... */
export const addressTypeLabel = (type?: string | null) =>
  t(
    `change.type.${TYPES.includes(type || '') ? type : 'unknown'}` as TranslationKey
  );

export const AddressTypeBadge: FC<{
  type?: string | null;
  /** bc1q / bc1p only */
  short?: boolean;
}> = ({ type, short }) => (
  <Badge
    variant="outline"
    data-address-type={type || 'unknown'}
    className={
      type === 'p2wpkh'
        ? 'border-green-500/40 text-green-700 dark:text-green-400'
        : type === 'p2tr'
          ? 'border-violet-500/40 text-violet-700 dark:text-violet-400'
          : ''
    }
  >
    {short && type === 'p2wpkh'
      ? 'bc1q'
      : short && type === 'p2tr'
        ? 'bc1p'
        : addressTypeLabel(type)}
  </Badge>
);

const sats = (n: number) => `${n.toLocaleString(getLocale())} sats`;

/** One labelled row of a review: label left, value right. */
export const ReviewRow: FC<{ label: ReactNode; children: ReactNode }> = ({
  label,
  children,
}) => (
  <div className="flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
    <span className="shrink-0 text-muted-foreground">{label}</span>
    <span className="min-w-0 text-left sm:text-right">{children}</span>
  </div>
);

/** A full address with its type, never shortened: it is what gets signed. */
export const FullAddress: FC<{
  address: string;
  type?: string | null;
  tokens?: number;
  note?: ReactNode;
}> = ({ address, type, tokens, note }) => (
  <span className="flex flex-col items-start gap-1 sm:items-end">
    <span
      className="break-all font-mono text-[11px] font-medium"
      data-testid="full-address"
    >
      {address}
    </span>
    <span className="flex flex-wrap items-center gap-1.5">
      <AddressTypeBadge type={type} />
      {tokens != null && (
        <span className="font-mono text-[11px]">{sats(tokens)}</span>
      )}
      {note && (
        <span className="text-[11px] text-muted-foreground">{note}</span>
      )}
    </span>
  </span>
);

/** The change row of a review: where it goes, or that there is none. */
export const ChangeRow: FC<{
  address?: string | null;
  type?: string | null;
  tokens?: number | null;
}> = ({ address, type, tokens }) => (
  <ReviewRow label={t('change.label')}>
    {address && tokens ? (
      <FullAddress
        address={address}
        type={type}
        tokens={tokens}
        note={t('change.newAddress')}
      />
    ) : (
      <span className="text-muted-foreground">{t('change.none')}</span>
    )}
  </ReviewRow>
);

/**
 * The change type for one operation: bc1q or bc1p, starting from the
 * Settings value. Returns [value, setValue]; value is null until the
 * settings are read.
 */
export const useChangeTypeChoice = () => {
  const { data } = useGetWalletSettingsQuery();
  const [chosen, setChosen] = useState<string | null>(null);
  const value = chosen || data?.getWalletSettings.change_type || null;
  return [value, setChosen] as const;
};

export const ChangeTypeToggle: FC<{
  value: string | null;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => (
  <div
    className="flex items-center justify-between gap-2"
    data-testid="change-type-toggle"
  >
    <span className="text-xs font-medium text-muted-foreground">
      {t('change.typeChoice')}
    </span>
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={value || ''}
      onValueChange={v => v && onChange(v)}
    >
      <ToggleGroupItem value="p2wpkh">bc1q</ToggleGroupItem>
      <ToggleGroupItem value="p2tr">bc1p</ToggleGroupItem>
    </ToggleGroup>
  </div>
);
