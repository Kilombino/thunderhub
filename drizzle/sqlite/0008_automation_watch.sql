CREATE TABLE `automation_watch` (
	`node_public_key` text PRIMARY KEY NOT NULL,
	`data` text DEFAULT '{}' NOT NULL
);
