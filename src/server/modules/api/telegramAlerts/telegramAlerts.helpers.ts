/**
 * Texts of the Telegram alerts ThunderHub sends when the node gets or makes
 * a payment, moves coins on chain or opens, closes or splices a channel.
 */

export const ALERT_EVENTS = [
  'invoices',
  'payments',
  'chain_in',
  'chain_out',
  'channel_open',
  'channel_close',
  'splices',
  'forwards',
  'automation',
] as const;

export type AlertEvent = (typeof ALERT_EVENTS)[number];
export type AlertEvents = Record<AlertEvent, boolean>;
export type AlertLanguage = 'es' | 'en';

export const DEFAULT_EVENTS: AlertEvents = {
  invoices: true,
  payments: true,
  chain_in: true,
  chain_out: true,
  channel_open: true,
  channel_close: true,
  splices: true,
  forwards: false,
  automation: true,
};

export const parseEvents = (raw?: string | null): AlertEvents => {
  try {
    const parsed = JSON.parse(raw || '{}');
    const events = { ...DEFAULT_EVENTS };
    for (const key of ALERT_EVENTS) {
      if (typeof parsed[key] === 'boolean') events[key] = parsed[key];
    }
    return events;
  } catch {
    return { ...DEFAULT_EVENTS };
  }
};

/** A Telegram bot token: digits, a colon and 35 url-safe characters. */
export const isBotToken = (token: string) =>
  /^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(token.trim());

/** A chat id: a number, maybe negative (groups), or an @channel name. */
export const isChatId = (chat: string) =>
  /^-?\d{3,}$/.test(chat.trim()) || /^@[A-Za-z0-9_]{5,}$/.test(chat.trim());

/** Last characters of the token, to show which one is saved. */
export const tokenHint = (token?: string | null) =>
  token ? `…${token.slice(-4)}` : null;

const sats = (n: number, lang: AlertLanguage) =>
  `${Math.round(n || 0).toLocaleString(lang === 'es' ? 'es-ES' : 'en-US')} sats`;

const signedSats = (n: number, lang: AlertLanguage) =>
  `${n > 0 ? '+' : '−'}${sats(Math.abs(n), lang)}`;

const SIDE = {
  es: {
    localIn: 'los pones tú',
    localOut: 'los sacas tú',
    remoteIn: 'los pone el otro nodo',
    remoteOut: 'los saca el otro nodo',
  },
  en: {
    localIn: 'added by you',
    localOut: 'taken out by you',
    remoteIn: 'added by the peer',
    remoteOut: 'taken out by the peer',
  },
};

/** "+110.000.000 sats (los pone el otro nodo)", one part per side that moved. */
export const spliceAmounts = (
  localDelta: number,
  remoteDelta: number,
  lang: AlertLanguage
): string => {
  const side = SIDE[lang];
  const parts: string[] = [];
  if (localDelta) {
    parts.push(
      `${signedSats(localDelta, lang)} (${localDelta > 0 ? side.localIn : side.localOut})`
    );
  }
  if (remoteDelta) {
    parts.push(
      `${signedSats(remoteDelta, lang)} (${remoteDelta > 0 ? side.remoteIn : side.remoteOut})`
    );
  }
  return parts.join(', ');
};

