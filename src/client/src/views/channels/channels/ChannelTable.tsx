import { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Circle,
  Edit,
  Scaling,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { BalanceBars } from '../../../components/balance';
import {
  getChannelLink,
  getNodeLink,
} from '../../../components/generic/helpers';
import { LoadingCard } from '../../../components/loading/LoadingCard';
import { CloseChannel } from '../../../components/modal/closeChannel/CloseChannel';
import Modal from '../../../components/modal/ReactModal';
import { Price } from '../../../components/price/Price';
import Table from '../../../components/table';
import { useGetChannelsQuery } from '../../../graphql/queries/__generated__/getChannels.generated';
import {
  useUpsertChannelNoteMutation,
  useDeleteChannelNoteMutation,
} from '../../../graphql/mutations/__generated__/setChannelNote.generated';
import { useLocalStorage } from '../../../hooks/UseLocalStorage';
import { useChartColors } from '../../../lib/chart-colors';
import { getErrorContent } from '../../../utils/error';
import {
  blockToTime,
  formatAssetAmount,
  formatSats,
  formatSeconds,
  getPercent,
} from '../../../utils/helpers';
import { colorFromString } from '../../../utils/color';
import { useAccount } from '../../../hooks/UseAccount';
import { config } from '@/config/thunderhubConfig';
import { t } from '@/i18n';
import { ChannelDetails } from './ChannelDetails';
import { SpliceChannelByPoint, useSpliceStatus } from '../splice/SpliceView';
import { isSpliceInProgress } from '../splice/splice.helpers';
import type { SpliceChannel } from '../splice/SpliceInfo';
import { defaultHiddenColumns, withOptInColumns } from './helpers';
import {
  isInflightCapLow,
  isInflightCapUnlimited,
  mtokensToSats,
} from './inflightCap';
import { VisibilityState } from '@tanstack/react-table';
import { Asset, REMOTE_COLOR } from '../types';

// ── InflightCapCell ───────────────────────────────────────────────────────────

const InflightCapCell = ({
  sats,
  low,
  unlimited,
  capacity,
}: {
  sats: number | null;
  low: boolean;
  unlimited: boolean;
  capacity: number;
}) => {
  if (sats == null) return <span className="text-muted-foreground">-</span>;
  if (unlimited) {
    return (
      <div className="whitespace-nowrap text-muted-foreground">
        {t('channels.inflightCap.unlimited')}
      </div>
    );
  }
  if (!low) {
    return (
      <div className="whitespace-nowrap">
        <Price amount={sats} />
      </div>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className="inline-flex items-center gap-1 whitespace-nowrap text-orange-500"
          data-inflight-low="true"
        >
          <AlertTriangle size={14} className="shrink-0" />
          <Price amount={sats} />
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        {t('channels.inflightCap.lowTooltip', {
          cap: formatSats(sats),
          capacity: formatSats(capacity),
        })}
      </TooltipContent>
    </Tooltip>
  );
};

const getBar = (top: number, bottom: number) => {
  const percent = (top / bottom) * 100;
  return Math.min(percent, 100);
};

// ── NoteCell ──────────────────────────────────────────────────────────────────

type NoteCellProps = {
  note: string;
  channelId: string;
  isDbAccount: boolean;
};

const NoteCell = ({ note, channelId, isDbAccount }: NoteCellProps) => {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(note);
  const [upsertNote, { loading: saving }] = useUpsertChannelNoteMutation();
  const [deleteNote, { loading: deleting }] = useDeleteChannelNoteMutation();

  const updateCache = (newNote: string) => (cache: any) => {
    cache.modify({
      id: cache.identify({ __typename: 'Channel', id: channelId }),
      fields: { note: () => newNote },
    });
  };

  const handleOpen = () => {
    setValue(note);
    setOpen(true);
  };

  const handleSave = async () => {
    try {
      await upsertNote({
        variables: { channelId, note: value },
        update: updateCache(value),
      });
      setOpen(false);
    } catch {
      toast.error(t('channels.note.saveError'));
    }
  };

  const handleDelete = async () => {
    try {
      await deleteNote({
        variables: { channelId },
        update: updateCache(''),
      });
      setOpen(false);
    } catch {
      toast.error(t('channels.note.deleteError'));
    }
  };

  const truncated = note.length > 32 ? `${note.slice(0, 32)}...` : note;

  const trigger = (
    <button
      onClick={e => {
        e.stopPropagation();
        handleOpen();
      }}
      className="inline-flex items-center gap-1.5 border-none bg-transparent p-0 cursor-pointer text-muted-foreground hover:text-foreground"
    >
      {note ? (
        <>
          <span className="text-xs max-w-[120px] truncate">{truncated}</span>
          <Edit size={14} className="shrink-0" />
        </>
      ) : (
        <span className="text-base opacity-30 select-none">+</span>
      )}
    </button>
  );

  return (
    <>
      {note.length > 10 ? (
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent className="max-w-xs wrap-break-words">
            {note}
          </TooltipContent>
        </Tooltip>
      ) : (
        trigger
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onClick={e => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>{t('channels.note.title')}</DialogTitle>
          </DialogHeader>
          {isDbAccount ? (
            <>
              <Input
                autoFocus
                value={value}
                maxLength={500}
                onChange={e => setValue(e.target.value)}
                placeholder={t('channels.note.placeholder')}
                onKeyDown={e => {
                  if (e.key === 'Enter' && value.trim()) handleSave();
                }}
              />
              <DialogFooter>
                {note && (
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={deleting}
                    onClick={handleDelete}
                  >
                    <Trash2 size={14} />
                    {t('common.delete')}
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={saving || !value.trim()}
                  onClick={handleSave}
                >
                  {t('common.save')}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <p className="text-sm text-muted-foreground text-balance">
              {t('channels.note.requiresDatabase')}{' '}
              <a
                href="https://docs.thunderhub.io/setup#database-optional"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-3 hover:text-foreground"
              >
                {t('channels.note.learnMore')}
              </a>
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

// ── ChannelTable ──────────────────────────────────────────────────────────────

export const ChannelTable = ({
  assetOnly,
  storageKey = 'hiddenColumns-v2',
}: { assetOnly?: boolean; storageKey?: string } = {}) => {
  const chartColors = useChartColors();
  const account = useAccount();
  // Notes work for every account type as long as the server has a database.
  const isDbAccount = config.dbEnabled || account?.type === 'db';

  const [channel, setChannel] = useState<{
    name: string;
    channel: string;
    action: string;
    channelPoint?: string;
  } | null>();

  const { data, loading, error } = useGetChannelsQuery({
    onError: error => toast.error(getErrorContent(error)),
  });

  const [savedHiddenColumns, setHiddenColumns] = useLocalStorage(
    storageKey,
    defaultHiddenColumns
  );
  // Which opt-in columns this saved list already knows about, so a column
  // added later starts hidden without undoing the user's own choice.
  const [introducedColumns, setIntroducedColumns] = useLocalStorage<
    string[] | null
  >(`${storageKey}-introduced`, null);
  const { hidden: hiddenColumns, introduced: allIntroduced } = useMemo(
    () => withOptInColumns(savedHiddenColumns, introducedColumns),
    [savedHiddenColumns, introducedColumns]
  );

  const numberStringSorting = useCallback(
    (param: string) => (rowA: any, rowB: any) => {
      const rowAId = rowA?.original?.[param] || '0';
      const rowBId = rowB?.original?.[param] || '0';
      return Number(rowAId) >= Number(rowBId) ? 1 : -1;
    },
    []
  );

  // Whether each channel can be resized now (splice_status from LND).
  const { data: spliceData } = useSpliceStatus();
  const spliceStatus = useMemo(() => {
    const map = new Map<
      string,
      { status: string; pending: SpliceChannel['pending_splice'] }
    >();
    for (const c of spliceData?.getSpliceStatus.channels || []) {
      map.set(c.channel_point, {
        status: c.splice_status,
        pending: c.pending_splice,
      });
    }
    return map;
  }, [spliceData]);

  const uniqueAssets = useMemo(() => {
    const allChannels = data?.getChannels || [];
    const channelData = assetOnly
      ? allChannels.filter(c => c.asset)
      : allChannels;
    const map = new Map<string, Asset>();
    for (const c of channelData) {
      if (c.asset) {
        const key = c.asset.group_key || c.asset.asset_id;
        if (!map.has(key)) {
          map.set(key, {
            asset_id: c.asset.asset_id,
            asset_name: c.asset.asset_name,
            group_key: c.asset.group_key ?? undefined,
            asset_precision: c.asset.asset_precision,
          });
        }
      }
    }
    return map;
  }, [data, assetOnly]);

  const tableData = useMemo(() => {
    const allChannels = data?.getChannels || [];
    const channelData = assetOnly
      ? allChannels.filter(c => c.asset)
      : allChannels;

    const balanceArray = channelData.reduce(
      (p, c) => [...p, c.remote_balance || 0, c.local_balance || 0],
      [] as number[]
    );

    const maxBalance = Math.max(...balanceArray);

    return channelData.map(c => {
      const myInfo = {
        myBase:
          Number(c.partner_fee_info?.node_policies?.base_fee_mtokens || 0) /
          1000,
        myRate: c.partner_fee_info?.node_policies?.fee_rate,
        myMaxHtlc:
          Number(c.partner_fee_info?.node_policies?.max_htlc_mtokens || 0) /
          1000,
        myMinHtlc:
          Number(c.partner_fee_info?.node_policies?.min_htlc_mtokens || 0) /
          1000,
      };

      const partnerInfo = {
        partnerBase:
          Number(
            c.partner_fee_info?.partner_node_policies?.base_fee_mtokens || 0
          ) / 1000,
        partnerRate: c.partner_fee_info?.partner_node_policies?.fee_rate,
        partnerMaxHtlc:
          Number(
            c.partner_fee_info?.partner_node_policies?.max_htlc_mtokens || 0
          ) / 1000,
        partnerMinHtlc:
          Number(
            c.partner_fee_info?.partner_node_policies?.min_htlc_mtokens || 0
          ) / 1000,
      };

      const status = {
        channelActive: c.is_active ? 1 : 0,
        channelActiveLogo: (
          <Circle
            size={14}
            fill={c.is_active ? chartColors.green : 'red'}
            stroke={c.is_active ? chartColors.green : 'red'}
          />
        ),
        channelPrivate: c.is_private ? 1 : 0,
        channelPrivateLogo: c.is_private ? (
          <Check size={14} stroke={chartColors.lightblue} />
        ) : null,
        channelOpener: c.is_partner_initiated ? 1 : 0,
        channelOpenerLogo: c.is_partner_initiated ? (
          <ArrowDown size={14} stroke={chartColors.purple} />
        ) : (
          <ArrowUp size={14} stroke={chartColors.orange} />
        ),
      };

      const pending = {
        pending_incoming_amount: c.pending_resume.incoming_amount || '-',
        pending_incoming_tokens: c.pending_resume.incoming_tokens || '-',
        pending_outgoing_amount: c.pending_resume.outgoing_amount || '-',
        pending_outgoing_tokens: c.pending_resume.outgoing_tokens || '-',
        pending_total_amount: c.pending_resume.total_amount || '-',
        pending_total_tokens: c.pending_resume.total_tokens || '-',
      };

      const inflight = {
        inflightLocal: mtokensToSats(c.local_max_pending_mtokens),
        inflightRemote: mtokensToSats(c.remote_max_pending_mtokens),
        inflightLocalLow: isInflightCapLow(
          c.local_max_pending_mtokens,
          c.capacity
        ),
        inflightRemoteLow: isInflightCapLow(
          c.remote_max_pending_mtokens,
          c.capacity
        ),
        inflightLocalUnlimited: isInflightCapUnlimited(
          c.local_max_pending_mtokens
        ),
        inflightRemoteUnlimited: isInflightCapUnlimited(
          c.remote_max_pending_mtokens
        ),
        // Sortable: yes 2, no 1, unknown 0.
        announces517:
          c.peer_inflight_cap == null ? 0 : c.peer_inflight_cap ? 2 : 1,
      };

      const timeOnline = c.time_online || 0;
      const timeOffline = c.time_offline || 0;

      const actions = {
        editAction: (
          <button
            className="inline-flex items-center justify-center border-none bg-transparent p-0 text-inherit cursor-pointer hover:text-orange-400"
            onClick={() =>
              setChannel({
                channel: c.id,
                action: 'edit',
                name: c.partner_node_info.node?.alias || t('channels.unknown'),
              })
            }
          >
            <Edit size={14} />
          </button>
        ),
        spliceAction: (() => {
          const point = `${c.transaction_id}:${c.transaction_vout}`;
          const splice = spliceStatus.get(point);
          const status = splice?.status;
          const pending = splice?.pending;
          const unsupported = status === 'peer_unsupported';
          const offline = status === 'peer_offline';
          const inProgress = isSpliceInProgress(pending);
          const tip = unsupported
            ? t('splice.icon.unsupported')
            : offline
              ? t('splice.icon.offline')
              : inProgress && pending
                ? t('splice.icon.pendingConfs', {
                    confirmations: pending.confirmations,
                    depth: pending.lock_depth,
                  })
                : status === 'pending'
                  ? t('splice.icon.pending')
                  : t('splice.actionTooltip');
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  className={`relative inline-flex items-center justify-center border-none bg-transparent p-0 text-inherit ${
                    unsupported
                      ? 'cursor-not-allowed text-muted-foreground/60'
                      : offline
                        ? 'cursor-pointer text-muted-foreground hover:text-orange-400'
                        : inProgress
                          ? 'cursor-pointer text-orange-500 hover:text-orange-400'
                          : 'cursor-pointer hover:text-orange-400'
                  }`}
                  aria-disabled={unsupported}
                  data-splice-status={status || 'unknown'}
                  onClick={() => {
                    if (unsupported) return;
                    setChannel({
                      channel: c.id,
                      action: 'splice',
                      channelPoint: point,
                      name:
                        c.partner_node_info.node?.alias ||
                        t('channels.unknown'),
                    });
                  }}
                >
                  <Scaling size={14} />
                  {unsupported && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute left-1/2 top-1/2 h-[2px] w-[19px] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded bg-red-500/80"
                    />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent>{tip}</TooltipContent>
            </Tooltip>
          );
        })(),
        closeAction: (
          <button
            title={t('channels.close.tooltip')}
            aria-label={t('channels.close.tooltip')}
            className="inline-flex items-center justify-center border-none bg-transparent p-0 text-inherit cursor-pointer hover:text-orange-400"
            onClick={() =>
              setChannel({
                channel: c.id,
                action: 'close',
                name: c.partner_node_info.node?.alias || t('channels.unknown'),
              })
            }
          >
            <X size={14} />
          </button>
        ),
      };

      const assetFields: Record<string, any> = {};
      for (const [key, assetInfo] of uniqueAssets) {
        const channelAssetKey = c.asset
          ? c.asset.group_key || c.asset.asset_id
          : null;
        const match = channelAssetKey === key;
        const prefix = `asset_${key}`;
        const precision = assetInfo.asset_precision;

        assetFields[`${prefix}_capacity`] = match
          ? formatAssetAmount(c.asset!.capacity, precision)
          : null;
        assetFields[`${prefix}_local`] = match
          ? formatAssetAmount(c.asset!.local_balance, precision)
          : null;
        assetFields[`${prefix}_remote`] = match
          ? formatAssetAmount(c.asset!.remote_balance, precision)
          : null;
        assetFields[`${prefix}_balancePercent`] = match
          ? getPercent(
              Number(c.asset!.local_balance),
              Number(c.asset!.remote_balance)
            )
          : 0;

        const assetColor = colorFromString(key);
        assetFields[`${prefix}_balanceBar`] = match ? (
          <div className="min-w-45">
            <BalanceBars
              local={getPercent(
                Number(c.asset!.local_balance),
                Number(c.asset!.remote_balance)
              )}
              remote={getPercent(
                Number(c.asset!.remote_balance),
                Number(c.asset!.local_balance)
              )}
              formatLocal={formatAssetAmount(c.asset!.local_balance, precision)}
              formatRemote={formatAssetAmount(
                c.asset!.remote_balance,
                precision
              )}
              localColor={assetColor}
              remoteColor={REMOTE_COLOR}
            />
          </div>
        ) : null;
      }

      return {
        ...c,
        ...status,
        ...myInfo,
        ...pending,
        ...partnerInfo,
        ...inflight,
        ...actions,
        ...assetFields,
        note: c.note ?? '',
        alias: c.partner_node_info.node?.alias || t('channels.unknown'),
        undercaseAlias: (
          c.partner_node_info.node?.alias || 'Unknown'
        ).toLowerCase(),
        channel_age_duplicate: c.channel_age,
        percentOnline: getPercent(timeOnline, timeOffline),
        percentOnlineText: `${getPercent(timeOnline, timeOffline)}%`,
        activityPercent: getPercent(c.sent, c.received),
        activityPercentText: `${getPercent(c.sent, c.received)}%`,
        activityFlowIndex: (
          ((c.sent + c.received) / c.capacity / c.channel_age) *
          144 *
          30
        ).toFixed(2),
        balancePercent: getPercent(c.local_balance, c.remote_balance),
        balancePercentText: `${getPercent(c.local_balance, c.remote_balance)}%`,
        proportionalBars: (
          <div className="min-w-45">
            <BalanceBars
              local={getBar(c.local_balance, maxBalance)}
              remote={getBar(c.remote_balance, maxBalance)}
              formatLocal={
                <Price
                  amount={c.local_balance}
                  breakNumber={true}
                  noUnit={true}
                />
              }
              formatRemote={
                <Price
                  amount={c.remote_balance}
                  breakNumber={true}
                  noUnit={true}
                />
              }
            />
          </div>
        ),
        balanceBars: (
          <div className="min-w-45">
            <BalanceBars
              local={getPercent(c.local_balance, c.remote_balance)}
              remote={getPercent(c.remote_balance, c.local_balance)}
              formatLocal={
                <Price
                  amount={c.local_balance}
                  breakNumber={true}
                  noUnit={true}
                />
              }
              formatRemote={
                <Price
                  amount={c.remote_balance}
                  breakNumber={true}
                  noUnit={true}
                />
              }
            />
          </div>
        ),
        activityBars: (
          <div className="min-w-45">
            <BalanceBars
              local={getPercent(c.received, c.sent)}
              remote={getPercent(c.sent, c.received)}
              formatLocal={
                <Price amount={c.received} breakNumber={true} noUnit={true} />
              }
              formatRemote={
                <Price amount={c.sent} breakNumber={true} noUnit={true} />
              }
            />
          </div>
        ),
      };
    });
  }, [data, assetOnly, chartColors, uniqueAssets, spliceStatus]);

  const columns = useMemo(
    () => [
      {
        id: 'Status',
        header: t('channels.groups.status'),
        columns: [
          {
            header: t('channels.columns.active'),
            accessorKey: 'channelActiveLogo',
            sortingFn: numberStringSorting('channelActive'),
            cell: ({ cell }: any) => cell.renderValue(),
          },
          {
            header: t('channels.columns.private'),
            accessorKey: 'channelPrivateLogo',
            sortingFn: numberStringSorting('channelPrivate'),
            cell: ({ cell }: any) => cell.renderValue(),
          },
          {
            header: t('channels.columns.initiated'),
            accessorKey: 'channelOpenerLogo',
            sortingFn: numberStringSorting('channelOpener'),
            cell: ({ cell }: any) => cell.renderValue(),
          },
        ],
      },
      {
        id: 'Actions',
        header: t('channels.groups.actions'),
        columns: [
          {
            header: <Edit size={14} />,
            accessorKey: 'editAction',
            enableSorting: false,
            cell: ({ cell }: any) => cell.renderValue(),
          },
          {
            header: <Scaling size={14} />,
            accessorKey: 'spliceAction',
            enableSorting: false,
            cell: ({ cell }: any) => cell.renderValue(),
          },
          {
            header: <X size={14} />,
            accessorKey: 'closeAction',
            enableSorting: false,
            cell: ({ cell }: any) => cell.renderValue(),
          },
        ],
      },
      {
        id: 'Info',
        header: t('channels.groups.info'),
        columns: [
          {
            header: t('channels.columns.peer'),
            accessorKey: 'undercaseAlias',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                {getNodeLink(
                  row.original.partner_public_key,
                  row.original.alias
                )}
              </div>
            ),
          },
          {
            header: t('channels.columns.channelId'),
            accessorKey: 'id',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                {getChannelLink(
                  row.original.id,
                  row.original.partner_public_key,
                  !!row.original.channelPrivate
                )}
              </div>
            ),
          },
          {
            header: t('channels.columns.note'),
            accessorKey: 'note',
            enableSorting: false,
            cell: ({ row }: any) => (
              <NoteCell
                note={row.original.note}
                channelId={row.original.id}
                isDbAccount={isDbAccount}
              />
            ),
          },
          {
            header: t('channels.columns.capacity'),
            accessorKey: 'capacity',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                <Price amount={row.original.capacity} />
              </div>
            ),
          },
          {
            header: t('channels.columns.blockAge'),
            accessorKey: 'channel_age',
          },
          {
            header: t('channels.columns.channelAge'),
            accessorKey: 'channel_age_duplicate',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                {blockToTime(row.original.channel_age)}
              </div>
            ),
          },
          {
            header: t('channels.columns.pastStates'),
            accessorKey: 'past_states',
          },
        ],
      },
      {
        id: 'Balance',
        header: t('channels.groups.balance'),
        columns: [
          {
            header: t('channels.columns.local'),
            accessorKey: 'local_balance',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                <Price amount={row.original.local_balance} />
              </div>
            ),
          },
          {
            header: t('channels.columns.remote'),
            accessorKey: 'remote_balance',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                <Price amount={row.original.remote_balance} />
              </div>
            ),
          },
          {
            header: t('channels.columns.percent'),
            accessorKey: 'balancePercentText',
            sortingFn: numberStringSorting('balancePercent'),
          },
        ],
      },
      {
        id: 'Pending HTLC',
        header: t('channels.groups.pendingHtlc'),
        columns: [
          {
            header: t('channels.columns.totalHtlc'),
            accessorKey: 'pending_total_amount',
          },
          {
            header: t('channels.columns.totalSats'),
            accessorKey: 'pending_total_tokens',
          },
          {
            header: t('channels.columns.incomingHtlc'),
            accessorKey: 'pending_incoming_amount',
          },
          {
            header: t('channels.columns.incomingSats'),
            accessorKey: 'pending_incoming_tokens',
          },
          {
            header: t('channels.columns.outgoingHtlc'),
            accessorKey: 'pending_outgoing_amount',
          },
          {
            header: t('channels.columns.outgoingSats'),
            accessorKey: 'pending_outgoing_tokens',
          },
        ],
      },
      {
        id: 'Monitoring',
        header: t('channels.groups.monitoring'),
        columns: [
          {
            header: t('channels.columns.online'),
            accessorKey: 'time_online',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                {formatSeconds(
                  Math.round((row.original.time_online || 0) / 1000)
                )}
              </div>
            ),
          },
          {
            header: t('channels.columns.offline'),
            accessorKey: 'time_offline',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                {formatSeconds(
                  Math.round((row.original.time_offline || 0) / 1000)
                )}
              </div>
            ),
          },
          {
            header: t('channels.columns.percent'),
            accessorKey: 'percentOnlineText',
            sortingFn: numberStringSorting('percentOnline'),
          },
        ],
      },
      {
        id: 'Activity',
        header: t('channels.groups.activity'),
        columns: [
          {
            header: t('channels.columns.received'),
            accessorKey: 'received',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                <Price amount={row.original.received} />
              </div>
            ),
          },
          {
            header: t('channels.columns.sent'),
            accessorKey: 'sent',
            cell: ({ row }: any) => (
              <div className="whitespace-nowrap">
                <Price amount={row.original.sent} />
              </div>
            ),
          },
          {
            header: t('channels.columns.percent'),
            accessorKey: 'activityPercentText',
            sortingFn: numberStringSorting('activityPercent'),
          },
          {
            header: t('channels.columns.flowIndex'),
            accessorKey: 'activityFlowIndex',
            sortingFn: numberStringSorting('activityFlowIndex'),
          },
        ],
      },
      {
        id: 'My Fees',
        header: t('channels.groups.myFees'),
        columns: [
          { header: t('channels.columns.rate'), accessorKey: 'myRate' },
          { header: t('channels.columns.base'), accessorKey: 'myBase' },
        ],
      },
      {
        id: 'Partner Fees',
        header: t('channels.groups.partnerFees'),
        columns: [
          { header: t('channels.columns.rate'), accessorKey: 'partnerRate' },
          { header: t('channels.columns.base'), accessorKey: 'partnerBase' },
        ],
      },
      {
        id: 'My HTLC',
        header: t('channels.groups.myHtlc'),
        columns: [
          { header: t('channels.columns.max'), accessorKey: 'myMaxHtlc' },
          { header: t('channels.columns.min'), accessorKey: 'myMinHtlc' },
        ],
      },
      {
        id: 'Partner HTLC',
        header: t('channels.groups.partnerHtlc'),
        columns: [
          { header: t('channels.columns.max'), accessorKey: 'partnerMaxHtlc' },
          { header: t('channels.columns.min'), accessorKey: 'partnerMinHtlc' },
        ],
      },
      {
        id: 'In-flight cap',
        header: t('channels.groups.inflightCap'),
        columns: [
          {
            header: t('channels.columns.inflightOurs'),
            accessorKey: 'inflightLocal',
            sortingFn: numberStringSorting('inflightLocal'),
            cell: ({ row }: any) => (
              <InflightCapCell
                sats={row.original.inflightLocal}
                low={row.original.inflightLocalLow}
                unlimited={row.original.inflightLocalUnlimited}
                capacity={row.original.capacity}
              />
            ),
          },
          {
            header: t('channels.columns.inflightPeers'),
            accessorKey: 'inflightRemote',
            sortingFn: numberStringSorting('inflightRemote'),
            cell: ({ row }: any) => (
              <InflightCapCell
                sats={row.original.inflightRemote}
                low={row.original.inflightRemoteLow}
                unlimited={row.original.inflightRemoteUnlimited}
                capacity={row.original.capacity}
              />
            ),
          },
          {
            header: t('channels.columns.announces517'),
            accessorKey: 'announces517',
            sortingFn: numberStringSorting('announces517'),
            cell: ({ row }: any) => {
              const v = row.original.announces517;
              return (
                <span
                  title={t('channels.inflightCap.featureTooltip')}
                  data-announces-517={v === 2 ? 'yes' : v === 1 ? 'no' : '?'}
                  className={
                    v === 2
                      ? 'text-green-600 dark:text-green-400'
                      : v === 1
                        ? 'text-orange-600 dark:text-orange-400'
                        : 'text-muted-foreground'
                  }
                >
                  {v === 2
                    ? t('channels.inflightCap.yes')
                    : v === 1
                      ? t('channels.inflightCap.no')
                      : t('channels.inflightCap.unknown')}
                </span>
              );
            },
          },
        ],
      },
      {
        id: 'Bars',
        header: t('channels.groups.bars'),
        columns: [
          {
            header: t('channels.columns.balance'),
            accessorKey: 'balanceBars',
            sortingFn: numberStringSorting('balancePercent'),
            cell: ({ cell }: any) => cell.renderValue(),
          },
          {
            header: t('channels.columns.proportional'),
            accessorKey: 'proportionalBars',
            sortingFn: numberStringSorting('local_balance'),
            cell: ({ cell }: any) => cell.renderValue(),
          },
          {
            header: t('channels.columns.activity'),
            accessorKey: 'activityBars',
            sortingFn: numberStringSorting('activityPercent'),
            cell: ({ cell }: any) => cell.renderValue(),
          },
        ],
      },
      ...Array.from(uniqueAssets.entries()).map(([key, assetInfo]) => {
        const prefix = `asset_${key}`;
        const name = assetInfo.asset_name || assetInfo.asset_id.slice(0, 8);
        const label = t('channels.groups.asset', { name });

        return {
          id: prefix,
          header: label,
          columns: [
            {
              header: t('channels.columns.capacity'),
              accessorKey: `${prefix}_capacity`,
              cell: ({ cell }: any) => {
                const val = cell.getValue();
                return val != null ? (
                  <div className="whitespace-nowrap">{val}</div>
                ) : (
                  <span className="text-muted-foreground">-</span>
                );
              },
            },
            {
              header: t('channels.columns.local'),
              accessorKey: `${prefix}_local`,
              cell: ({ cell }: any) => {
                const val = cell.getValue();
                return val != null ? (
                  <div className="whitespace-nowrap">{val}</div>
                ) : (
                  <span className="text-muted-foreground">-</span>
                );
              },
            },
            {
              header: t('channels.columns.remote'),
              accessorKey: `${prefix}_remote`,
              cell: ({ cell }: any) => {
                const val = cell.getValue();
                return val != null ? (
                  <div className="whitespace-nowrap">{val}</div>
                ) : (
                  <span className="text-muted-foreground">-</span>
                );
              },
            },
            {
              header: t('channels.columns.balance'),
              accessorKey: `${prefix}_balanceBar`,
              sortingFn: numberStringSorting(`${prefix}_balancePercent`),
              cell: ({ cell }: any) =>
                cell.renderValue() || (
                  <span className="text-muted-foreground">-</span>
                ),
            },
          ],
        };
      }),
    ],
    [numberStringSorting, uniqueAssets, isDbAccount]
  );

  const handleToggle = (hide: boolean, id: string) => {
    const filtered = hiddenColumns.filter(key => key !== id);
    if (introducedColumns?.length !== allIntroduced.length) {
      setIntroducedColumns(allIntroduced);
    }
    if (hide) {
      setHiddenColumns([...filtered, id]);
    } else {
      setHiddenColumns(filtered);
    }
  };

  const hiddenColumnState: VisibilityState = useMemo(() => {
    const defaultColumns: VisibilityState = {};
    hiddenColumns.forEach(c => {
      defaultColumns[c] = false;
    });
    return defaultColumns;
  }, [hiddenColumns]);

  const closeSplice = useCallback(() => setChannel(null), []);

  if (loading) {
    return <LoadingCard noCard={true} />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
        {t('channels.table.loadError')}
      </div>
    );
  }

  const renderModalContent = () => {
    if (!channel?.channel) return;

    switch (channel.action) {
      case 'edit':
        return <ChannelDetails id={channel.channel} name={channel.name} />;
      case 'close':
        return (
          <CloseChannel
            channelId={channel.channel}
            channelName={channel.name}
            callback={() => setChannel(null)}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Table
        columns={columns}
        data={tableData}
        withGlobalSort={true}
        withSorting={true}
        initSorting={[{ id: 'balanceBars', desc: false }]}
        toggleConfiguration={handleToggle}
        defaultHiddenColumns={hiddenColumnState}
        filterPlaceholder={t('channels.table.filterPlaceholder')}
      />
      <Modal
        isOpen={!!channel && channel.action !== 'splice'}
        closeCallback={() => setChannel(null)}
      >
        {renderModalContent()}
      </Modal>
      {channel?.action === 'splice' && channel.channelPoint && (
        <SpliceChannelByPoint
          channelPoint={channel.channelPoint}
          onClose={closeSplice}
        />
      )}
    </>
  );
};
