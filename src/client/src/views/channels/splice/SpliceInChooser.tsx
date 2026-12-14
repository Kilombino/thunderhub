import { FC, useState } from 'react';
import { ArrowUp, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { t } from '@/i18n';
import { formatSats } from './SpliceInfo';
import { SpliceChannelDialog, useSpliceStatus } from './SpliceView';

/**
 * Put coins back into a channel: pick which open channel takes a splice-in,
 * starting with the amount a closed channel returned to the wallet.
 */
export const SpliceInChooser: FC<{
  amount: number | null;
  from?: string;
  onClose: () => void;
}> = ({ amount, from, onClose }) => {
  const { data, loading } = useSpliceStatus();
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const channels = (data?.getSpliceStatus.channels || [])
    .filter(c => c.can_splice)
    .filter(c => {
      const q = filter.trim().toLowerCase();
      if (!q) return true;
      return (
        (c.peer_alias || '').toLowerCase().includes(q) ||
        c.partner_public_key.startsWith(q)
      );
    })
    .sort((a, b) => b.capacity - a.capacity);

  const channel =
    (data?.getSpliceStatus.channels || []).find(
      c => c.original_channel_point === selected
    ) || null;

  if (amount == null) return null;

  if (channel) {
    return (
      <SpliceChannelDialog
        channel={channel}
        initialAmount={amount}
        onClose={() => {
          setSelected(null);
          onClose();
        }}
      />
    );
  }

  return (
    <Dialog open={true} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('splice.chooser.title')}</DialogTitle>
          <DialogDescription>
            {from
              ? t('splice.chooser.fromClosed', {
                  amount: formatSats(amount),
                  peer: from,
                })
              : t('splice.chooser.intro')}
          </DialogDescription>
        </DialogHeader>
        <Input
          placeholder={t('splice.chooser.filter')}
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
        {loading && !data ? (
          <div className="flex justify-center py-4">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : channels.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('splice.chooser.none')}
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-border rounded border border-border">
            {channels.map(c => (
              <button
                key={c.original_channel_point}
                className="flex items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-accent/50"
                onClick={() => setSelected(c.original_channel_point)}
              >
                <span className="truncate">
                  {c.peer_alias || c.partner_public_key.slice(0, 16)}
                  {c.is_private && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      ({t('splice.chooser.private')})
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1 whitespace-nowrap text-xs text-muted-foreground">
                  {formatSats(c.capacity)}
                  <ArrowUp className="size-3" />
                  {formatSats(c.capacity + amount)}
                </span>
              </button>
            ))}
          </div>
        )}
        <Button variant="outline" onClick={onClose}>
          {t('splice.form.close')}
        </Button>
      </DialogContent>
    </Dialog>
  );
};
