import { Inject, Injectable } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import * as grpc from '@grpc/grpc-js';
import { fromJSON } from '@grpc/proto-loader';
import { toWithError } from 'src/server/utils/async';
import { NodeService } from '../../node/node.service';
import { MempoolService, MempoolTx } from '../../mempool/mempool.service';
import { getChainAddresses, getChainTransactions, getUtxos } from 'lightning';
import { WalletSettingsService } from '../walletSettings/walletSettings.service';
import { addressType } from '../walletSettings/walletSettings.helpers';
import { describePeer } from '../../../utils/peerLabels';
import { chanIdToScid } from './splice.helpers';
import {
  entryFor,
  fundingOutput,
  HistoryEntry,
  Outpoint,
  parseOutpoint,
  parseSpliceLabel,
} from './spliceHistory.helpers';
import { spliceDescriptor } from './splice.descriptor';
import {
  buildSpliceRequest,
  isDecisiveUpdate,
  isNodeSpliceEnabled,
  isSpliceInProgress,
  mapSpliceChannel,
  mapSpliceEstimate,
  mapSpliceUpdate,
  RpcChannel,
  spliceInProgressMessage,
} from './splice.helpers';
import {
  SpliceEstimate,
  SpliceHistoryChannel,
  SpliceInput,
  SpliceTxDetails,
  SpliceResult,
  SpliceStatus,
  SpliceWalletOutput,
} from './splice.types';

/** Same options the lightning package loads LND's own protos with. */
const protoOptions = {
  defaults: true,
  enums: String,
  keepCase: true,
  longs: String,
  oneofs: true,
};

const UNARY_DEADLINE_MS = 30 * 1000;
/**
 * How long spliceChannel waits for the splice to be agreed (signed) or
 * aborted before answering. The splice goes on after that either way.
 */
const SPLICE_ANSWER_MS = 2 * 60 * 1000;

type SpliceClient = grpc.Client & {
  [method: string]: (...args: any[]) => any;
};

type SpliceClientConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
  options?: grpc.ClientOptions
) => SpliceClient;

let spliceConstructor: SpliceClientConstructor | undefined;

const getSpliceConstructor = (): SpliceClientConstructor => {
  if (!spliceConstructor) {
    const definition = fromJSON(
      spliceDescriptor as Parameters<typeof fromJSON>[0],
      protoOptions
    );
    const rpc = grpc.loadPackageDefinition(definition) as any;
    spliceConstructor = rpc.lnrpc.Lightning;
  }
  return spliceConstructor as SpliceClientConstructor;
};

const asError = (err: grpc.ServiceError): Error => {
  if (err.code === grpc.status.UNIMPLEMENTED) {
    return new Error(
      'This LND node cannot splice (EstimateSplice and SpliceChannel missing)'
    );
  }
  return new Error(err.details || err.message);
};

@Injectable()
export class SpliceService {
  private clients = new WeakMap<object, SpliceClient>();

  private txCache = new Map<string, MempoolTx>();
  private historyCache = new Map<
    string,
    { at: number; list: SpliceHistoryChannel[] }
  >();
  private detailsCache = new Map<
    string,
    { at: number; map: Map<string, SpliceTxDetails> }
  >();
  private spendCache = new Map<string, string>();

