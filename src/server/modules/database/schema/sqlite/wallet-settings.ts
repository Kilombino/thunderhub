import { sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

/** On-chain wallet settings (change address type...), one JSON row per node. */
export const walletSettings = sqliteTable('wallet_settings', {
  node_public_key: text('node_public_key').primaryKey(),
  data: text('data').notNull().default('{}'),
  updated_at: text('updated_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});
