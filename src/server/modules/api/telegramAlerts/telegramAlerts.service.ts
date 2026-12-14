import { Inject, Injectable } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { eq } from 'drizzle-orm';
import { getNode } from 'lightning';
import { DRIZZLE, DrizzleProvider } from '../../database/drizzle.provider';
import { FetchService } from '../../fetch/fetch.service';
import { NodeService } from '../../node/node.service';
import {
  AlertEvents,
  AlertLanguage,
  formatAlert,
  isBotToken,
  isChatId,
  parseEvents,
  testMessage,
  tokenHint,
} from './telegramAlerts.helpers';
import {
  TelegramAlertsConfig,
  TelegramAlertsInput,
} from './telegramAlerts.types';

type Row = {
  node_public_key: string;
  bot_token: string;
  chat_id: string;
  enabled: string;
  events: string;
  language: string;
};

const CACHE_MS = 60 * 1000;

@Injectable()
export class TelegramAlertsService {
  private cache = new Map<string, { row: Row | null; at: number }>();
  private aliases = new Map<string, string>();
  /** LND tells a chain transaction once unconfirmed and once confirmed. */
  private seen = new Set<string>();

  constructor(
    @Inject(DRIZZLE) private readonly drizzle: DrizzleProvider,
    private fetchService: FetchService,
    private nodeService: NodeService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger
  ) {}

  private async row(pubkey: string): Promise<Row | null> {
    if (!this.drizzle) return null;
    const hit = this.cache.get(pubkey);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.row;
    const { db, schema } = this.drizzle as any;
    const rows: Row[] = await db
      .select()
      .from(schema.telegramAlerts)
      .where(eq(schema.telegramAlerts.node_public_key, pubkey));
    const row = rows[0] || null;
    this.cache.set(pubkey, { row, at: Date.now() });
    return row;
  }

  private async pubkey(accountId: string): Promise<string> {
    const info = await this.nodeService.getWalletInfo(accountId);
    return info.public_key;
  }

  async getConfig(accountId: string): Promise<TelegramAlertsConfig> {
    const available = !!this.drizzle;
    const row = available ? await this.row(await this.pubkey(accountId)) : null;
    return {
      available,
      configured: !!row,
      enabled: row?.enabled === '1',
      token_hint: tokenHint(row?.bot_token) || undefined,
      chat_id: row?.chat_id,
      language: row?.language || 'es',
      events: parseEvents(row?.events),
    };
  }

  async save(
    accountId: string,
    input: TelegramAlertsInput
  ): Promise<TelegramAlertsConfig> {
    if (!this.drizzle) {
      throw new Error('Telegram alerts need a database (DB_SQLITE_PATH)');
    }
    const pubkey = await this.pubkey(accountId);
    const current = await this.row(pubkey);
    const token = input.bot_token?.trim() || current?.bot_token || '';
    if (!isBotToken(token)) throw new Error('Invalid Telegram bot token');
    if (!isChatId(input.chat_id)) throw new Error('Invalid Telegram chat id');
    const values = {
      bot_token: token,
      chat_id: input.chat_id.trim(),
      enabled: input.enabled ? '1' : '0',
      events: JSON.stringify(input.events),
      language: input.language === 'en' ? 'en' : 'es',
    };
    const { db, schema } = this.drizzle as any;
    await db
      .insert(schema.telegramAlerts)
      .values({ node_public_key: pubkey, ...values })
      .onConflictDoUpdate({
        target: schema.telegramAlerts.node_public_key,
        set: values,
      });
    this.cache.delete(pubkey);
    return this.getConfig(accountId);
  }

  async remove(accountId: string): Promise<boolean> {
    if (!this.drizzle) return false;
    const pubkey = await this.pubkey(accountId);
    const { db, schema } = this.drizzle as any;
    await db
      .delete(schema.telegramAlerts)
      .where(eq(schema.telegramAlerts.node_public_key, pubkey));
    this.cache.delete(pubkey);
    return true;
  }

  async test(accountId: string): Promise<boolean> {
    const row = await this.row(await this.pubkey(accountId));
    if (!row) throw new Error('Save the Telegram settings first');
    await this.send(row, testMessage(row.language as AlertLanguage));
    return true;
  }

  /** Called by the LND subscriptions for every event of a node. */
  async handle(pubkey: string, lnd: any, event: string, data: any) {
    try {
      const row = await this.row(pubkey);
      if (!row || row.enabled !== '1') return;
      if (event === 'chain_transaction') {
        const key = `${data?.id}:${data?.is_confirmed ? 1 : 0}`;
        if (this.seen.has(key)) return;
        this.seen.add(key);
        if (this.seen.size > 5000) this.seen.clear();
      }
      const events: AlertEvents = parseEvents(row.events);
      const lang = (row.language === 'en' ? 'en' : 'es') as AlertLanguage;
      const peers = [data?.destination, data?.partner_public_key].filter(
        Boolean
      ) as string[];
      for (const key of peers) await this.loadAlias(lnd, key);
      const alert = formatAlert(event, data, lang, key => this.alias(key));
      if (!alert || !events[alert.kind]) return;
      await this.send(row, alert.text);
    } catch (error: any) {
      this.logger.warn('Telegram alert not sent', {
        event,
        error: error?.message,
      });
    }
  }

  /**
   * A message of ThunderHub's own (not an LND event), under the splices
   * toggle: close-and-splice jobs tell each step this way.
   */
  async notify(
    pubkey: string,
    text: (lang: AlertLanguage) => string,
    kind: 'splices' | 'channel_close' = 'splices'
  ) {
    try {
      const row = await this.row(pubkey);
      if (!row || row.enabled !== '1') return;
      if (!parseEvents(row.events)[kind]) return;
      await this.send(row, text(row.language === 'en' ? 'en' : 'es'));
    } catch (error: any) {
      this.logger.warn('Telegram alert not sent', { error: error?.message });
    }
  }

  private alias(pubkey: string) {
    return this.aliases.get(pubkey) || pubkey.slice(0, 16);
  }

  private async loadAlias(lnd: any, pubkey: string) {
    if (!pubkey || this.aliases.has(pubkey)) return;
    try {
      const node: any = await getNode({
        lnd,
        public_key: pubkey,
        is_omitting_channels: true,
      });
      if (node?.alias) this.aliases.set(pubkey, node.alias);
    } catch {
      // private or unknown node: the key is shown instead
    }
  }

  /** The token is part of the URL: never log the URL or the request. */
  private async send(row: Row, text: string) {
    const response = await this.fetchService.fetchWithProxy(
      `https://api.telegram.org/bot${row.bot_token}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: row.chat_id,
          text,
          disable_web_page_preview: true,
        }),
      }
    );
    if (!response.ok) {
      let description = `HTTP ${response.status}`;
      try {
        description =
          ((await response.json()) as any)?.description || description;
      } catch {
        // keep the status
      }
      throw new Error(`Telegram refused the message: ${description}`);
    }
  }
}