  constructor(
    private nodeService: NodeService,
    private mempoolService: MempoolService,
    private walletSettings: WalletSettingsService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  /**
   * A second lnrpc.Lightning client, with the splice RPCs and fields, on
   * the gRPC channel (TLS and macaroon) of the account's lightning
   * connection. EstimateSplice needs onchain:read and offchain:read;
   * SpliceChannel onchain:write and offchain:write, as opening and closing.
   */
  private getClient(accountId: string): SpliceClient {
    const lnd = this.nodeService.getAuthenticatedLnd(accountId) as any;
    const cached = this.clients.get(lnd);
    if (cached) return cached;

    const channel = lnd?.default?.getChannel?.();
    if (!channel) {
      throw new Error('No gRPC connection to this node for splicing');
    }

    const Lightning = getSpliceConstructor();
    const client = new Lightning('lnrpc', grpc.credentials.createInsecure(), {
      channelOverride: channel,
    });
    this.clients.set(lnd, client);
    return client;
  }

  private call<T>(
    accountId: string,
    method: string,
    request: object
  ): Promise<T> {
    const client = this.getClient(accountId);
    const deadline = new Date(Date.now() + UNARY_DEADLINE_MS);

    return new Promise((resolve, reject) => {
      client[method](
        request,
        { deadline },
        (err: grpc.ServiceError | null, res: T) => {
          if (err) return reject(asError(err));
          return resolve(res);
        }
      );
    });
  }

  async getStatus(accountId: string): Promise<SpliceStatus> {
    const [{ channels = [] }, [info]] = await Promise.all([
      this.call<{ channels?: RpcChannel[] }>(accountId, 'ListChannels', {
        peer_alias_lookup: true,
      }),
      toWithError(this.nodeService.getWalletInfo(accountId)),
    ]);

    const mapped = channels.map(mapSpliceChannel);

    return {
      node_enabled: isNodeSpliceEnabled(
        (info as { features?: { bit: number }[] } | undefined)?.features,
        mapped.map(channel => channel.splice_status)
      ),
      channels: mapped,
    };
  }

  async estimate(
    accountId: string,
    input: SpliceInput
  ): Promise<SpliceEstimate> {
    const request = buildSpliceRequest(
      input,
      false,
      await this.changeType(accountId)
    );
    const res = await this.call<any>(accountId, 'EstimateSplice', request);
    return mapSpliceEstimate(res);
  }

  /** The change type in the wallet settings (none if they can't be read). */
  private async changeType(accountId: string) {
    try {
      return (await this.walletSettings?.changeType(accountId)) || undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * The outputs of a splice transaction that belong to this wallet, from
   * its coin list (the splice's own change is unconfirmed, so it can take
   * a moment to show).
   */
  async walletOutputs(
    accountId: string,
    txid: string
  ): Promise<SpliceWalletOutput[]> {
    const lnd = this.nodeService.getAuthenticatedLnd(accountId);
    for (let i = 0; i < 5; i++) {
      const [res] = await toWithError(getUtxos({ lnd }) as Promise<any>);
      const own = ((res as any)?.utxos || []).filter(
        (u: any) => u.transaction_id === txid
      );
      if (own.length) {
        return own.map((u: any) => ({
          address: u.address,
          type: addressType(u.address) || u.address_format,
          tokens: u.tokens,
          vout: u.transaction_vout,
        }));
      }
      await new Promise(r => setTimeout(r, 1000));
    }
    return [];
  }

  /**
   * Starts the splice and answers with its first decisive update (signed,
   * broadcast or later, or aborted), or with the last one seen when that
   * takes longer than SPLICE_ANSWER_MS. The stream is kept open afterwards:
   * LND cancels a splice whose stream closes before it is signed, and once
   * signed the remaining updates are only logged.
   */
  async splice(accountId: string, input: SpliceInput): Promise<SpliceResult> {
    const result = await this.startSplice(accountId, input);
    if (!result.txid || result.state === 'aborted') return result;
    const [outputs] = await toWithError(
      this.walletOutputs(accountId, result.txid)
    );
    return { ...result, wallet_outputs: outputs || [] };
  }

  private async startSplice(
    accountId: string,
    input: SpliceInput
  ): Promise<SpliceResult> {
    const request = buildSpliceRequest(
      input,
      true,
      await this.changeType(accountId)
    );
    const client = this.getClient(accountId);

    // One splice at a time on a channel: refuse here, with the details,
    // while another one hasn't locked yet.
    const { channels = [] } = await this.call<{ channels?: RpcChannel[] }>(
      accountId,
      'ListChannels',
      {}
    );
    const point = input.channel_point.trim().toLowerCase();
    const current = channels.find(
      c =>
        c.channel_point === point ||
        c.original_channel_point === point ||
        c.pending_splice?.new_channel_point === point
    );
    if (current?.pending_splice && isSpliceInProgress(current.pending_splice)) {
      throw new Error(spliceInProgressMessage(current.pending_splice));
    }

    const log = {
      channel_point: input.channel_point,
      direction: request.direction,
      amount_sat: request.use_max ? 'max' : request.amount_sat,
      sat_per_vbyte: request.sat_per_vbyte,
      target_conf: request.target_conf,
      to_own_wallet: !request.addr,
      force_low_fee: request.force_low_fee,
      coins: request.outpoints?.length || 0,
    };
    this.logger.info('Starting channel splice', log);

    return new Promise((resolve, reject) => {
      let answered = false;
      let last: SpliceResult | undefined;

      const answer = (result: SpliceResult) => {
        if (answered) return;
        answered = true;
        clearTimeout(timer);
        resolve(result);
      };

      const fail = (error: Error) => {
        if (answered) return;
        answered = true;
        clearTimeout(timer);
        reject(error);
      };

      const timer = setTimeout(() => {
        this.logger.warn('Splice not agreed yet, answering anyway', {
          ...log,
          state: last?.state,
        });
        answer(
          last
            ? { ...last, timed_out: true }
            : mapSpliceUpdate({ state: 'preparing' }, true)
        );
      }, SPLICE_ANSWER_MS);

      const stream = client.SpliceChannel(request);

      stream.on('data', (update: any) => {
        last = mapSpliceUpdate(update);
        this.logger.info('Splice update', {
          channel_point: input.channel_point,
          state: last.state,
          txid: last.txid,
          new_channel_point: last.new_channel_point,
          confirmations: last.confirmations,
          reason: last.reason,
          reason_from_peer: last.reason_from_peer,
        });
        if (isDecisiveUpdate(last.state)) answer(last);
      });

      stream.on('error', (err: grpc.ServiceError) => {
        const error = asError(err);
        this.logger.error('Splice stream error', {
          ...log,
          state: last?.state,
          error: error.message,
        });
        if (last) {
          answer(last);
        } else {
          fail(error);
        }
      });

      stream.on('end', () => {
        this.logger.info('Splice stream ended', {
          channel_point: input.channel_point,
          state: last?.state,
        });
        if (last) {
          answer(last);
        } else {
          fail(new Error('The splice ended without any update'));
        }
      });
    });
  }

  private async tx(txid: string): Promise<MempoolTx | null> {
    const hit = this.txCache.get(txid);
    if (hit) return hit;
    const [tx] = await toWithError(
      this.mempoolService.getTransactionJson(txid)
    );
    if (tx && tx.status?.confirmed) this.txCache.set(txid, tx);
    return tx || null;
  }

  /** The transaction spending an output, if any. */
  private async spender(point: Outpoint): Promise<string | null> {
    const key = `${point.txid}:${point.vout}`;
    const hit = this.spendCache.get(key);
    if (hit) return hit;
    const [spend] = await toWithError(
      this.mempoolService.getOutspend(point.txid, point.vout)
    );
    if (!spend?.spent || !spend.txid) return null;
    const by = await this.tx(spend.txid);
    if (by?.status?.confirmed) this.spendCache.set(key, spend.txid);
    return spend.txid;
  }

  /**
   * Every splice of every channel that has had one, open or closed, walked
   * on chain from its first funding output (see spliceHistory.helpers).
   */
  async history(accountId: string): Promise<SpliceHistoryChannel[]> {
    const lnd = this.nodeService.getAuthenticatedLnd(accountId);
    const [{ channels: open }, [closedRes], [chainRes], [addrRes]] =
      await Promise.all([
        this.getStatus(accountId),
        toWithError(
          this.call<{ channels?: any[] }>(accountId, 'ClosedChannels', {})
        ),
        toWithError(getChainTransactions({ lnd }) as Promise<any>),
        toWithError(getChainAddresses({ lnd }) as Promise<any>),
      ]);
    // In this LND only the side that starts a splice adds or takes coins:
    // a splice with a wallet input or output was started here.
    const walletAddresses = new Set<string>(
      ((addrRes as any)?.addresses || []).map((a: any) => a.address)
    );

    // Splices the wallet took part in, by original short channel id.
    const labeled = new Map<string, Map<string, 'in' | 'out' | null>>();
    for (const t of (chainRes as any)?.transactions || []) {
      const label = parseSpliceLabel(t.description);
      if (!label) continue;
      const scid = chanIdToScid(label.chanId);
      if (!labeled.has(scid)) labeled.set(scid, new Map());
      labeled.get(scid)?.set(t.id, label.direction);
    }

    type Item = {
      channel_id: string;
      original: string;
      current: string;
      partner_public_key: string;
      peer_alias?: string;
      is_open: boolean;
      closing_txid?: string;
      capacity: number;
      pending?: {
        txid: string | null;
        new_channel_point: string | null;
        initiator: string;
      };
      last?: { txid: string | null; initiator: string };
    };
    const items: Item[] = [];
    for (const c of open) {
      if (
        c.original_channel_point === c.channel_point &&
        !c.pending_splice &&
        !labeled.has(c.original_id)
      ) {
        continue;
      }
      items.push({
        channel_id: c.original_id,
        original: c.original_channel_point,
        current: c.channel_point,
        partner_public_key: c.partner_public_key,
        peer_alias: c.peer_alias || undefined,
        is_open: true,
        capacity: c.capacity,
        pending: c.pending_splice
          ? {
              txid: c.pending_splice.txid,
              new_channel_point: c.pending_splice.new_channel_point,
              initiator: c.pending_splice.initiator,
            }
          : undefined,
        last: c.last_splice
          ? { txid: c.last_splice.txid, initiator: c.last_splice.initiator }
          : undefined,
      });
    }
    for (const c of (closedRes as any)?.channels || []) {
      const original = c.original_channel_point || '';
      if (!original || original === c.channel_point) continue;
      items.push({
        channel_id: chanIdToScid(String(c.chan_id || '')),
        original,
        current: c.channel_point,
        partner_public_key: c.remote_pubkey,
        is_open: false,
        closing_txid: c.closing_tx_hash || undefined,
        capacity: Number(c.capacity || 0),
      });
    }

    const result: SpliceHistoryChannel[] = [];
    for (const item of items) {
      const mine = labeled.get(item.channel_id) || new Map();
      const known = [
        parseOutpoint(item.is_open ? item.current : null),
        parseOutpoint(item.pending?.new_channel_point),
      ].filter(Boolean) as Outpoint[];
      const current = parseOutpoint(item.current);
      const ends = new Set(
        [
          ...mine.keys(),
          current?.txid,
          item.pending?.txid,
          item.closing_txid,
        ].filter(Boolean) as string[]
      );

      const splices: HistoryEntry[] = [];
      let point = parseOutpoint(item.original);
      const first = point ? await this.tx(point.txid) : null;
      let prev = first && point ? first.vout[point.vout] : undefined;
      const original_capacity = prev?.value;

      for (let i = 0; point && prev && i < 100; i++) {
        if (
          item.is_open &&
          current &&
          point.txid === current.txid &&
          point.vout === current.vout &&
          !item.pending
        ) {
          break;
        }
        const by = await this.spender(point);
        if (!by || by === item.closing_txid) break;
        const tx = await this.tx(by);
        if (!tx) break;

        let out = fundingOutput(
          tx,
          prev.scriptpubkey_type,
          known,
          () => undefined,
          new Set()
        );
        if (out?.approximate) {
          // Look for the output the next splice or the close spends.
          for (let vout = 0; vout < tx.vout.length; vout++) {
            if (tx.vout[vout].scriptpubkey_type !== prev.scriptpubkey_type)
              continue;
            const next = await this.spender({ txid: tx.txid, vout });
            if (next && ends.has(next)) {
              out = { vout, approximate: false };
              break;
            }
          }
        }
        const next = out ? tx.vout[out.vout] : undefined;
        const told =
          item.pending?.txid === tx.txid
            ? item.pending.initiator
            : item.last?.txid === tx.txid
              ? item.last.initiator
              : null;
        let initiator = told && told !== 'unknown' ? told : null;
        let inferred = false;
        if (!initiator && walletAddresses.size) {
          const ours = (a?: string) => !!a && walletAddresses.has(a);
          const walletSide =
            tx.vin.some(v => ours(v.prevout?.scriptpubkey_address)) ||
            tx.vout.some(
              (o, vout) => vout !== out?.vout && ours(o.scriptpubkey_address)
            );
          initiator = walletSide ? 'local' : 'remote';
          inferred = true;
        }
        splices.push(
          entryFor({
            tx,
            before: prev.value,
            after: next?.value ?? null,
            labelDirection: mine.get(tx.txid) ?? null,
            initiator,
            approximate: !!out?.approximate,
          })
        );
        splices[splices.length - 1].initiator_inferred = inferred;
        if (!out || !next) break;
        point = { txid: tx.txid, vout: out.vout };
        prev = next;
      }

      if (!splices.length) continue;
      result.push({
        channel_id: item.channel_id,
        original_channel_point: item.original,
        channel_point: item.current,
        partner_public_key: item.partner_public_key,
        peer_alias:
          item.peer_alias ||
          (() => {
            const peer = describePeer(item.partner_public_key);
            return peer.kind === 'private' ? undefined : peer.label;
          })(),
        is_open: item.is_open,
        closing_txid: item.closing_txid,
        capacity: item.capacity,
        original_capacity,
        splices: splices.map(s => ({
          ...s,
          time: s.time ?? undefined,
          block_height: s.block_height ?? undefined,
          capacity_before: s.capacity_before ?? undefined,
          capacity_after: s.capacity_after ?? undefined,
          amount: s.amount ?? undefined,
          fee: s.fee ?? undefined,
          vsize: s.vsize ?? undefined,
          initiator: s.initiator ?? undefined,
          initiator_inferred: !!s.initiator_inferred,
        })),
      });
    }

    const last = (c: SpliceHistoryChannel) =>
      c.splices[c.splices.length - 1]?.block_height ?? Number.MAX_SAFE_INTEGER;
    return result.sort((a, b) => last(b) - last(a));
  }

  /**
   * What LND knows of each splice transaction it still remembers (the
   * pending one and the last one of every open channel): peer, who started
   * it and how much each side put in or took out. By txid, cached 30 s.
   */
  async spliceDetails(
    accountId: string
  ): Promise<Map<string, SpliceTxDetails>> {
    const hit = this.detailsCache.get(accountId);
    if (hit && Date.now() - hit.at < 30 * 1000) return hit.map;
    const map = new Map<string, SpliceTxDetails>();
    const [status] = await toWithError(this.getStatus(accountId));
    for (const c of status?.channels || []) {
      const peer = describePeer(c.partner_public_key, c.peer_alias);
      const base = {
        partner_public_key: c.partner_public_key,
        peer_label: peer.label,
        peer_kind: peer.kind,
      };
      const last = c.last_splice;
      if (last?.txid) {
        map.set(last.txid, {
          ...base,
          initiator: last.initiator,
          local_delta: last.local_delta,
          remote_delta: last.remote_delta,
          state: last.outcome || 'locked',
        });
      }
      const pending = c.pending_splice;
      if (pending?.txid) {
        map.set(pending.txid, {
          ...base,
          initiator: pending.initiator,
          local_delta: pending.local_delta,
          remote_delta: pending.remote_delta,
          fee: pending.fee,
          our_fee: pending.our_fee,
          state: pending.state || 'pending',
          confirmations: pending.confirmations,
        });
      }
    }
    this.detailsCache.set(accountId, { at: Date.now(), map });
    return map;
  }

  /** The splice history, kept 5 minutes (it asks the explorer a lot). */
  async historyCached(accountId: string): Promise<SpliceHistoryChannel[]> {
    const hit = this.historyCache.get(accountId);
    if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.list;
    const list = await this.history(accountId);
    this.historyCache.set(accountId, { at: Date.now(), list });
    return list;
  }

  /**
   * Like spliceDetails, and for the splices LND no longer remembers, what
   * the chain says: the capacity change, given to the side that started it
   * (only the initiator adds or takes coins).
   */
  async spliceDetailsWithHistory(
    accountId: string,
    txids: string[]
  ): Promise<Map<string, SpliceTxDetails>> {
    const map = new Map(await this.spliceDetails(accountId));
    if (txids.every(id => map.has(id))) return map;
    const [history] = await toWithError(this.historyCached(accountId));
    for (const c of history || []) {
      const peer = describePeer(c.partner_public_key, c.peer_alias);
      for (const s of c.splices) {
        if (map.has(s.txid) || s.amount == null) continue;
        const local = s.initiator === 'local';
        map.set(s.txid, {
          partner_public_key: c.partner_public_key,
          peer_label: peer.label,
          peer_kind: peer.kind,
          initiator: s.initiator || 'unknown',
          local_delta: local ? s.amount : 0,
          remote_delta: local ? 0 : s.amount,
          fee: s.fee,
          state: s.confirmed ? 'confirmed' : 'pending',
          inferred: true,
        });
      }
    }
    return map;
  }
}
