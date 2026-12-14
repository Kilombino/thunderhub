import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { and, eq, inArray } from 'drizzle-orm';
import { getUtxos } from 'lightning';
import { DRIZZLE, DrizzleProvider } from '../../database/drizzle.provider';
import { NodeService } from '../../node/node.service';
import { SpliceService } from '../splice/splice.service';
import { TelegramAlertsService } from '../telegramAlerts/telegramAlerts.service';
import { describePeer } from '../../../utils/peerLabels';
import { toWithError } from '../../../utils/async';
import { ACTIVE, Decision, decide, Facts, Job } from './closeSplice.helpers';
import { CloseAndSpliceInput, CloseSpliceJob } from './closeSplice.types';

const TICK_MS = 60 * 1000;

type Row = Job &
  CloseSpliceJob & {
    node_public_key: string;
    account_id: string;
    splice_sat_per_vbyte?: number | null;
    splice_target_conf?: number | null;
  };

const sats = (n: number | null | undefined, lang: 'es' | 'en') =>
  `${Math.round(n || 0).toLocaleString(lang === 'es' ? 'es-ES' : 'en-US')} sats`;

/**
 * Runs "close and put it into another channel" jobs: once the cooperative
 * close output has a confirmation, splices exactly that coin (coin control,
 * use_max) into the chosen channel, retrying while the channel can not
 * splice. Never spends any other coin of the wallet.
 */
