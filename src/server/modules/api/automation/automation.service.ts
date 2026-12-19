import { Inject, Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { and, desc, eq, gte } from 'drizzle-orm';
import {
  addPeer,
  closeChannel,
  createInvoice,
  getChainBalance,
  getChainFeeRate,
  getChannel,
  getChannels,
  getFeeRates,
  getForwards,
  getHeight,
  getNetworkGraph,
  getRouteToDestination,
  getWalletInfo,
  openChannel,
  payViaPaymentRequest,
  updateRoutingFees,
} from 'lightning';
import { DRIZZLE, DrizzleProvider } from '../../database/drizzle.provider';
import { NodeService } from '../../node/node.service';
import { AccountsService } from '../../accounts/accounts.service';
import { TelegramAlertsService } from '../telegramAlerts/telegramAlerts.service';
import { SpliceService } from '../splice/splice.service';
import { describePeer } from '../../../utils/peerLabels';
import {
  AutomationConfig,
  Candidate,
  CloseWatch,
  closeDecisions,
  dayStart,
  feeWithinBudget,
  FeeProposal,
  idleChannels,
  importSettings,
  nextRapidFire,
  openDecision,
  planRebalances,
  planTargetRebalances,
  TargetPlan,
  updateCloseWatch,
  waitingTargets,
  proposeFees,
  rankCandidates,
  sanitizeConfig,
} from './automation.helpers';
import {
  AutomationLogEntry,
  AutomationPreview,
  AutomationState,
} from './automation.types';

const DAY = 86400000;
const GRAPH_MS = 30 * 60 * 1000;
const CONFIG_MS = 60 * 1000;
/** Blocks are assumed this long apart to date a channel by its block. */
const BLOCK_MS = 10 * 60 * 1000;

export type Module = 'fees' | 'rebalance' | 'opens' | 'closes';
export const MODULES: Module[] = ['fees', 'rebalance', 'opens', 'closes'];

type LogRow = {
  id: number;
  node_public_key: string;
  at: string;
  module: string;
  action: string;
  target: string;
  detail: string;
  cost_sats: number;
  simulated: string;
  ok: string;
};

type Snapshot = {
  pubkey: string;
  /** The peer's fee (ppm) towards us on each channel, from the graph. */
  peerFees: Map<string, number>;
  channels: any[];
  feeRates: Map<string, { ppm: number; base_msat: number }>;
  aliases: Map<string, string>;
  graph: { nodes: any[]; channels: any[] };
  onchain: number;
  height: number;
};

/** Sats in a channel's outgoing (or incoming) HTLCs. */
const pendingSum = (channel: any, outgoing: boolean): number =>
  (channel.pending_payments || [])
    .filter((p: any) => !!p.is_outgoing === outgoing)
    .reduce((sum: number, p: any) => sum + (p.tokens || 0), 0);

/** Block height of a channel from its id (block x tx x output). */
const channelBlock = (id: string) => Number((id || '').split('x')[0]) || 0;

@Injectable()
export class AutomationService {
  private configs = new Map<string, { cfg: AutomationConfig; at: number }>();
  private graphs = new Map<string, { at: number; graph: Snapshot['graph'] }>();
  private lastRuns = new Map<string, Record<string, number>>();
  private running = new Set<string>();

  constructor(
    @Inject(DRIZZLE) private readonly drizzle: DrizzleProvider,
    private nodeService: NodeService,
    private accountsService: AccountsService,
    private telegram: TelegramAlertsService,
    private spliceService: SpliceService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  private get db() {
    return this.drizzle as any;
  }

  private lnd(accountId: string) {
    return this.nodeService.getAuthenticatedLnd(accountId) as any;
  }

  private async pubkey(accountId: string): Promise<string> {
    const info = await this.nodeService.getWalletInfo(accountId);
    return info.public_key;
  }

  // --- settings and log ----------------------------------------------------

  async config(pubkey: string): Promise<AutomationConfig> {
    const hit = this.configs.get(pubkey);
    if (hit && Date.now() - hit.at < CONFIG_MS) return hit.cfg;
    let raw: unknown = {};
    if (this.drizzle) {
      const { db, schema } = this.db;
      const rows = await db
        .select()
        .from(schema.automationConfig)
        .where(eq(schema.automationConfig.node_public_key, pubkey));
      try {
        raw = JSON.parse(rows[0]?.config || '{}');
      } catch {
        raw = {};
      }
    }
    const cfg = sanitizeConfig(raw);
    this.configs.set(pubkey, { cfg, at: Date.now() });
    return cfg;
  }

  async getState(accountId: string): Promise<AutomationState> {
    const pubkey = await this.pubkey(accountId);
    return {
      available: !!this.drizzle,
      config: JSON.stringify(await this.config(pubkey)),
      last_runs: JSON.stringify(this.lastRuns.get(pubkey) || {}),
    };
  }

  async save(accountId: string, json: string): Promise<AutomationState> {
    if (!this.drizzle) {
      throw new Error('Automation needs a database (DB_SQLITE_PATH)');
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      throw new Error('The automation settings are not valid JSON');
    }
    const pubkey = await this.pubkey(accountId);
    const before = await this.config(pubkey);
    const cfg = sanitizeConfig(parsed);
    const { db, schema } = this.db;
    const value = JSON.stringify(cfg);
    await db
      .insert(schema.automationConfig)
      .values({ node_public_key: pubkey, config: value })
      .onConflictDoUpdate({
        target: schema.automationConfig.node_public_key,
        set: { config: value },
      });
    this.configs.delete(pubkey);
    await this.record(pubkey, cfg.simulate, {
      module: 'settings',
      action: 'saved',
      detail: describeChanges(before, cfg),
    });
    return this.getState(accountId);
  }

  private async record(
    pubkey: string,
    simulated: boolean,
    entry: {
      module: string;
      action: string;
      target?: string;
      detail?: string;
      cost?: number;
      ok?: boolean;
    }
  ) {
    this.logger.info('Automation', {
      module: entry.module,
      action: entry.action,
      target: entry.target,
      detail: entry.detail,
      cost: entry.cost || 0,
      simulated,
      ok: entry.ok !== false,
    });
    if (!this.drizzle) return;
    const { db, schema } = this.db;
    await db.insert(schema.automationLog).values({
      node_public_key: pubkey,
      at: new Date().toISOString(),
      module: entry.module,
      action: entry.action,
      target: entry.target || '',
      detail: (entry.detail || '').slice(0, 2000),
      cost_sats: Math.round(entry.cost || 0),
      simulated: simulated ? '1' : '0',
      ok: entry.ok === false ? '0' : '1',
    });
  }

  private async rows(pubkey: string, since: number): Promise<LogRow[]> {
    if (!this.drizzle) return [];
    const { db, schema } = this.db;
    return db
      .select()
      .from(schema.automationLog)
      .where(
        and(
          eq(schema.automationLog.node_public_key, pubkey),
          gte(schema.automationLog.at, new Date(since).toISOString())
        )
      );
  }

  async getLog(
    accountId: string,
    limit: number
  ): Promise<AutomationLogEntry[]> {
    if (!this.drizzle) return [];
    const pubkey = await this.pubkey(accountId);
    const { db, schema } = this.db;
    const rows: LogRow[] = await db
      .select()
      .from(schema.automationLog)
      .where(eq(schema.automationLog.node_public_key, pubkey))
      .orderBy(desc(schema.automationLog.id))
      .limit(Math.min(Math.max(limit || 100, 1), 1000));
    return rows.map(row => ({
      id: row.id,
      at: row.at,
      module: row.module,
      action: row.action,
      target: row.target,
      detail: row.detail,
      cost_sats: row.cost_sats,
      simulated: row.simulated === '1',
      ok: row.ok === '1',
    }));
  }

  // --- reading the node ----------------------------------------------------

  private async graph(lnd: any, pubkey: string) {
    const hit = this.graphs.get(pubkey);
    if (hit && Date.now() - hit.at < GRAPH_MS) return hit.graph;
    const graph = await getNetworkGraph({ lnd });
    this.graphs.set(pubkey, { at: Date.now(), graph });
    return graph;
  }

  private async snapshot(lnd: any): Promise<Snapshot> {
    const [info, { channels }, fees, balance, height] = await Promise.all([
      getWalletInfo({ lnd }),
      getChannels({ lnd }),
      getFeeRates({ lnd }),
      getChainBalance({ lnd }),
      getHeight({ lnd }),
    ]);
    const graph = await this.graph(lnd, info.public_key);
    const aliases = new Map<string, string>(
      graph.nodes.map((n: any) => [n.public_key, n.alias])
    );
    const feeRates = new Map(
      fees.channels.map((f: any) => [
        f.id,
        { ppm: f.fee_rate, base_msat: Number(f.base_fee_mtokens) || 0 },
      ])
    );
    const peerFees = new Map<string, number>();
    for (const channel of graph.channels as any[]) {
      const theirs = (channel.policies || []).find(
        (p: any) => p.public_key && p.public_key !== info.public_key
      );
      if (theirs && typeof theirs.fee_rate === 'number')
        peerFees.set(channel.id, theirs.fee_rate);
    }
    return {
      pubkey: info.public_key,
      peerFees,
      channels,
      feeRates,
      aliases,
      graph,
      onchain: balance.chain_balance,
      height: height.current_block_height,
    };
  }

  private alias(snap: Snapshot, pubkey: string) {
    return describePeer(pubkey, snap.aliases.get(pubkey) || null).label;
  }

  private async lastForwards(lnd: any, days: number) {
    const before = new Date().toISOString();
    const after = new Date(Date.now() - days * DAY).toISOString();
    const forwards: any[] = [];
    let token: string | undefined;
    for (let page = 0; page < 50; page++) {
      const res: any = await getForwards(
        token ? { lnd, token } : { lnd, after, before, limit: 1000 }
      );
      forwards.push(...res.forwards);
      if (!res.next) break;
      token = res.next;
    }
    return forwards;
  }

  // --- what each module would do ------------------------------------------

  private feeProposals(
    snap: Snapshot,
    cfg: AutomationConfig,
    log: LogRow[]
  ): FeeProposal[] {
    const lastChange: Record<string, number> = {};
    for (const row of log) {
      if (
        row.module === 'fees' &&
        row.action === 'update' &&
        row.ok === '1' &&
        // Only real changes count: a simulation shows what would really
        // happen, and simulated runs must not hold back the preview.
        row.simulated === '0'
      ) {
        const at = Date.parse(row.at);
        lastChange[row.target] = Math.max(lastChange[row.target] || 0, at);
      }
    }
    return proposeFees(
      snap.channels.map(c => ({
        id: c.id,
        alias: this.alias(snap, c.partner_public_key),
        // charge-lnd's totals: balance, HTLCs in flight on each side and
        // the commitment fee on the side of who opened the channel.
        local:
          c.local_balance +
          pendingSum(c, true) +
          (c.is_partner_initiated ? 0 : c.commit_transaction_fee || 0),
        remote:
          c.remote_balance +
          pendingSum(c, false) +
          (c.is_partner_initiated ? c.commit_transaction_fee || 0 : 0),
        active: c.is_active,
        current_ppm: snap.feeRates.get(c.id)?.ppm ?? 0,
        current_base_msat: snap.feeRates.get(c.id)?.base_msat ?? 0,
      })),
      cfg.fees,
      lastChange,
      Date.now()
    );
  }

  private spentToday(log: LogRow[], simulate: boolean) {
    const start = dayStart(Date.now());
    return log
      .filter(
        row =>
          row.module === 'rebalance' &&
          row.ok === '1' &&
          (row.simulated === '1') === simulate &&
          Date.parse(row.at) >= start
      )
      .reduce((sum, row) => sum + row.cost_sats, 0);
  }

  private rebalancePlans(snap: Snapshot, cfg: AutomationConfig) {
    return planRebalances(
      snap.channels.map(c => ({
        id: c.id,
        alias: this.alias(snap, c.partner_public_key),
        partner_public_key: c.partner_public_key,
        local: c.local_balance,
        remote: c.remote_balance,
        active: c.is_active,
        fee_ppm: snap.feeRates.get(c.id)?.ppm ?? 0,
      })),
      cfg.rebalance
    );
  }

  /** LNDg-style plans: the chosen targets that need filling now. */
  private targetPlans(
    snap: Snapshot,
    cfg: AutomationConfig,
    log: LogRow[]
  ): TargetPlan[] {
    const attempts = log
      .filter(
        row =>
          row.module === 'rebalance' &&
          ['rebalance', 'no_route'].includes(row.action) &&
          (row.simulated === '1') === cfg.simulate
      )
      .map(row => ({
        target: row.target.split(' → ').pop() || row.target,
        at: Date.parse(row.at),
        ok: row.ok === '1' && row.action === 'rebalance',
      }));
    const waiting = waitingTargets(
      attempts,
      cfg.rebalance.wait_minutes,
      Date.now()
    );
    return planTargetRebalances(
      snap.channels.map(c => ({
        id: c.id,
        alias: this.alias(snap, c.partner_public_key),
        partner_public_key: c.partner_public_key,
        capacity: c.capacity,
        local: c.local_balance,
        remote: c.remote_balance,
        pending_out: pendingSum(c, true),
        pending_in: pendingSum(c, false),
        active: c.is_active,
        private: !!c.is_private,
        fee_ppm: snap.feeRates.get(c.id)?.ppm ?? 0,
        peer_fee_ppm: snap.peerFees.get(c.id) ?? 0,
      })),
      cfg.rebalance,
      waiting
    );
  }

  /** Every chosen target, and why it is or isn't filled now. */
  private targetStatus(
    snap: Snapshot,
    cfg: AutomationConfig,
    plans: TargetPlan[]
  ) {
    const planned = new Set(plans.map(p => p.to_id));
    return cfg.rebalance.targets.map(target => {
      const c = snap.channels.find(ch => ch.id === target.id);
      const inboundTarget =
        target.inbound_target_pct ?? cfg.rebalance.default_inbound_target_pct;
      if (!c) {
        return {
          id: target.id,
          alias: target.id,
          inbound_pct: 0,
          inbound_target_pct: inboundTarget,
          fee_ppm: 0,
          peer_fee_ppm: 0,
          max_cost_pct: target.max_cost_pct ?? cfg.rebalance.max_cost_pct,
          state: 'missing',
        };
      }
      const inbound = Math.floor(
        ((c.remote_balance + pendingSum(c, false)) * 100) / c.capacity
      );
      const fee = snap.feeRates.get(c.id)?.ppm ?? 0;
      const peerFee = snap.peerFees.get(c.id) ?? 0;
      const maxCost = target.max_cost_pct ?? cfg.rebalance.max_cost_pct;
      const rate = Math.min(
        cfg.rebalance.max_fee_ppm,
        Math.trunc(fee * (maxCost / 100))
      );
      const state = planned.has(c.id)
        ? 'plan'
        : !c.is_active
          ? 'inactive'
          : c.is_private && !cfg.rebalance.include_private
            ? 'private'
            : inbound < inboundTarget
              ? 'full'
              : rate <= 0 || rate <= peerFee
                ? 'fee'
                : 'waiting';
      return {
        id: c.id,
        alias: this.alias(snap, c.partner_public_key),
        inbound_pct: inbound,
        inbound_target_pct: inboundTarget,
        fee_ppm: fee,
        peer_fee_ppm: peerFee,
        max_cost_pct: maxCost,
        state,
      };
    });
  }

  private candidates(snap: Snapshot, cfg: AutomationConfig): Candidate[] {
    const peers = new Set(snap.channels.map(c => c.partner_public_key));
    return rankCandidates(
      snap.graph as any,
      snap.pubkey,
      peers,
      cfg.opens,
      Date.now()
    );
  }

  private opensCount(log: LogRow[], simulate: boolean, since: number) {
    return log.filter(
      row =>
        row.module === 'opens' &&
        row.action === 'open' &&
        row.ok === '1' &&
        (row.simulated === '1') === simulate &&
        Date.parse(row.at) >= since
    ).length;
  }

  async preview(accountId: string): Promise<AutomationPreview> {
    const lnd = this.lnd(accountId);
    const snap = await this.snapshot(lnd);
    const cfg = await this.config(snap.pubkey);
    const now = Date.now();
    const log = await this.rows(snap.pubkey, now - 30 * DAY);
    const forwards = await this.lastForwards(lnd, Math.max(30, cfg.idle.days));

    const spent = this.spentToday(log, cfg.simulate);
    const targetPlans =
      cfg.rebalance.strategy === 'targets'
        ? this.targetPlans(snap, cfg, log)
        : [];
    const rebalances =
      cfg.rebalance.strategy === 'targets'
        ? targetPlans.map(plan => ({
            from_id: plan.sources[0],
            from_alias:
              plan.source_aliases[0] +
              (plan.sources.length > 1 ? ` (+${plan.sources.length - 1})` : ''),
            to_id: plan.to_id,
            to_alias: plan.to_alias,
            amount: plan.amount,
            max_fee_ppm: plan.fee_ppm,
            max_fee: plan.max_fee_msat / 1000,
            fee_allowed: feeWithinBudget(
              plan.max_fee_msat / 1000,
              cfg.rebalance.daily_budget_sats,
              spent
            ),
            sources: plan.source_aliases,
            inbound_pct: plan.inbound_pct,
          }))
        : this.rebalancePlans(snap, cfg).map(plan => ({
            ...plan,
            fee_allowed: feeWithinBudget(
              plan.max_fee,
              cfg.rebalance.daily_budget_sats,
              spent
            ),
          }));
    const targets =
      cfg.rebalance.strategy === 'targets'
        ? this.targetStatus(snap, cfg, targetPlans)
        : [];

    const lastForward: Record<string, number> = {};
    for (const f of forwards) {
      const at = Date.parse(f.created_at);
      for (const id of [f.incoming_channel, f.outgoing_channel]) {
        lastForward[id] = Math.max(lastForward[id] || 0, at);
      }
    }
    const idle = idleChannels(
      snap.channels.map(c => ({
        id: c.id,
        alias: this.alias(snap, c.partner_public_key),
        local: c.local_balance,
        remote: c.remote_balance,
        opened_at: channelBlock(c.id)
          ? now - (snap.height - channelBlock(c.id)) * BLOCK_MS
          : null,
      })),
      lastForward,
      cfg.idle,
      now
    ).map(i => ({ ...i, last_forward: i.last_forward || undefined }));

    const [feeRate] = await Promise.allSettled([
      getChainFeeRate({ lnd, confirmation_target: 6 }),
    ]);
    const satPerVbyte =
      feeRate.status === 'fulfilled' ? feeRate.value.tokens_per_vbyte : null;
    const decision = openDecision({
      cfg: cfg.opens,
      onchain_confirmed: snap.onchain,
      opens_today: this.opensCount(log, cfg.simulate, dayStart(now)),
      opens_week: this.opensCount(log, cfg.simulate, now - 7 * DAY),
      sat_per_vbyte: satPerVbyte ?? Infinity,
    });

    const income = (days: number) =>
      Math.floor(
        forwards
          .filter(f => Date.parse(f.created_at) >= now - days * DAY)
          .reduce((sum, f) => sum + Number(f.fee_mtokens || 0), 0) / 1000
      );
    const real = log.filter(row => row.simulated === '0' && row.ok === '1');
    const cost = (rows: LogRow[], days: number) =>
      rows
        .filter(
          row =>
            row.module === 'rebalance' &&
            row.action === 'rebalance' &&
            Date.parse(row.at) >= now - days * DAY
        )
        .reduce((sum, row) => sum + row.cost_sats, 0);
    const count = (module: string, action: string, days: number) =>
      real.filter(
        row =>
          row.module === module &&
          row.action === action &&
          Date.parse(row.at) >= now - days * DAY
      ).length;

    const closes = cfg.closes.allowed.length
      ? await this.closePlan(accountId, lnd, snap, cfg, log)
      : [];

    return {
      closes,
      fees: this.feeProposals(snap, cfg, log),
      rebalances,
      targets,
      candidates: this.candidates(snap, cfg).map(c => ({
        ...c,
        updated_at: c.updated_at || undefined,
      })),
      idle,
      reserve: {
        onchain_confirmed: snap.onchain,
        reserve: cfg.opens.reserve_sats,
        free: Math.max(0, snap.onchain - cfg.opens.reserve_sats),
        sat_per_vbyte: satPerVbyte ?? undefined,
        open_decision: decision.reason,
      },
      summary: {
        income_7d: income(7),
        income_30d: income(30),
        rebalance_cost_7d: cost(real, 7),
        rebalance_cost_30d: cost(real, 30),
        rebalance_cost_today: this.spentToday(log, false),
        rebalances_30d: count('rebalance', 'rebalance', 30),
        fee_changes_7d: count('fees', 'update', 7),
        fee_changes_30d: count('fees', 'update', 30),
        opens_30d: count('opens', 'open', 30),
        simulated_cost_30d: cost(
          log.filter(row => row.simulated === '1' && row.ok === '1'),
          30
        ),
      },
    };
  }

  // --- running -------------------------------------------------------------

  /** Every minute: run the modules that are on and due, for every node. */
  @Interval(60 * 1000)
  async tick() {
    if (!this.drizzle) return;
    const accounts = this.accountsService.getAllAccounts() || {};
    for (const id of Object.keys(accounts)) {
      const account: any = (accounts as any)[id];
      if (!account || account.encrypted) continue;
      try {
        const pubkey = await this.pubkey(id);
        const cfg = await this.config(pubkey);
        if (cfg.closes.allowed.length) await this.refreshWatch(id, pubkey, cfg);
        const due = MODULES.filter(module => this.isDue(pubkey, module, cfg));
        for (const module of due) await this.run(id, module, false);
      } catch (error: any) {
        this.logger.warn('Automation tick failed', {
          account: id,
          error: error?.message,
        });
      }
    }
  }

  private isDue(pubkey: string, module: Module, cfg: AutomationConfig) {
    const every =
      module === 'fees'
        ? cfg.fees.enabled && cfg.fees.interval_hours * 3600 * 1000
        : module === 'rebalance'
          ? cfg.rebalance.enabled && cfg.rebalance.interval_minutes * 60 * 1000
          : module === 'opens'
            ? cfg.opens.mode === 'auto' &&
              cfg.opens.interval_hours * 3600 * 1000
            : cfg.closes.enabled && cfg.closes.interval_hours * 3600 * 1000;
    if (!every) return false;
    const last = this.lastRuns.get(pubkey)?.[module] || 0;
    return Date.now() - last >= every;
  }

  /**
   * Runs one module now. `manual` runs it even when switched off, but then
   * always as a simulation: only the scheduler acts for real.
   */
  async run(
    accountId: string,
    module: Module,
    manual: boolean
  ): Promise<AutomationLogEntry[]> {
    if (!MODULES.includes(module)) throw new Error('Unknown module');
    if (this.running.has(accountId)) {
      throw new Error('Automation is already running for this node');
    }
    this.running.add(accountId);
    const lnd = this.lnd(accountId);
    let pubkey = '';
    try {
      const snap = await this.snapshot(lnd);
      pubkey = snap.pubkey;
      const stored = await this.config(pubkey);
      const cfg: AutomationConfig = manual
        ? { ...stored, simulate: true }
        : stored;
      const startedAt = new Date().toISOString();
      this.lastRuns.set(pubkey, {
        ...(this.lastRuns.get(pubkey) || {}),
        [module]: Date.now(),
      });
      if (module === 'fees') await this.runFees(lnd, snap, cfg);
      if (module === 'rebalance') await this.runRebalance(lnd, snap, cfg);
      if (module === 'opens') await this.runOpens(lnd, snap, cfg);
      if (module === 'closes') await this.runCloses(accountId, lnd, snap, cfg);
      const rows = await this.rows(pubkey, Date.parse(startedAt));
      return rows
        .filter(row => row.at >= startedAt)
        .map(row => ({
          id: row.id,
          at: row.at,
          module: row.module,
          action: row.action,
          target: row.target,
          detail: row.detail,
          cost_sats: row.cost_sats,
          simulated: row.simulated === '1',
          ok: row.ok === '1',
        }));
    } catch (error: any) {
      if (pubkey) {
        await this.record(pubkey, true, {
          module,
          action: 'error',
          detail: error?.message || String(error),
          ok: false,
        });
      }
      throw error;
    } finally {
      this.running.delete(accountId);
    }
  }

  private async alert(pubkey: string, cfg: AutomationConfig, text: string) {
    const prefix = cfg.simulate ? '🧪 (simulación) ' : '🤖 ';
    await this.telegram.notify(pubkey, 'automation', prefix + text);
  }

  private async runFees(lnd: any, snap: Snapshot, cfg: AutomationConfig) {
    const log = await this.rows(snap.pubkey, Date.now() - 30 * DAY);
    const changes = this.feeProposals(snap, cfg, log).filter(p => p.change);
    let done = 0;
    for (const proposal of changes) {
      const detail = `${proposal.current_ppm} → ${proposal.proposed_ppm} ppm, base ${proposal.current_base_msat} → ${proposal.proposed_base_msat} msat (${Math.round(proposal.ratio * 100)} % local)`;
      if (cfg.simulate) {
        await this.record(snap.pubkey, true, {
          module: 'fees',
          action: 'update',
          target: proposal.id,
          detail: `${proposal.alias}: ${detail}`,
        });
        done++;
        continue;
      }
      try {
        await this.applyFee(lnd, snap, proposal, cfg);
        await this.record(snap.pubkey, false, {
          module: 'fees',
          action: 'update',
          target: proposal.id,
          detail: `${proposal.alias}: ${detail}`,
        });
        done++;
      } catch (error: any) {
        await this.record(snap.pubkey, false, {
          module: 'fees',
          action: 'update',
          target: proposal.id,
          detail: `${proposal.alias}: ${error?.message || error}`,
          ok: false,
        });
      }
    }
    await this.record(snap.pubkey, cfg.simulate, {
      module: 'fees',
      action: 'run',
      detail: `${done} of ${changes.length} channels ${cfg.simulate ? 'would be updated' : 'updated'}`,
    });
    if (done) {
      await this.alert(
        snap.pubkey,
        cfg,
        `Comisiones automáticas: ${done} canales actualizados.`
      );
    }
  }

  /**
   * UpdateChannelPolicy for one channel, keeping the parts of our policy
   * the rules don't set (time lock delta, min and max HTLC).
   */
  private async applyFee(
    lnd: any,
    snap: Snapshot,
    proposal: FeeProposal,
    cfg: AutomationConfig
  ) {
    const channel = snap.channels.find(c => c.id === proposal.id);
    if (!channel) throw new Error('Channel not found');
    const info: any = await getChannel({ lnd, id: proposal.id });
    const ours = (info.policies || []).find(
      (p: any) => p.public_key === snap.pubkey
    );
    if (!ours?.cltv_delta) throw new Error('Our policy is not known yet');
    const args: any = {
      lnd,
      transaction_id: channel.transaction_id,
      transaction_vout: channel.transaction_vout,
      fee_rate: proposal.proposed_ppm,
      base_fee_mtokens: String(proposal.proposed_base_msat),
      cltv_delta: ours.cltv_delta,
    };
    if (ours.max_htlc_mtokens) args.max_htlc_mtokens = ours.max_htlc_mtokens;
    if (ours.min_htlc_mtokens) args.min_htlc_mtokens = ours.min_htlc_mtokens;
    if (cfg.fees.inbound_discount_ppm) {
      args.inbound_rate_discount = cfg.fees.inbound_discount_ppm;
      args.inbound_base_discount_mtokens = '0';
    }
    await updateRoutingFees(args);
  }

  private async runRebalance(lnd: any, snap: Snapshot, cfg: AutomationConfig) {
    if (cfg.rebalance.strategy === 'targets') {
      return this.runTargetRebalance(lnd, snap, cfg);
    }
    const plans = this.rebalancePlans(snap, cfg);
    const log = await this.rows(snap.pubkey, dayStart(Date.now()));
    let spent = this.spentToday(log, cfg.simulate);
    let done = 0;
    for (const plan of plans) {
      const maxFee = feeWithinBudget(
        plan.max_fee,
        cfg.rebalance.daily_budget_sats,
        spent
      );
      const target = `${plan.from_id} → ${plan.to_id}`;
      const what = `${plan.amount} sats ${plan.from_alias} → ${plan.to_alias}`;
      if (maxFee <= 0) {
        await this.record(snap.pubkey, cfg.simulate, {
          module: 'rebalance',
          action: 'skipped',
          target,
          detail: `${what}: daily budget used`,
        });
        break;
      }
      // A route through the two channels, without paying: what it would cost.
      let routeFee: number | null = null;
      try {
        const { route }: any = await getRouteToDestination({
          lnd,
          destination: snap.pubkey,
          tokens: plan.amount,
          outgoing_channel: plan.from_id,
          incoming_peer: plan.to_public_key,
          max_fee: maxFee,
        });
        routeFee = route ? route.fee : null;
      } catch {
        routeFee = null;
      }
      if (routeFee === null) {
        await this.record(snap.pubkey, cfg.simulate, {
          module: 'rebalance',
          action: 'no_route',
          target,
          detail: `${what}: no route within ${maxFee} sats`,
          ok: false,
        });
        continue;
      }
      if (cfg.simulate) {
        await this.record(snap.pubkey, true, {
          module: 'rebalance',
          action: 'rebalance',
          target,
          detail: `${what}: route found, fee ${routeFee} sats (limit ${maxFee})`,
          cost: routeFee,
        });
        spent += routeFee;
        done++;
        continue;
      }
      try {
        const { request }: any = await createInvoice({
          lnd,
          tokens: plan.amount,
          description: 'ThunderHub automatic rebalance',
          expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        });
        const paid: any = await payViaPaymentRequest({
          lnd,
          request,
          outgoing_channel: plan.from_id,
          incoming_peer: plan.to_public_key,
          max_fee: maxFee,
          pathfinding_timeout: 60 * 1000,
        });
        const fee = Number(paid.fee || 0);
        spent += fee;
        done++;
        await this.record(snap.pubkey, false, {
          module: 'rebalance',
          action: 'rebalance',
          target,
          detail: `${what}: paid ${fee} sats`,
          cost: fee,
        });
      } catch (error: any) {
        await this.record(snap.pubkey, false, {
          module: 'rebalance',
          action: 'rebalance',
          target,
          detail: `${what}: ${JSON.stringify(error?.[1] || error?.message || error)}`,
          ok: false,
        });
      }
    }
    await this.record(snap.pubkey, cfg.simulate, {
      module: 'rebalance',
      action: 'run',
      detail: `${done} of ${plans.length} rebalances${cfg.simulate ? ' would go' : ''}, ${spent} sats ${cfg.simulate ? 'simulated' : 'spent'} today`,
    });
    if (done) {
      await this.alert(
        snap.pubkey,
        cfg,
        `Rebalanceo automático: ${done} hechos, ${spent} sats de comisión hoy.`
      );
    }
  }

  /**
   * LNDg's auto-rebalancer: one payment to ourselves per target that needs
   * it, leaving through any of the sources and coming back through the
   * target's peer, within the fee limit; with rapid fire, again 21 % bigger
   * after a success or half after a failure. Simulated: a route search per
   * source (no payment), logged with its fee.
   */
  private async runTargetRebalance(
    lnd: any,
    snap: Snapshot,
    cfg: AutomationConfig
  ) {
    // 3 days: enough history for the longest wait after failed rounds (12 h)
    const log = await this.rows(snap.pubkey, Date.now() - 3 * DAY);
    let spent = this.spentToday(log, cfg.simulate);
    const plans = this.targetPlans(snap, cfg, log);
    let done = 0;
    for (const plan of plans) {
      let amount = plan.amount;
      let feeMsat = plan.max_fee_msat;
      for (let attempt = 0; attempt < 10; attempt++) {
        const budget = feeWithinBudget(
          feeMsat / 1000,
          cfg.rebalance.daily_budget_sats,
          spent
        );
        const target = `${plan.sources.length} sources → ${plan.to_id}`;
        const what = `${amount} sats → ${plan.to_alias} (inbound ${plan.inbound_pct} %), limit ${plan.fee_ppm} ppm`;
        if (budget <= 0) {
          await this.record(snap.pubkey, cfg.simulate, {
            module: 'rebalance',
            action: 'skipped',
            target,
            detail: `${what}: daily budget used`,
          });
          break;
        }
        const limitMsat = Math.min(feeMsat, Math.floor(budget * 1000));
        let ok = false;
        let fee = 0;
        let via = '';
        let failure = '';
        if (cfg.simulate) {
          for (const [index, source] of plan.sources.slice(0, 10).entries()) {
            try {
              const { route }: any = await getRouteToDestination({
                lnd,
                destination: snap.pubkey,
                tokens: amount,
                outgoing_channel: source,
                incoming_peer: plan.to_public_key,
                max_fee_mtokens: String(limitMsat),
              });
              if (route) {
                ok = true;
                fee = route.fee;
                via = plan.source_aliases[index];
                break;
              }
            } catch {
              // no route through this source
            }
          }
          failure = 'no route';
        } else {
          try {
            const { request }: any = await createInvoice({
              lnd,
              tokens: amount,
              description: 'ThunderHub automatic rebalance',
              expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            });
            const paid: any = await payViaPaymentRequest({
              lnd,
              request,
              outgoing_channels: plan.sources,
              incoming_peer: plan.to_public_key,
              max_fee_mtokens: String(limitMsat),
              // As LNDg: multi-part allowed (LND's default of 16 parts)
              // and the attempt's time minus 5 seconds.
              max_paths: 16,
              pathfinding_timeout: Math.max(
                10000,
                cfg.rebalance.attempt_minutes * 60 * 1000 - 5000
              ),
            } as any);
            ok = true;
            fee = Number(paid.fee || 0);
            via = paid.hops?.[0]?.channel || '';
          } catch (error: any) {
            failure = JSON.stringify(error?.[1] || error?.message || error);
          }
        }
        await this.record(snap.pubkey, cfg.simulate, {
          module: 'rebalance',
          action: ok ? 'rebalance' : 'no_route',
          target,
          detail: ok
            ? `${what}: ${cfg.simulate ? 'route found' : 'paid'} via ${via}, fee ${fee} sats`
            : `${what}: ${failure}`,
          cost: ok ? fee : 0,
          ok,
        });
        if (ok) {
          spent += fee;
          done++;
        }
        // A simulation stops at the first attempt: the balances don't move.
        if (cfg.simulate || !cfg.rebalance.rapid_fire) break;
        const next = nextRapidFire(amount, ok);
        if (!next) break;
        feeMsat = Math.round((feeMsat * next) / amount);
        amount = next;
        if (ok) {
          // Stop once the target no longer needs it.
          const fresh = await this.snapshot(lnd);
          const still = this.targetPlans(fresh, cfg, []).find(
            p => p.to_id === plan.to_id
          );
          if (!still) break;
        }
      }
    }
    await this.record(snap.pubkey, cfg.simulate, {
      module: 'rebalance',
      action: 'run',
      detail: `${plans.length} targets to fill, ${done} ${cfg.simulate ? 'would go' : 'done'}, ${spent} sats ${cfg.simulate ? 'simulated' : 'spent'} today`,
    });
    if (done && !cfg.simulate) {
      await this.alert(
        snap.pubkey,
        cfg,
        `Rebalanceo automático: ${done} hechos, ${spent} sats de comisión hoy.`
      );
    }
  }

  async importFrom(
    accountId: string,
    chargeLnd?: string | null,
    lndg?: string | null
  ): Promise<{ state: AutomationState; notes: string[] }> {
    const pubkey = await this.pubkey(accountId);
    let lndgData = null;
    if (lndg && lndg.trim()) {
      try {
        lndgData = JSON.parse(lndg);
      } catch {
        throw new Error('The LNDg data is not valid JSON');
      }
    }
    const { config, notes } = importSettings(await this.config(pubkey), {
      charge_lnd: chargeLnd,
      lndg: lndgData,
    });
    const state = await this.save(accountId, JSON.stringify(config));
    await this.record(pubkey, config.simulate, {
      module: 'settings',
      action: 'import',
      detail: notes.join('; '),
    });
    return { state, notes };
  }

  // --- automatic closes ---------------------------------------------------

  private async loadWatch(pubkey: string): Promise<CloseWatch> {
    if (!this.drizzle) return {};
    const { db, schema } = this.db;
    const rows = await db
      .select()
      .from(schema.automationWatch)
      .where(eq(schema.automationWatch.node_public_key, pubkey));
    try {
      return JSON.parse(rows[0]?.data || '{}');
    } catch {
      return {};
    }
  }

  private async saveWatch(pubkey: string, watch: CloseWatch) {
    if (!this.drizzle) return;
    const { db, schema } = this.db;
    const data = JSON.stringify(watch);
    await db
      .insert(schema.automationWatch)
      .values({ node_public_key: pubkey, data })
      .onConflictDoUpdate({
        target: schema.automationWatch.node_public_key,
        set: { data },
      });
  }

  /** Starts or clears the offline and one-sided clocks of every channel. */
  private async refreshWatch(
    accountId: string,
    pubkey: string,
    cfg: AutomationConfig
  ): Promise<CloseWatch> {
    const { channels } = await getChannels({ lnd: this.lnd(accountId) });
    const before = await this.loadWatch(pubkey);
    const watch = updateCloseWatch(
      before,
      channels.map((c: any) => ({
        id: c.id,
        active: c.is_active,
        local: c.local_balance,
        remote: c.remote_balance,
      })),
      cfg.closes,
      Date.now()
    );
    if (JSON.stringify(watch) !== JSON.stringify(before))
      await this.saveWatch(pubkey, watch);
    return watch;
  }

  /** What the close rules decide for the opted-in channels right now. */
  private async closePlan(
    accountId: string,
    lnd: any,
    snap: Snapshot,
    cfg: AutomationConfig,
    log: LogRow[]
  ) {
    const now = Date.now();
    const watch = await this.refreshWatch(accountId, snap.pubkey, cfg);
    const days = Math.max(cfg.closes.no_forwards_days, cfg.closes.earned_days);
    const forwards = days ? await this.lastForwards(lnd, days) : [];
    const lastForward: Record<string, number> = {};
    const earned: Record<string, number> = {};
    for (const f of forwards) {
      const at = Date.parse(f.created_at);
      for (const id of [f.incoming_channel, f.outgoing_channel]) {
        lastForward[id] = Math.max(lastForward[id] || 0, at);
      }
      if (at >= now - cfg.closes.earned_days * DAY) {
        earned[f.outgoing_channel] =
          (earned[f.outgoing_channel] || 0) + Number(f.fee_mtokens || 0) / 1000;
      }
    }
    const splicing = new Set<string>();
    try {
      const status = await this.spliceService.getStatus(accountId);
      for (const c of status.channels) {
        const p = c.pending_splice;
        if (p && !p.dead && !(p.we_locked && p.peer_locked)) splicing.add(c.id);
      }
    } catch {
      // no splicing support: nothing pending
    }
    const closesThisWeek = log.filter(
      row =>
        row.module === 'closes' &&
        row.action === 'close' &&
        row.ok === '1' &&
        (row.simulated === '1') === cfg.simulate &&
        Date.parse(row.at) >= now - 7 * DAY
    ).length;
    return closeDecisions({
      channels: snap.channels.map(c => ({
        id: c.id,
        alias: this.alias(snap, c.partner_public_key),
        partner_public_key: c.partner_public_key,
        local: c.local_balance,
        remote: c.remote_balance,
        active: c.is_active,
        opened_at: channelBlock(c.id)
          ? now - (snap.height - channelBlock(c.id)) * BLOCK_MS
          : null,
        pending_htlcs: (c.pending_payments || []).length,
        pending_splice: splicing.has(c.id),
      })),
      cfg: cfg.closes,
      watch,
      lastForward,
      earned,
      rebalanceTargets: cfg.rebalance.targets.map(t => t.id),
      closesThisWeek,
      now,
    });
  }

  /**
   * Cooperative closes of opted-in channels the rules pick, at most
   * max_sat_per_vbyte, never forced; offline peers and the last channel to
   * a rebalance target only get an alert (at most once a day). Real closes
   * need the explicit confirmation and are told before and after.
   */
  private async runCloses(
    accountId: string,
    lnd: any,
    snap: Snapshot,
    cfg: AutomationConfig
  ) {
    const now = Date.now();
    const log = await this.rows(snap.pubkey, now - 7 * DAY);
    const decisions = await this.closePlan(accountId, lnd, snap, cfg, log);
    let closed = 0;
    for (const d of decisions) {
      const why = `${d.alias}: ${d.criteria.join(', ') || '—'}`;
      if (d.decision === 'skip') continue;
      if (d.decision === 'alert') {
        const recent = log.some(
          row =>
            row.module === 'closes' &&
            row.action === 'alert' &&
            row.target === d.id &&
            Date.parse(row.at) >= now - DAY
        );
        if (recent) continue;
        await this.record(snap.pubkey, cfg.simulate, {
          module: 'closes',
          action: 'alert',
          target: d.id,
          detail: `${why} (${d.reason}): not closed, check it`,
        });
        await this.alert(
          snap.pubkey,
          cfg,
          d.reason === 'offline'
            ? `Canal con ${d.alias}: el otro nodo lleva días desconectado. No se cierra solo (sería forzado): míralo tú.`
            : `Canal con ${d.alias}: cumple los criterios de cierre pero es el último canal con un destino de rebalanceo. No se cierra: míralo tú.`
        );
        continue;
      }
      const channel = snap.channels.find(c => c.id === d.id);
      if (!channel) continue;
      let rate: number | null = null;
      try {
        const { tokens_per_vbyte } = await getChainFeeRate({
          lnd,
          confirmation_target: 6,
        });
        // LND's cooperative close takes whole sat/vB, at least 1; a close
        // isn't urgent, so round the estimate down.
        rate = Math.max(1, Math.floor(tokens_per_vbyte));
      } catch {
        rate = null;
      }
      if (rate === null || rate > cfg.closes.max_sat_per_vbyte) {
        await this.record(snap.pubkey, cfg.simulate, {
          module: 'closes',
          action: 'skipped',
          target: d.id,
          detail: `${why}: fee ${rate ?? '?'} sat/vB above ${cfg.closes.max_sat_per_vbyte}`,
        });
        continue;
      }
      const feeEstimate = rate * 200;
      if (cfg.simulate) {
        await this.record(snap.pubkey, true, {
          module: 'closes',
          action: 'close',
          target: d.id,
          detail: `${why}: cooperative close at ${rate} sat/vB`,
          cost: feeEstimate,
        });
        closed++;
        continue;
      }
      if (!cfg.closes.confirm_auto) {
        await this.record(snap.pubkey, false, {
          module: 'closes',
          action: 'skipped',
          target: d.id,
          detail: `${why}: automatic closes not confirmed`,
        });
        continue;
      }
      await this.alert(
        snap.pubkey,
        cfg,
        `Cerrando (cooperativo) el canal con ${d.alias} a ${rate} sat/vB: ${d.criteria.join(', ')}.`
      );
      try {
        const res: any = await closeChannel({
          lnd,
          transaction_id: channel.transaction_id,
          transaction_vout: channel.transaction_vout,
          tokens_per_vbyte: rate,
          is_force_close: false,
        } as any);
        closed++;
        await this.record(snap.pubkey, false, {
          module: 'closes',
          action: 'close',
          target: d.id,
          detail: `${why}: cooperative close at ${rate} sat/vB, ${res.transaction_id}`,
          cost: feeEstimate,
        });
        await this.alert(
          snap.pubkey,
          cfg,
          `Canal con ${d.alias} cerrado (cooperativo): ${res.transaction_id}.`
        );
      } catch (error: any) {
        await this.record(snap.pubkey, false, {
          module: 'closes',
          action: 'close',
          target: d.id,
          detail: `${why}: ${JSON.stringify(error?.[1] || error?.message || error)}`,
          ok: false,
        });
      }
    }
    await this.record(snap.pubkey, cfg.simulate, {
      module: 'closes',
      action: 'run',
      detail: `${decisions.length} opted-in channels, ${closed} ${cfg.simulate ? 'would close' : 'closed'}`,
    });
  }

  private async runOpens(lnd: any, snap: Snapshot, cfg: AutomationConfig) {
    const now = Date.now();
    const log = await this.rows(snap.pubkey, now - 7 * DAY);
    const { tokens_per_vbyte } = await getChainFeeRate({
      lnd,
      confirmation_target: 6,
    });
    const candidates = this.candidates(snap, cfg);
    const best = candidates[0];
    // A manual run (always simulated) shows what auto mode would do.
    const decision = openDecision({
      cfg: cfg.simulate
        ? { ...cfg.opens, mode: 'auto', confirm_auto: true }
        : cfg.opens,
      onchain_confirmed: snap.onchain,
      opens_today: this.opensCount(log, cfg.simulate, dayStart(now)),
      opens_week: this.opensCount(log, cfg.simulate, now - 7 * DAY),
      sat_per_vbyte: tokens_per_vbyte,
    });
    if (!best) {
      await this.record(snap.pubkey, cfg.simulate, {
        module: 'opens',
        action: 'skipped',
        detail: 'no candidate',
      });
      return;
    }
    const what = `${decision.amount} sats to ${best.alias} (score ${best.score}) at ${tokens_per_vbyte} sat/vB`;
    if (!decision.ok) {
      await this.record(snap.pubkey, cfg.simulate, {
        module: 'opens',
        action: 'skipped',
        target: best.public_key,
        detail: `${what}: ${decision.reason}`,
      });
      return;
    }
    if (cfg.simulate) {
      await this.record(snap.pubkey, true, {
        module: 'opens',
        action: 'open',
        target: best.public_key,
        detail: what,
        cost: Math.ceil(tokens_per_vbyte * 155),
      });
      await this.alert(snap.pubkey, cfg, `Abriría un canal de ${what}.`);
      return;
    }
    try {
      const node = snap.graph.nodes.find(
        (n: any) => n.public_key === best.public_key
      );
      await addPeer({
        lnd,
        public_key: best.public_key,
        socket: node?.sockets?.[0],
      }).catch(() => undefined);
      const opened: any = await openChannel({
        lnd,
        partner_public_key: best.public_key,
        local_tokens: decision.amount,
        chain_fee_tokens_per_vbyte: tokens_per_vbyte,
        partner_socket: node?.sockets?.[0],
      });
      await this.record(snap.pubkey, false, {
        module: 'opens',
        action: 'open',
        target: best.public_key,
        detail: `${what}: ${opened.transaction_id}`,
        cost: Math.ceil(tokens_per_vbyte * 155),
      });
      await this.alert(snap.pubkey, cfg, `Canal abierto: ${what}.`);
    } catch (error: any) {
      await this.record(snap.pubkey, false, {
        module: 'opens',
        action: 'open',
        target: best.public_key,
        detail: `${what}: ${JSON.stringify(error?.[1] || error?.message || error)}`,
        ok: false,
      });
    }
  }
}

/** A short text of what changed in the settings, for the log. */
export const describeChanges = (
  before: AutomationConfig,
  after: AutomationConfig
): string => {
  const parts: string[] = [];
  if (before.simulate !== after.simulate)
    parts.push(after.simulate ? 'simulation on' : 'simulation OFF');
  if (before.fees.enabled !== after.fees.enabled)
    parts.push(`fees ${after.fees.enabled ? 'on' : 'off'}`);
  if (before.rebalance.enabled !== after.rebalance.enabled)
    parts.push(`rebalance ${after.rebalance.enabled ? 'on' : 'off'}`);
  if (before.opens.mode !== after.opens.mode)
    parts.push(`opens ${after.opens.mode}`);
  if (before.opens.confirm_auto !== after.opens.confirm_auto)
    parts.push(
      `auto opens ${after.opens.confirm_auto ? 'confirmed' : 'not confirmed'}`
    );
  return parts.join(', ') || 'parameters';
};
