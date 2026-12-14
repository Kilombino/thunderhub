import toast from 'react-hot-toast';
import { CalendarClock, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getTransactionLink } from '@/components/generic/helpers';
import { useGetCloseSpliceJobsQuery } from '@/graphql/queries/__generated__/getCloseSpliceJobs.generated';
import { useCancelCloseSpliceMutation } from '@/graphql/mutations/__generated__/closeSplice.generated';
import { getErrorContent } from '@/utils/error';
import { getLocale, useTranslation } from '@/i18n';

const CANCELLABLE = ['closing', 'ready', 'waiting_target'];
const FINISHED = ['done', 'failed', 'cancelled'];

/** "Close and put it into another channel" jobs, scheduled or recent. */
export const CloseSpliceJobs = () => {
  const { t } = useTranslation();
  const { data } = useGetCloseSpliceJobsQuery({
    pollInterval: 60 * 1000,
    fetchPolicy: 'cache-and-network',
  });
  const [cancel, { loading }] = useCancelCloseSpliceMutation({
    onError: e => toast.error(getErrorContent(e)),
    onCompleted: () => toast.success(t('splicings.jobs.cancelled')),
    refetchQueries: ['GetCloseSpliceJobs'],
  });

  const week = Date.now() - 7 * 24 * 3600 * 1000;
  const jobs = (data?.getCloseSpliceJobs || []).filter(
    j => !FINISHED.includes(j.status) || new Date(j.updated_at).getTime() > week
  );
  if (!jobs.length) return null;

  return (
    <Card className="border-primary/40">
      <CardContent className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <CalendarClock size={16} />
          {t('splicings.jobs.title')}
        </span>
        {jobs.map(j => (
          <div
            key={j.id}
            className="flex flex-col gap-1 rounded border border-border p-2 text-xs sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-medium">
                {t('splicings.jobs.line', {
                  from: j.close_peer_label || j.close_peer_key.slice(0, 16),
                  to: j.target_peer_label || j.target_peer_key.slice(0, 16),
                })}
                {j.close_amount ? (
                  <span className="ml-1 font-mono">
                    ({j.close_amount.toLocaleString(getLocale())} sats)
                  </span>
                ) : null}
              </span>
              <span className="flex flex-wrap items-center gap-2 text-muted-foreground">
                <Badge
                  variant={
                    j.status === 'failed'
                      ? 'destructive'
                      : j.status === 'done'
                        ? 'secondary'
                        : 'outline'
                  }
                >
                  {t(`splicings.jobs.status.${j.status}` as any)}
                </Badge>
                {j.detail ? <span>{j.detail}</span> : null}
                {j.closing_txid ? (
                  <span>
                    {t('splicings.jobs.close')}{' '}
                    {getTransactionLink(j.closing_txid)}
                  </span>
                ) : null}
                {j.splice_txid ? (
                  <span>
                    {t('splicings.jobs.splice')}{' '}
                    {getTransactionLink(j.splice_txid)}
                  </span>
                ) : null}
              </span>
            </div>
            {CANCELLABLE.includes(j.status) && (
              <Button
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={() => {
                  if (window.confirm(t('splicings.jobs.cancelConfirm'))) {
                    cancel({ variables: { id: j.id } });
                  }
                }}
              >
                <X size={14} />
                {t('splicings.jobs.cancel')}
              </Button>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
};
