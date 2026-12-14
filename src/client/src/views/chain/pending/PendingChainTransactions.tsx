import { useState } from 'react';
import { Clock, Rocket } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getDateDif, getTransactionLink } from '@/components/generic/helpers';
import {
  GetPendingChainTransactionsQuery,
  useGetPendingChainTransactionsQuery,
} from '@/graphql/queries/__generated__/getPendingChainTransactions.generated';
import { getLocale, useTranslation } from '@/i18n';
import { FeeBumpDialog } from './FeeBumpDialog';
import { SpliceCell, splicePeer } from '../spliceText';
import { LinkBadge, linkedRowsClass, usePendingNumbers } from '../ChainLinks';

type PendingTx =
  GetPendingChainTransactionsQuery['getPendingChainTransactions'][number];

const POLL_MS = 60 * 1000;

/** Unconfirmed wallet transactions, with what each pays and a way to speed it up. */
export const PendingChainTransactions = () => {
  const { t } = useTranslation();
  const [bumping, setBumping] = useState<PendingTx | null>(null);
  const { data, error } = useGetPendingChainTransactionsQuery({
    pollInterval: POLL_MS,
    fetchPolicy: 'cache-and-network',
  });

  const list = data?.getPendingChainTransactions || [];
  const { utxoRows } = usePendingNumbers();
  if (error || !list.length) return null;

  return (
    <div className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <Clock size={16} />
        {t('chain.pending.title')}
        <Badge variant="secondary">{list.length}</Badge>
      </h3>
      <Card>
        <CardContent className={`overflow-x-auto ${linkedRowsClass}`}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead />
                <TableHead>{t('chain.pending.kind')}</TableHead>
                <TableHead>{t('chain.transactions.columns.date')}</TableHead>
                <TableHead className="text-right">
                  {t('chain.transactions.columns.sats')}
                </TableHead>
                <TableHead className="text-right">
                  {t('chain.transactions.columns.fee')}
                </TableHead>
                <TableHead className="text-right">sat/vB</TableHead>
                <TableHead>
                  {t('chain.transactions.columns.transaction')}
                </TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((tx, i) => (
                <TableRow key={tx.id}>
                  <TableCell className="w-8">
                    <LinkBadge
                      txid={tx.id}
                      n={i + 1}
                      tip={
                        utxoRows.get(tx.id)?.length
                          ? t('chain.links.createsUtxos', {
                              rows: (utxoRows.get(tx.id) || [])
                                .map(r => `#${r}`)
                                .join(', '),
                            })
                          : t('chain.links.noUtxos')
                      }
                    />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {tx.kind === 'cpfp'
                      ? t('chain.pending.cpfpOf', {
                          parent: `${(tx.label || '').slice(5, 11)}…`,
                        })
                      : t(`chain.pending.kinds.${tx.kind}` as any)}
                    {tx.splice ? (
                      <span className="text-muted-foreground">
                        {' '}
                        · {splicePeer(tx.splice)}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {t('chain.transactions.ago', {
                      time: getDateDif(tx.created_at) || '',
                    })}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono text-xs">
                    {tx.splice ? (
                      <div className="flex justify-end text-right">
                        <SpliceCell splice={tx.splice} />
                      </div>
                    ) : (
                      tx.tokens.toLocaleString(getLocale())
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono text-xs">
                    {tx.fee != null ? tx.fee.toLocaleString(getLocale()) : '?'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-mono text-xs">
                    {tx.fee_rate != null ? tx.fee_rate : '?'}
                    {tx.vsize ? (
                      <span className="ml-1 text-muted-foreground">
                        ({tx.vsize} vB)
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {getTransactionLink(tx.id)}
                  </TableCell>
                  <TableCell className="text-right">
                    {tx.can_rbf || tx.can_cpfp ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="whitespace-nowrap"
                        onClick={() => setBumping(tx)}
                      >
                        <Rocket size={14} />
                        {tx.can_rbf
                          ? t('chain.bump.actionBoth')
                          : t('chain.bump.cpfp')}
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {t('chain.bump.notPossible')}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <FeeBumpDialog transaction={bumping} onClose={() => setBumping(null)} />
    </div>
  );
};
