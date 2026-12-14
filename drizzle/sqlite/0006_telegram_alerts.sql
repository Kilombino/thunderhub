CREATE TABLE `telegram_alerts` (
	`node_public_key` text PRIMARY KEY NOT NULL,
	`bot_token` text NOT NULL,
	`chat_id` text NOT NULL,
	`enabled` text DEFAULT '1' NOT NULL,
	`events` text DEFAULT '{}' NOT NULL,
	`language` text DEFAULT 'es' NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
