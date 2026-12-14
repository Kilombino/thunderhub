CREATE TABLE `automation_config` (
	`node_public_key` text PRIMARY KEY NOT NULL,
	`config` text DEFAULT '{}' NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `automation_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`node_public_key` text NOT NULL,
	`at` text NOT NULL,
	`module` text NOT NULL,
	`action` text NOT NULL,
	`target` text DEFAULT '' NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`cost_sats` integer DEFAULT 0 NOT NULL,
	`simulated` text DEFAULT '1' NOT NULL,
	`ok` text DEFAULT '1' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `automation_log_node_at` ON `automation_log` (`node_public_key`,`at`);
