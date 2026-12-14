import { getLocale, t } from '@/i18n';

/** The splice details the server attaches to a splice transaction. */
export type SpliceFacts = {
  peer_label: string;
  peer_kind: string;
  initiator: string;
  local_delta: number;
  remote_delta: number;
  inferred?: boolean | null;
};

const signed = (n: number) =>
  `${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString(getLocale())}`;

/** Alias, or "Kilowallet 0293…" / "nodo privado 0293…" for private peers. */
export const splicePeer = (s: SpliceFacts) =>
  s.peer_kind === 'private'
    ? t('chain.splice.peerPrivate', { key: s.peer_label })
    : s.peer_label;

/** "+110.000.000 (los pone el otro)", a part for each side that moved. */
export const spliceAmounts = (s: SpliceFacts) => {
  const parts: string[] = [];
  if (s.local_delta) {
    parts.push(
      `${signed(s.local_delta)} (${
        s.local_delta > 0
          ? t('chain.splice.localIn')
          : t('chain.splice.localOut')
      })`
    );
  }
  if (s.remote_delta) {
    parts.push(
      `${signed(s.remote_delta)} (${
        s.remote_delta > 0
          ? t('chain.splice.remoteIn')
          : t('chain.splice.remoteOut')
      })`
    );
  }
  return parts.join(', ') || '0';
};

export const spliceBy = (s: SpliceFacts) =>
  s.initiator === 'local'
    ? t('chain.splice.byYou')
    : s.initiator === 'remote'
      ? t('chain.splice.byPeer')
      : s.initiator === 'both'
        ? t('chain.splice.byBoth')
        : '';

/** Peer, amounts and who started it, for a table cell. */
export const SpliceCell = ({ splice }: { splice: SpliceFacts }) => (
  <div className="flex flex-col whitespace-nowrap text-xs">
    <span className="font-mono">{spliceAmounts(splice)}</span>
    <span className="text-muted-foreground">
      {splicePeer(splice)}
      {spliceBy(splice) ? ` · ${spliceBy(splice)}` : ''}
      {splice.inferred ? (
        <span className="text-[10px]" title={t('chain.splice.inferredHelp')}>
          {' '}
          ({t('chain.splice.inferred')})
        </span>
      ) : null}
    </span>
  </div>
);
