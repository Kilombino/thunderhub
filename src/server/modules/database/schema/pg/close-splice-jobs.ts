import { pgTable, text, integer, timestamp, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/** See the SQLite schema: close-and-splice jobs that survive restarts. */
export const closeSpliceJobs = pgTable('close_splice_jobs', {
  id: uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`),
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
  created_at: timestamp('created_at', { precision: 6, mode: 'string' })
    .notNull()
    .defaultNow(),
  updated_at: timestamp('updated_at', { precision: 6, mode: 'string' })
    .notNull()
    .defaultNow(),
});
