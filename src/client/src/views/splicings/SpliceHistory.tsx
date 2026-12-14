import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowDown,
  ArrowUp,
  HelpCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getNodeLink, getTransactionLink } from '@/components/generic/helpers';
import {
  GetSpliceHistoryQuery,
  useGetSpliceHistoryQuery,
} from '@/graphql/queries/__generated__/getSpliceHistory.generated';
import { getErrorContent } from '@/utils/error';
import { getLocale, useTranslation } from '@/i18n';
import { CloseSpliceJobs } from './CloseSpliceJobs';

type Channel = GetSpliceHistoryQuery['getSpliceHistory'][number];

const n = (v?: number | null) =>
  v == null ? '?' : v.toLocaleString(getLocale());

const signed = (v?: number | null) =>
  v == null ? '?' : `${v > 0 ? '+' : ''}${v.toLocaleString(getLocale())}`;

const initiatorKey = (i?: string | null) =>
  i === 'local' || i === 'remote' || i === 'both' ? i : 'unknown';

/** One card per channel: every splice, in order, with its transaction. */
const ChannelSplices = ({ channel }: { channel: Channel }) => {
  const { t } = useTranslation();
  const totalFee = channel.splices.reduce((s, x) => s + (x.fee || 0), 0);
  const start =
    channel.original_capacity ?? channel.splices[0]?.capacity_before;

  return (
    <Card>
      <CardContent className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            {getNodeLink(channel.partner_public_key, channel.peer_alias)}
            <Badge variant={channel.is_open ? 'secondary' : 'outline'}>
              {channel.is_open ? t('splicings.open') : t('splicings.closed')}
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {channel.channel_id}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">
            {t('splicings.summary', {
              count: channel.splices.length,
              from: n(start),
              to: n(
                channel.is_open
                  ? channel.capacity
                  : channel.splices[channel.splices.length - 1]?.capacity_after
              ),
              fees: n(totalFee),
            })}
          </span>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>{t('splicings.columns.date')}</TableHead>
                <TableHead>{t('splicings.columns.type')}</TableHead>
                <TableHead className="text-right">
                  {t('splicings.columns.amount')}
                </TableHead>
                <TableHead className="text-right">
                  {t('splicings.columns.capacity')}
                </TableHead>
                <TableHead className="text-right">
                  {t('splicings.columns.fee')}
                </TableHead>
                <TableHead>{t('splicings.columns.by')}</TableHead>
                <TableHead>{t('splicings.columns.tx')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channel.splices.map((s, i) => (
                <TableRow key={s.txid}>
                  <TableCell className="text-xs">{i + 1}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {s.time
                      ? new Date(s.time).toLocaleString(getLocale())
                      : t('splicings.unconfirmed')}
                    {s.block_height ? (
                      <span className="ml-1 text-muted-foreground">
                        #{s.block_height}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {s.direction === 'in' ? (
                      <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400">
                        <ArrowUp size={12} />
                        {t('splicings.in')}
                      </span>
                    ) : s.direction === 'out' ? (
                      <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                        <ArrowDown size={12} />
                        {t('splicings.out')}
                      </span>
                    ) : (
                      t('splicings.unknown')
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono text-xs">
                    {signed(s.amount)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono text-xs">
                    {n(s.capacity_before)} → {n(s.capacity_after)}
                    {s.approximate && (
                      <span title={t('splicings.approximate')}>
                        <HelpCircle
                          size={12}
                          className="ml-1 inline text-muted-foreground"
                        />
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono text-xs">
                    {n(s.fee)}
                    {s.fee != null && s.vsize ? (
                      <span className="ml-1 text-muted-foreground">
                        ({Math.round((s.fee / s.vsize) * 100) / 100} sat/vB)
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {t(`splicings.by.${initiatorKey(s.initiator)}` as any)}
                    {s.initiator_inferred && (
                      <span
                        className="ml-1 text-[10px] text-muted-foreground"
                        title={t('splicings.inferredHelp')}
                      >
                        ({t('splicings.inferred')})
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {getTransactionLink(s.txid)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!channel.is_open && channel.closing_txid && (
          <span className="text-xs text-muted-foreground">
            {t('splicings.closedBy')} {getTransactionLink(channel.closing_txid)}
          </span>
        )}
      </CardContent>
    </Card>
  );
};

export const SpliceHistory = () => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState('');
  const [showClosed, setShowClosed] = useState(true);
  const { data, loading, refetch, networkStatus } = useGetSpliceHistoryQuery({
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
    onError: error => toast.error(getErrorContent(error)),
  });

  const channels = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (data?.getSpliceHistory || [])
      .filter(c => showClosed || c.is_open)
      .filter(
        c =>
          !q ||
          (c.peer_alias || '').toLowerCase().includes(q) ||
          c.partner_public_key.startsWith(q) ||
          c.channel_id.includes(q) ||
          c.splices.some(s => s.txid.startsWith(q))
      );
  }, [data, filter, showClosed]);

  const totals = useMemo(() => {
    const all = (data?.getSpliceHistory || []).flatMap(c => c.splices);
    return {
      count: all.length,
      fees: all.reduce((s, x) => s + (x.fee || 0), 0),
      in: all.filter(s => s.direction === 'in').length,
      out: all.filter(s => s.direction === 'out').length,
    };
  }, [data]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold">{t('splicings.title')}</h2>
          <span className="text-xs text-muted-foreground">
            {t('splicings.totals', {
              count: totals.count,
              in: totals.in,
              out: totals.out,
              fees: n(totals.fees),
            })}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Input
            className="h-8 w-48"
            placeholder={t('splicings.filter')}
            value={filter}
            onChange={e => setFilter(e.target.value)}
          />
          <Button
            variant={showClosed ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowClosed(!showClosed)}
          >
            {t('splicings.showClosed')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={networkStatus === 4}
          >
            <RefreshCw
              size={14}
              className={networkStatus === 4 ? 'animate-spin' : ''}
            />
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{t('splicings.intro')}</p>

      <CloseSpliceJobs />

      {loading && !data ? (
        <div className="flex justify-center py-8">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : channels.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted-foreground">
          {t('splicings.empty')}
        </div>
      ) : (
        channels.map(c => (
          <ChannelSplices key={c.original_channel_point} channel={c} />
        ))
      )}
    </div>
  );
};
