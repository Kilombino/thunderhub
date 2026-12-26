import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { getTransactionLink, shorten } from '@/components/generic/helpers';
import { GetPendingChainTransactionsQuery } from '@/graphql/queries/__generated__/getPendingChainTransactions.generated';
import {
  PrepareFeeBumpMutation,
  useCancelFeeBumpMutation,
  useConfirmFeeBumpMutation,
  usePrepareFeeBumpMutation,
} from '@/graphql/mutations/__generated__/feeBump.generated';
import { getErrorContent } from '@/utils/error';
import {
  ChangeTypeToggle,
  FullAddress,
  useChangeTypeChoice,
} from '@/components/chainChange/ChangeAddress';
import { getLocale, useTranslation } from '@/i18n';

type PendingTx =
  GetPendingChainTransactionsQuery['getPendingChainTransactions'][number];
type Proposal = PrepareFeeBumpMutation['prepareFeeBump'];

/** "1,5" and "1.5" both mean 1.5 sat/vB. */
export const parseRate = (text: string): number => {
  const n = Number(text.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

const sats = (n: number) => `${n.toLocaleString(getLocale())} sats`;

export const FeeBumpDialog = ({
  transaction,
  onClose,
}: {
  transaction: PendingTx | null;
  onClose: () => void;
}) => {
  const { t } = useTranslation();
  const [method, setMethod] = useState<'rbf' | 'cpfp'>('cpfp');
  const [rateText, setRateText] = useState('');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [changeType, setChangeType] = useChangeTypeChoice();

  useEffect(() => {
    if (!transaction) return;
    setProposal(null);
    const m = transaction.can_rbf ? 'rbf' : 'cpfp';
    setMethod(m);
    const current = transaction.fee_rate || 1;
    const start =
      m === 'rbf'
        ? Math.max(transaction.min_rbf_rate || 0, current + 1)
        : Math.max(current + 0.5, 1.1);
    setRateText(String(Math.round(start * 10) / 10));
  }, [transaction]);

  const [prepare, { loading: preparing }] = usePrepareFeeBumpMutation({
    onError: error => toast.error(getErrorContent(error)),
    onCompleted: ({ prepareFeeBump }) => setProposal(prepareFeeBump),
  });
  const [cancel] = useCancelFeeBumpMutation();
  const [confirm, { loading: confirming }] = useConfirmFeeBumpMutation({
    onError: error => toast.error(getErrorContent(error)),
    onCompleted: ({ confirmFeeBump }) => {
      toast.success(
        t('chain.bump.done', { txid: shorten(confirmFeeBump.transaction_id) }),
        { duration: 10_000 }
      );
      setProposal(null);
      onClose();
    },
    refetchQueries: [
      'GetPendingChainTransactions',
      'GetChainTransactions',
      'GetUtxos',
      'GetNodeBalances',
    ],
  });

  if (!transaction) return null;

  const close = () => {
    if (proposal) cancel({ variables: { id: proposal.id } });
    setProposal(null);
    onClose();
  };

  const rate = parseRate(rateText);
  const validRate = rate >= 0.1 && rate <= 10_000;
  const channelTx = ['channel_open', 'channel_close', 'splice'].includes(
    transaction.kind
  );

  return (
    <Dialog open={!!transaction} onOpenChange={open => !open && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('chain.bump.title')}</DialogTitle>
          <DialogDescription>
            {getTransactionLink(transaction.id)}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded border border-border p-2 text-xs">
          {transaction.fee != null && transaction.vsize
            ? t('chain.bump.current', {
                fee: transaction.fee.toLocaleString(getLocale()),
                vsize: transaction.vsize,
                rate: transaction.fee_rate ?? '?',
              })
            : t('chain.bump.currentUnknown')}
        </div>

        {!proposal && (
          <>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              className="w-full"
              value={method}
              onValueChange={v => v && setMethod(v as 'rbf' | 'cpfp')}
            >
              <ToggleGroupItem
                value="rbf"
                className="flex-1"
                disabled={!transaction.can_rbf}
              >
                {t('chain.bump.rbf')}
              </ToggleGroupItem>
              <ToggleGroupItem
                value="cpfp"
                className="flex-1"
                disabled={!transaction.can_cpfp}
              >
                {t('chain.bump.cpfp')}
              </ToggleGroupItem>
            </ToggleGroup>

            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Info size={14} className="mt-0.5 shrink-0" />
              {method === 'rbf'
                ? t('chain.bump.rbfHelp', {
                    min: transaction.min_rbf_rate ?? '?',
                  })
                : t('chain.bump.cpfpHelp')}
            </p>
            {!transaction.can_rbf && transaction.rbf_refusal && (
              <p className="text-xs text-muted-foreground">
                {t('chain.bump.noRbf')}{' '}
                {channelTx
                  ? t('chain.bump.refusal.channel_tx')
                  : t(`chain.bump.refusal.${transaction.rbf_refusal}` as any) ||
                    transaction.rbf_refusal}
              </p>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-muted-foreground">
                {method === 'rbf'
                  ? t('chain.bump.rateRbf')
                  : t('chain.bump.rateCpfp')}
              </label>
              <Input
                inputMode="decimal"
                value={rateText}
                onChange={e => setRateText(e.target.value)}
              />
              {validRate && rate < 1 && (
                <span className="flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400">
                  <AlertTriangle size={12} />
                  {t('chain.bump.belowOne')}
                </span>
              )}
            </div>

            {method === 'cpfp' && (
              <ChangeTypeToggle value={changeType} onChange={setChangeType} />
            )}

            <Button
              disabled={!validRate || preparing}
              onClick={() =>
                prepare({
                  variables: {
                    transaction_id: transaction.id,
                    method,
                    fee_rate: rate,
                    ...(method === 'cpfp' && changeType
                      ? { change_type: changeType }
                      : {}),
                  },
                })
              }
            >
              {preparing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                t('chain.bump.review')
              )}
            </Button>
          </>
        )}

        {proposal && (
          <div className="flex flex-col gap-3">
            <div className="divide-y divide-border rounded border border-border text-xs">
              <Row label={t('chain.bump.method')}>
                {proposal.method === 'rbf'
                  ? t('chain.bump.rbf')
                  : t('chain.bump.cpfp')}
              </Row>
              <Row
                label={
                  proposal.method === 'rbf'
                    ? t('chain.bump.newFee')
                    : t('chain.bump.childFee')
                }
              >
                {sats(proposal.fee)} · {proposal.vsize} vB · {proposal.fee_rate}{' '}
                sat/vB
              </Row>
              {proposal.package_rate != null && (
                <Row label={t('chain.bump.packageRate')}>
                  {proposal.package_rate} sat/vB
                </Row>
              )}
              <Row label={t('chain.bump.before')}>
                {sats(proposal.original_fee)} · {proposal.original_rate} sat/vB
              </Row>
              <Row label={t('chain.bump.walletOutput')}>
                {proposal.wallet_address ? (
                  <FullAddress
                    address={proposal.wallet_address}
                    type={proposal.wallet_address_type}
                    tokens={proposal.wallet_output}
                    note={
                      proposal.method === 'rbf'
                        ? t('change.bump.rbfKeeps')
                        : t('change.newAddress')
                    }
                  />
                ) : (
                  sats(proposal.wallet_output)
                )}
              </Row>
            </div>
            <p className="text-xs text-muted-foreground">
              {proposal.method === 'rbf'
                ? t('chain.bump.rbfConfirm')
                : t('chain.bump.cpfpConfirm')}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                disabled={confirming}
                onClick={() => {
                  cancel({ variables: { id: proposal.id } });
                  setProposal(null);
                }}
              >
                {t('chain.bump.back')}
              </Button>
              <Button
                className="flex-1"
                disabled={confirming}
                onClick={() => confirm({ variables: { id: proposal.id } })}
              >
                {confirming ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  t('chain.bump.confirm')
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

const Row = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-start justify-between gap-2 px-2 py-1.5">
    <span className="text-muted-foreground">{label}</span>
    <span className="text-right font-mono">{children}</span>
  </div>
);
