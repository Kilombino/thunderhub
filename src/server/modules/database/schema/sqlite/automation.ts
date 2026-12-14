import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

/** Automation settings, one JSON row per node. Everything off by default. */
export const automationConfig = sqliteTable('automation_config', {
  node_public_key: text('node_public_key').primaryKey(),
  config: text('config').notNull().default('{}'),
  updated_at: text('updated_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});

/**
 * Every automation action, done or simulated: when, which module, what,
 * on which channel or node, what it cost.
 */
export const automationLog = sqliteTable('automation_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  node_public_key: text('node_public_key').notNull(),
  at: text('at').notNull(),
  module: text('module').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull().default(''),
  detail: text('detail').notNull().default(''),
  cost_sats: integer('cost_sats').notNull().default(0),
  simulated: text('simulated').notNull().default('1'),
  ok: text('ok').notNull().default('1'),
});

/** Per node, when channels went offline or one-sided (auto-close clocks). */
export const automationWatch = sqliteTable('automation_watch', {
  node_public_key: text('node_public_key').primaryKey(),
  data: text('data').notNull().default('{}'),
});
