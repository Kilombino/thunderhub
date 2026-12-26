import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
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
import { getNodeLink } from '@/components/generic/helpers';
import { useGetPendingHtlcsQuery } from '@/graphql/queries/__generated__/getPendingHtlcs.generated';
import { getErrorContent } from '@/utils/error';
import { blockToTime } from '@/utils/helpers';
import { getLocale, TranslationKey, useTranslation } from '@/i18n';
import { htlcSummary, isSoon, matchesHtlc } from './htlcs.helpers';

const POLL_MS = 30 * 1000;
const n = (v: number) => v.toLocaleString(getLocale());
const KINDS = ['forward', 'payment', 'receive', 'unknown'];

/** Every HTLC in flight on every channel, soonest to expire first. */
export const PendingHtlcs = () => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState('');
  const { data, loading, refetch, networkStatus } = useGetPendingHtlcsQuery({
    pollInterval: POLL_MS,
    notifyOnNetworkStatusChange: true,
    onError: error => toast.error(getErrorContent(error)),
  });

  const rows = useMemo(
    () =>
      (data?.getPendingHtlcs || []).map(h => ({
        ...h,
        alias: h.partner_node_info.node?.alias,
        counterpart_alias: h.counterpart_node_info?.node?.alias,
      })),
    [data]
  );
  const shown = rows.filter(r => matchesHtlc(r, filter));
  const totals = htlcSummary(rows);

  return (
    <div className="flex flex-col gap-4" data-testid="pending-htlcs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold">{t('htlcs.title')}</h2>
          <span className="text-xs text-muted-foreground">
            {t('htlcs.totals', {
              count: totals.count,
              tokens: n(totals.tokens),
              incoming: totals.incoming,
              outgoing: totals.outgoing,
            })}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Input
            className="h-8 w-48"
            placeholder={t('htlcs.filter')}
            value={filter}
            onChange={e => setFilter(e.target.value)}
          />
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
            {t('htlcs.refresh')}
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{t('htlcs.intro')}</p>
      <Card>
        <CardContent>
          {loading && !data ? (
            <div className="flex justify-center py-6">
              <Loader2 className="animate-spin" size={18} />
            </div>
          ) : !shown.length ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {t('htlcs.empty')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('htlcs.columns.peer')}</TableHead>
                    <TableHead>{t('htlcs.columns.channel')}</TableHead>
                    <TableHead>{t('htlcs.columns.direction')}</TableHead>
                    <TableHead className="text-right">
                      {t('htlcs.columns.amount')}
                    </TableHead>
                    <TableHead>{t('htlcs.columns.expiry')}</TableHead>
                    <TableHead className="text-right">
                      {t('htlcs.columns.blocksLeft')}
                    </TableHead>
                    <TableHead>{t('htlcs.columns.kind')}</TableHead>
                    <TableHead>{t('htlcs.columns.other')}</TableHead>
                    <TableHead>{t('htlcs.columns.hash')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map(h => {
                    const soon = isSoon(h.blocks_left);
                    const kind = KINDS.includes(h.kind) ? h.kind : 'unknown';
                    return (
                      <TableRow
                        key={`${h.channel_id}:${h.hash}:${h.is_outgoing}`}
                      >
                        <TableCell className="whitespace-nowrap text-xs">
                          {getNodeLink(h.partner_public_key, h.alias)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs">
                          {h.channel_id}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          {h.is_outgoing ? (
                            <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                              <ArrowUpRight size={12} />
                              {t('htlcs.direction.out')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400">
                              <ArrowDownLeft size={12} />
                              {t('htlcs.direction.in')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right font-mono text-xs">
                          {n(h.tokens)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs">
                          #{n(h.timeout)}
                        </TableCell>
                        <TableCell
                          className={`whitespace-nowrap text-right text-xs ${
                            soon ? 'text-orange-600 dark:text-orange-400' : ''
                          }`}
                          title={soon ? t('htlcs.soon') : undefined}
                        >
                          <span className="inline-flex items-center gap-1">
                            {soon && <AlertTriangle size={12} />}
                            {h.blocks_left >= 0
                              ? t('htlcs.blocks', {
                                  count: h.blocks_left,
                                  time: blockToTime(h.blocks_left),
                                })
                              : t('htlcs.expired', {
                                  count: -h.blocks_left,
                                })}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          <Badge variant="outline">
                            {t(`htlcs.kind.${kind}` as TranslationKey)}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          {h.counterpart_channel ? (
                            <span className="inline-flex items-center gap-1">
                              {h.counterpart_public_key &&
                                getNodeLink(
                                  h.counterpart_public_key,
                                  h.counterpart_alias
                                )}
                              <span className="font-mono text-muted-foreground">
                                {h.counterpart_channel}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell
                          className="font-mono text-[11px] text-muted-foreground"
                          title={h.hash}
                        >
                          {h.hash.slice(0, 16)}…
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
