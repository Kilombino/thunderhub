import { useMemo } from 'react';
import toast from 'react-hot-toast';
import { useGetUtxosQuery } from '../../../graphql/queries/__generated__/getUtxos.generated';
import { getErrorContent } from '../../../utils/error';
import { LoadingCard } from '../../../components/loading/LoadingCard';
import Table from '../../../components/table';
import { getAddressLink } from '../../../components/generic/helpers';
import { Price } from '../../../components/price/Price';
import { blockToTime } from '../../../utils/helpers';
import { Coins } from 'lucide-react';
import { t } from '@/i18n';
import { LinkBadge, linkedRowsClass, usePendingNumbers } from '../ChainLinks';

export const ChainUtxos = () => {
  const { loading, data } = useGetUtxosQuery({
    onError: error => toast.error(getErrorContent(error)),
  });
  const { numbers } = usePendingNumbers();

  const tableData = useMemo(() => {
    const channelData = data?.getUtxos || [];

    return channelData.map((c, index) => ({
      ...c,
      index: index + 1,
      time: blockToTime(c.confirmation_count),
    }));
  }, [data]);

  const columns = useMemo(
    () => [
      {
        header: '#',
        accessorKey: 'index',
        cell: ({ row }: any) => {
          const n = numbers.get(row.original.transaction_id);
          return (
            <div className="flex items-center gap-2">
              {row.original.index}
              {n ? (
                <LinkBadge
                  txid={row.original.transaction_id}
                  n={n}
                  tip={t('chain.links.fromPending', { n })}
                />
              ) : null}
            </div>
          );
        },
      },
      {
        id: 'Sats',
        header: t('chain.utxos.columns.sats'),
        accessorKey: 'tokens',
        cell: ({ row }: any) => (
          <div className="whitespace-nowrap font-mono">
            <Price amount={row.original.tokens} />
          </div>
        ),
      },
      {
        id: 'Confirmations',
        header: t('chain.utxos.columns.confirmations'),
        accessorKey: 'confirmation_count',
      },
      {
        id: 'Since',
        header: t('chain.utxos.columns.since'),
        accessorKey: 'time',
      },
      {
        id: 'Address',
        header: t('chain.utxos.columns.address'),
        enableSorting: false,
        accessorKey: 'output_addresses',
        cell: ({ row }: any) => (
          <div className="whitespace-nowrap">
            {getAddressLink(row.original.address)}
          </div>
        ),
      },
      {
        id: 'Format',
        header: t('chain.utxos.columns.format'),
        enableSorting: false,
        accessorKey: 'address_format',
      },
    ],
    [numbers]
  );

  if (loading) {
    return <LoadingCard noCard={true} />;
  }

  if (!data?.getUtxos?.length) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <Coins size={24} className="mb-2 opacity-50" />
        <span className="text-sm">{t('chain.utxos.empty')}</span>
      </div>
    );
  }

  return (
    <div className={linkedRowsClass}>
      <Table columns={columns} data={tableData} withSorting={true} />
    </div>
  );
};
