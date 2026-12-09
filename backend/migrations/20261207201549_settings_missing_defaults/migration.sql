-- Edited by hand: COALESCE fills the values that were still NULL.
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_Settings` (
	`id` integer PRIMARY KEY,
	`forklift_speed_m_s` real DEFAULT 0.93 NOT NULL,
	`level_times_s` text DEFAULT '[0,6,10,15,27,27,30,32]' NOT NULL,
	`handling_time_s` real DEFAULT 15 NOT NULL,
	`dock_time_s` real DEFAULT 45 NOT NULL,
	`level_height_m` real DEFAULT 1.2 NOT NULL,
	`colour_a` text DEFAULT '#93c2b0' NOT NULL,
	`colour_b` text DEFAULT '#e3c27d' NOT NULL,
	`colour_c` text DEFAULT '#a99ad3' NOT NULL,
	`colour_empty` text DEFAULT '#c4c9cf' NOT NULL,
	`colour_mixed` text DEFAULT '#d99d8b' NOT NULL,
	`heatmap_medium_from` real DEFAULT 5 NOT NULL,
	`heatmap_high_from` real DEFAULT 20 NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_Settings`(`id`, `forklift_speed_m_s`, `level_times_s`, `handling_time_s`, `dock_time_s`, `level_height_m`, `colour_a`, `colour_b`, `colour_c`, `colour_empty`, `colour_mixed`, `heatmap_medium_from`, `heatmap_high_from`) SELECT `id`, `forklift_speed_m_s`, `level_times_s`, `handling_time_s`, `dock_time_s`, COALESCE(`level_height_m`, 1.2), `colour_a`, `colour_b`, `colour_c`, `colour_empty`, `colour_mixed`, COALESCE(`heatmap_medium_from`, 5), COALESCE(`heatmap_high_from`, 20) FROM `Settings`;--> statement-breakpoint
DROP TABLE `Settings`;--> statement-breakpoint
ALTER TABLE `__new_Settings` RENAME TO `Settings`;--> statement-breakpoint
PRAGMA foreign_keys=ON;