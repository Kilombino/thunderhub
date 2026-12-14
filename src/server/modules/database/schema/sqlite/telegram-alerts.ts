import { sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

/**
 * Telegram alerts set up from Settings, one row per node. The bot token is
 * kept here and never sent back to the browser.
 */
export const telegramAlerts = sqliteTable('telegram_alerts', {
  node_public_key: text('node_public_key').primaryKey(),
  bot_token: text('bot_token').notNull(),
  chat_id: text('chat_id').notNull(),
  enabled: text('enabled').notNull().default('1'),
  events: text('events').notNull().default('{}'),
  language: text('language').notNull().default('es'),
  updated_at: text('updated_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});
