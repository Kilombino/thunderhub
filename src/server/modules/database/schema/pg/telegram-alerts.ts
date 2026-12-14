import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Telegram alerts set up from Settings, one row per node. The bot token is
 * kept here and never sent back to the browser.
 */
export const telegramAlerts = pgTable('telegram_alerts', {
  node_public_key: text('node_public_key').primaryKey(),
  bot_token: text('bot_token').notNull(),
  chat_id: text('chat_id').notNull(),
  enabled: text('enabled').notNull().default('1'),
  events: text('events').notNull().default('{}'),
  language: text('language').notNull().default('es'),
  updated_at: timestamp('updated_at', { precision: 6, mode: 'string' })
    .notNull()
    .defaultNow(),
});
