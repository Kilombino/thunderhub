import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

/**
 * "Close and put it into another channel" jobs: a cooperative close whose
 * output is spliced into another channel once it confirms. Kept here so a
 * restart picks them up again.
 */
export const closeSpliceJobs = sqliteTable('close_splice_jobs', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  node_public_key: text('node_public_key').notNull(),
  account_id: text('account_id').notNull(),
  close_channel_id: text('close_channel_id').notNull(),
  close_peer_key: text('close_peer_key').notNull(),
  close_peer_label: text('close_peer_label'),
  closing_txid: text('closing_txid'),
  close_output: text('close_output'),
  close_amount: integer('close_amount'),
  target_channel_point: text('target_channel_point').notNull(),
  target_peer_key: text('target_peer_key').notNull(),
  target_peer_label: text('target_peer_label'),
  splice_sat_per_vbyte: integer('splice_sat_per_vbyte'),
  splice_target_conf: integer('splice_target_conf'),
  status: text('status').notNull(),
  detail: text('detail'),
  splice_txid: text('splice_txid'),
  attempts: integer('attempts').notNull().default(0),
  created_at: text('created_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  updated_at: text('updated_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});