const T = {
  es: {
    invoice: (a: string, d: string) => `⚡ Cobrado ${a}${d ? `\n📝 ${d}` : ''}`,
    payment: (a: string, f: string, to: string) =>
      `💸 Pagado ${a} (comisión ${f}) a ${to}`,
    chainIn: (a: string, c: boolean) =>
      c
        ? `⛓️ Confirmado: has recibido ${a} on-chain`
        : `⛓️ Entrando ${a} on-chain (sin confirmar)`,
    chainOut: (a: string, f: string, c: boolean) =>
      c
        ? `⛓️ Confirmado: enviados ${a} on-chain`
        : `⛓️ Enviando ${a} on-chain (comisión ${f})`,
    splice: (dir: string, c: boolean) =>
      c
        ? `🔀 Splice${dir} confirmado`
        : `🔀 Splice${dir} emitido, esperando confirmaciones`,
    open: (cap: string, who: string, byPeer: boolean, priv: boolean) =>
      `🌱 Canal abierto con ${who} (${cap})${byPeer ? ', lo abrió el otro nodo' : ''}${priv ? ', privado' : ''}`,
    close: (cap: string, who: string, kind: string, back: string) =>
      `🔒 Canal cerrado con ${who} (${cap}, ${kind}): vuelven ${back} a la cartera`,
    coop: 'cooperativo',
    force: 'forzado',
    forceRemote: 'forzado por el otro nodo',
    forward: (a: string, f: string) => `🔁 Reenvío de ${a}, ganaste ${f}`,
    test: '✅ ThunderHub: los avisos por Telegram funcionan.',
    with: 'Canal con',
    byYou: 'Lo iniciaste tú',
    byPeer: 'Lo inició el otro nodo',
  },
  en: {
    invoice: (a: string, d: string) =>
      `⚡ Received ${a}${d ? `\n📝 ${d}` : ''}`,
    payment: (a: string, f: string, to: string) =>
      `💸 Paid ${a} (fee ${f}) to ${to}`,
    chainIn: (a: string, c: boolean) =>
      c
        ? `⛓️ Confirmed: received ${a} on-chain`
        : `⛓️ Incoming ${a} on-chain (unconfirmed)`,
    chainOut: (a: string, f: string, c: boolean) =>
      c
        ? `⛓️ Confirmed: sent ${a} on-chain`
        : `⛓️ Sending ${a} on-chain (fee ${f})`,
    splice: (dir: string, c: boolean) =>
      c
        ? `🔀 Splice${dir} confirmed`
        : `🔀 Splice${dir} broadcast, waiting for confirmations`,
    open: (cap: string, who: string, byPeer: boolean, priv: boolean) =>
      `🌱 Channel opened with ${who} (${cap})${byPeer ? ', opened by the peer' : ''}${priv ? ', private' : ''}`,
    close: (cap: string, who: string, kind: string, back: string) =>
      `🔒 Channel closed with ${who} (${cap}, ${kind}): ${back} back to the wallet`,
    coop: 'cooperative',
    force: 'force close',
    forceRemote: 'force closed by the peer',
    forward: (a: string, f: string) => `🔁 Forwarded ${a}, earned ${f}`,
    test: '✅ ThunderHub: Telegram alerts work.',
    with: 'Channel with',
    byYou: 'Started by you',
    byPeer: 'Started by the peer',
  },
};

export const testMessage = (lang: AlertLanguage) => T[lang].test;

/**
 * The alert for an LND event, and which toggle it belongs to; null when the
 * event is not worth telling (an invoice created, an unsettled forward).
 */
export const formatAlert = (
  event: string,
  data: any,
  lang: AlertLanguage,
  alias: (pubkey: string) => string = k => k.slice(0, 16)
): { kind: AlertEvent; text: string } | null => {
  const t = T[lang];
  const s = (n: number) => sats(n, lang);
  switch (event) {
    case 'invoice_updated':
      if (!data?.is_confirmed) return null;
      return {
        kind: 'invoices',
        text: t.invoice(
          s(data.received || data.tokens),
          data.description || ''
        ),
      };
    case 'payment':
      return {
        kind: 'payments',
        text: t.payment(
          s(data.tokens),
          s(data.fee || 0),
          alias(data.destination || '')
        ),
      };
    case 'chain_transaction': {
      const label: string = data?.description || '';
      const confirmed = !!data?.is_confirmed;
      if (label.startsWith('splice:')) {
        const sp = data?.splice;
        const dir = sp
          ? sp.local_delta + sp.remote_delta >= 0
            ? '-in'
            : '-out'
          : label.endsWith(':out')
            ? '-out'
            : label.endsWith(':in')
              ? '-in'
              : '';
        let text = t.splice(dir, confirmed);
        if (sp) {
          const by =
            sp.initiator === 'local'
              ? t.byYou
              : sp.initiator === 'remote'
                ? t.byPeer
                : '';
          text +=
            `\n${t.with} ${sp.peer_label}: ` +
            spliceAmounts(sp.local_delta, sp.remote_delta, lang) +
            (by ? `\n${by}` : '');
        }
        return { kind: 'splices', text };
      }
      // Opens and closes are told by the channel events.
      if (/:(open|close)channel/.test(label)) return null;
      if (data?.is_outgoing) {
        return {
          kind: 'chain_out',
          text: t.chainOut(
            s(Math.abs(data.tokens) - (data.fee || 0)),
            s(data.fee || 0),
            confirmed
          ),
        };
      }
      return { kind: 'chain_in', text: t.chainIn(s(data?.tokens), confirmed) };
    }
    case 'channel_opened':
      return {
        kind: 'channel_open',
        text: t.open(
          s(data.capacity),
          alias(data.partner_public_key || ''),
          !!data.is_partner_initiated,
          !!data.is_private
        ),
      };
    case 'channel_closed': {
      const kind = data.is_cooperative_close
        ? t.coop
        : data.is_remote_force_close
          ? t.forceRemote
          : t.force;
      return {
        kind: 'channel_close',
        text: t.close(
          s(data.capacity),
          alias(data.partner_public_key || ''),
          kind,
          s(data.final_local_balance || 0)
        ),
      };
    }
    case 'forward':
      if (!data?.is_confirmed || data.is_send || data.is_receive) return null;
      return {
        kind: 'forwards',
        text: t.forward(s(data.tokens), s(data.fee || 0)),
      };
    default:
      return null;
  }
};
