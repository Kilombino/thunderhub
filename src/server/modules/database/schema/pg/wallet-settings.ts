import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/** On-chain wallet settings (change address type...), one JSON row per node. */
export const walletSettings = pgTable('wallet_settings', {
  node_public_key: text('node_public_key').primaryKey(),
  data: text('data').notNull().default('{}'),
  updated_at: timestamp('updated_at', { precision: 6, mode: 'string' })
    .notNull()
    .defaultNow(),
});
