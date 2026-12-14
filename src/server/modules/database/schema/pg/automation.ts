import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

/** Automation settings, one JSON row per node. Everything off by default. */
export const automationConfig = pgTable('automation_config', {
  node_public_key: text('node_public_key').primaryKey(),
  config: text('config').notNull().default('{}'),
  updated_at: timestamp('updated_at', { precision: 6, mode: 'string' })
    .notNull()
    .defaultNow(),
});

/**
 * Every automation action, done or simulated: when, which module, what,
 * on which channel or node, what it cost.
 */
export const automationLog = pgTable('automation_log', {
  id: serial('id').primaryKey(),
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
export const automationWatch = pgTable('automation_watch', {
  node_public_key: text('node_public_key').primaryKey(),
  data: text('data').notNull().default('{}'),
});