@Injectable()
export class CloseSpliceService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    @Inject(DRIZZLE) private readonly drizzle: DrizzleProvider,
    private nodeService: NodeService,
    private spliceService: SpliceService,
    private telegram: TelegramAlertsService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  onModuleInit() {
    if (!this.drizzle) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
    setTimeout(() => this.tick(), 10 * 1000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private get db() {
    if (!this.drizzle) {
      throw new Error('Close and splice needs the database (DB_SQLITE_PATH)');
    }
    return this.drizzle as any;
  }

  private async pubkey(accountId: string) {
    return (await this.nodeService.getWalletInfo(accountId)).public_key;
  }

  async list(accountId: string): Promise<CloseSpliceJob[]> {
    if (!this.drizzle) return [];
    const { db, schema } = this.db;
    const pubkey = await this.pubkey(accountId);
    const rows = await db
      .select()
      .from(schema.closeSpliceJobs)
      .where(eq(schema.closeSpliceJobs.node_public_key, pubkey));
    return rows.sort((a: Row, b: Row) =>
      b.created_at.localeCompare(a.created_at)
    );
  }

  async cancel(accountId: string, id: string): Promise<boolean> {
    const { db, schema } = this.db;
    const pubkey = await this.pubkey(accountId);
    const t = schema.closeSpliceJobs;
    const rows: Row[] = await db
      .select()
      .from(t)
      .where(and(eq(t.id, id), eq(t.node_public_key, pubkey)));
    const job = rows[0];
    if (!job) throw new Error('Job not found');
    // Once the splice is signed it can not be called back.
    if (!['closing', 'ready', 'waiting_target'].includes(job.status)) {
      throw new Error(`The job can not be cancelled now (${job.status})`);
    }
    await this.update(job.id, { status: 'cancelled', detail: 'by_user' });
    return true;
  }

  /** Closes cooperatively and keeps the job that splices the output later. */
  async create(
    accountId: string,
    input: CloseAndSpliceInput
  ): Promise<CloseSpliceJob> {
    const { db, schema } = this.db;
    const pubkey = await this.pubkey(accountId);
    const { channels } = await this.spliceService.getStatus(accountId);
    const closing = channels.find(
      c => c.id === input.channel_id || c.original_id === input.channel_id
    );
    if (!closing) throw new Error('Channel to close not found');
    const target = channels.find(
      c =>
        c.channel_point === input.target_channel_point ||
        c.original_channel_point === input.target_channel_point
    );
    if (!target) throw new Error('Target channel not found');
    if (target.original_channel_point === closing.original_channel_point) {
      throw new Error('The target must be another channel');
    }
    if (target.splice_status === 'peer_unsupported') {
      throw new Error('The target peer does not support splicing');
    }

    const closePeer = describePeer(
      closing.partner_public_key,
      closing.peer_alias
    );
    const targetPeer = describePeer(
      target.partner_public_key,
      target.peer_alias
    );

    // The job is kept before closing, so a crash in between leaves a trace.
    const [row] = await db
      .insert(schema.closeSpliceJobs)
      .values({
        node_public_key: pubkey,
        account_id: accountId,
        close_channel_id: input.channel_id,
        close_peer_key: closing.partner_public_key,
        close_peer_label: closePeer.label,
        target_channel_point: target.original_channel_point,
        target_peer_key: target.partner_public_key,
        target_peer_label: targetPeer.label,
        splice_sat_per_vbyte: input.splice_sat_per_vbyte || null,
        splice_target_conf: input.splice_target_conf || null,
        status: 'closing',
        detail: 'close_requested',
      })
      .returning();

    try {
      const info = await this.nodeService.closeChannel(accountId, {
        id: input.channel_id,
        is_force_close: false,
        ...(input.close_tokens_per_vbyte
          ? { tokens_per_vbyte: input.close_tokens_per_vbyte }
          : {}),
        ...(input.close_target_confirmations
          ? { target_confirmations: input.close_target_confirmations }
          : {}),
      } as any);
      await this.update(row.id, {
        closing_txid: info.transaction_id,
        detail: 'waiting_close_tx',
      });
      this.logger.info('Close and splice: close sent', {
        job: row.id,
        closing_txid: info.transaction_id,
      });
      this.telegram.notify(pubkey, lang =>
        lang === 'es'
          ? `🔒 Cierre cooperativo con ${closePeer.label} enviado: lo que vuelva irá a tu canal con ${targetPeer.label} (splice-in) en cuanto tenga 1 confirmación.`
          : `🔒 Cooperative close with ${closePeer.label} sent: what comes back goes into your channel with ${targetPeer.label} (splice-in) after 1 confirmation.`
      );
    } catch (error: any) {
      await this.update(row.id, {
        status: 'failed',
        detail: `close_failed: ${error?.message || error}`.slice(0, 300),
      });
      throw error;
    }
    setTimeout(() => this.tick(), 5 * 1000);
    return { ...row, ...(await this.get(row.id)) };
  }

  private async get(id: string): Promise<Row | undefined> {
    const { db, schema } = this.db;
    const rows: Row[] = await db
      .select()
      .from(schema.closeSpliceJobs)
      .where(eq(schema.closeSpliceJobs.id, id));
    return rows[0];
  }

  private async update(id: string, values: Partial<Row>) {
    const { db, schema } = this.db;
    await db
      .update(schema.closeSpliceJobs)
      .set({ ...values, updated_at: new Date().toISOString() })
      .where(eq(schema.closeSpliceJobs.id, id));
  }

  /** One pass over every active job. */
  async tick() {
    if (this.running || !this.drizzle) return;
    this.running = true;
    try {
      const { db, schema } = this.db;
      const jobs: Row[] = await db
        .select()
        .from(schema.closeSpliceJobs)
        .where(inArray(schema.closeSpliceJobs.status, ACTIVE));
      for (const job of jobs) {
        const [, error] = await toWithError(this.step(job));
        if (error) {
          this.logger.warn('Close and splice job step failed', {
            job: job.id,
            error: (error as any)?.message || String(error),
          });
        }
      }
    } finally {
      this.running = false;
    }
  }

  /** What LND says now about the close output and the target channel. */
  private async facts(job: Row): Promise<Facts> {
    const lnd = this.nodeService.getAuthenticatedLnd(job.account_id);
    const facts: Facts = {};
    if (job.closing_txid) {
      const { utxos } = (await getUtxos({ lnd })) as any;
      const mine = (utxos || [])
        .filter((u: any) => u.transaction_id === job.closing_txid)
        .sort((a: any, b: any) => b.tokens - a.tokens)[0];
      if (mine) {
        facts.closeOutput = {
          outpoint: `${mine.transaction_id}:${mine.transaction_vout}`,
          tokens: mine.tokens,
          confirmations: mine.confirmation_count || 0,
        };
      }
    }
    const { channels } = await this.spliceService.getStatus(job.account_id);
    const t = channels.find(
      c => c.original_channel_point === job.target_channel_point
    );
    facts.target = t
      ? {
          can_splice: t.can_splice,
          splice_status: t.splice_status,
          pending_txid: t.pending_splice?.txid,
          pending_state: t.pending_splice?.state,
          last_txid: t.last_splice?.txid,
          last_outcome: t.last_splice?.outcome,
        }
      : null;
    return facts;
  }

  private async step(job: Row) {
    // Without the closing txid (a crash right after closing) there is
    // nothing safe to follow: say so instead of guessing a coin.
    if (job.status === 'closing' && !job.closing_txid) {
      const age = Date.now() - new Date(job.created_at).getTime();
      if (age > 10 * 60 * 1000) {
        await this.update(job.id, { status: 'failed', detail: 'no_close_tx' });
      }
      return;
    }
    const facts = await this.facts(job);
    const decision = decide(job, facts);
    if (!decision) return;
    await this.apply(job, facts, decision);
  }

  private async apply(job: Row, facts: Facts, d: Decision) {
    const amount = facts.closeOutput?.tokens ?? job.close_amount ?? null;
    const changes: Partial<Row> = { status: d.status, detail: d.detail };
    if (d.close_output) changes.close_output = d.close_output;
    if (d.splice_txid) changes.splice_txid = d.splice_txid;
    if (facts.closeOutput) changes.close_amount = facts.closeOutput.tokens;

    const firstConfirmed =
      job.status === 'closing' && d.status !== 'closing' && !!d.close_output;
    if (firstConfirmed) {
      this.telegram.notify(job.node_public_key, lang =>
        lang === 'es'
          ? `✅ Cierre con ${job.close_peer_label} confirmado: ${sats(amount, lang)} listos para meter en el canal con ${job.target_peer_label}.`
          : `✅ Close with ${job.close_peer_label} confirmed: ${sats(amount, lang)} ready to go into the channel with ${job.target_peer_label}.`
      );
    }

    if (!d.splice || !d.close_output) {
      const finished = d.status !== job.status;
      await this.update(job.id, changes);
      if (finished && d.status === 'done') {
        this.telegram.notify(job.node_public_key, lang =>
          lang === 'es'
            ? `🔀 Splice-in bloqueado: ${sats(amount, lang)} ya están en tu canal con ${job.target_peer_label}.`
            : `🔀 Splice-in locked: ${sats(amount, lang)} are now in your channel with ${job.target_peer_label}.`
        );
      }
      if (finished && d.status === 'failed') {
        this.telegram.notify(job.node_public_key, lang =>
          lang === 'es'
            ? `⚠️ No se pudo meter lo del cierre con ${job.close_peer_label} en el canal con ${job.target_peer_label} (${d.detail}). Las monedas siguen en tu cartera.`
            : `⚠️ Could not put the close with ${job.close_peer_label} into the channel with ${job.target_peer_label} (${d.detail}). The coins stay in your wallet.`
        );
      }
      return;
    }

    // Splice exactly the close output: use_max with that single outpoint.
    await this.update(job.id, {
      ...changes,
      status: 'splicing',
      attempts: job.attempts + 1,
    });
    const { channels } = await this.spliceService.getStatus(job.account_id);
    const target = channels.find(
      c => c.original_channel_point === job.target_channel_point
    );
    if (!target) {
      await this.update(job.id, { status: 'failed', detail: 'target_closed' });
      return;
    }
    const [result, error] = await toWithError(
      this.spliceService.splice(
        job.account_id,
        {
          channel_point: target.channel_point,
          direction: 'in',
          use_max: true,
          ...(job.splice_sat_per_vbyte
            ? { sat_per_vbyte: job.splice_sat_per_vbyte }
            : { target_conf: job.splice_target_conf || 6 }),
        } as any,
        [d.close_output]
      )
    );
    if (error || !result || result.state === 'aborted') {
      const reason =
        (result as any)?.reason || (error as any)?.message || 'aborted';
      await this.update(job.id, {
        status: 'waiting_target',
        detail: `retry: ${reason}`.slice(0, 300),
      });
      return;
    }
    await this.update(job.id, {
      status: result.txid ? 'spliced' : 'splicing',
      detail: result.state,
      splice_txid: result.txid || null,
    });
    if (result.txid) {
      this.telegram.notify(job.node_public_key, lang =>
        lang === 'es'
          ? `🔀 Splice-in enviado: ${sats(amount, lang)} del cierre con ${job.close_peer_label} entran en tu canal con ${job.target_peer_label}.`
          : `🔀 Splice-in sent: ${sats(amount, lang)} from the close with ${job.close_peer_label} go into your channel with ${job.target_peer_label}.`
      );
    }
  }
}
