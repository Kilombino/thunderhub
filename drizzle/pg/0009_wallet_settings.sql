CREATE TABLE "wallet_settings" (
	"node_public_key" text PRIMARY KEY NOT NULL,
	"data" text DEFAULT '{}' NOT NULL,
	"updated_at" timestamp (6) DEFAULT now() NOT NULL
);
