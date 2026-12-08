PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_Settings` (
	`id` integer PRIMARY KEY,
	`forklift_speed_m_s` real DEFAULT 0.93 NOT NULL,
	`level_times_s` text DEFAULT '[0,6,10,15,27,27,30,32]' NOT NULL,
	`handling_time_s` real DEFAULT 15 NOT NULL,
	`pallet_time_s` real,
	`dock_time_s` real DEFAULT 45 NOT NULL,
	`level_height_m` real,
	`colour_a` text DEFAULT '#93c2b0' NOT NULL,
	`colour_b` text DEFAULT '#e3c27d' NOT NULL,
	`colour_c` text DEFAULT '#a99ad3' NOT NULL,
	`colour_empty` text DEFAULT '#c4c9cf' NOT NULL,
	`colour_mixed` text DEFAULT '#d99d8b' NOT NULL,
	`heatmap_medium_from` real,
	`heatmap_high_from` real
);
--> statement-breakpoint
INSERT INTO `__new_Settings`(`id`) VALUES (1);--> statement-breakpoint
DROP TABLE `Settings`;--> statement-breakpoint
ALTER TABLE `__new_Settings` RENAME TO `Settings`;--> statement-breakpoint
PRAGMA foreign_keys=ON;