PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_Scenario` (
	`id` integer PRIMARY KEY,
	`layout_id` integer NOT NULL,
	`name` text,
	`is_baseline` integer,
	`created_at` integer,
	CONSTRAINT `fk_Scenario_layout_id_Layout_id_fk` FOREIGN KEY (`layout_id`) REFERENCES `Layout`(`id`),
	CONSTRAINT `Scenario_layout_id_name_unique` UNIQUE(`layout_id`,`name`)
);
--> statement-breakpoint
INSERT INTO `__new_Scenario`(`id`, `layout_id`, `name`, `is_baseline`, `created_at`) SELECT `id`, `layout_id`, `name`, `is_baseline`, `created_at` FROM `Scenario`;--> statement-breakpoint
CREATE TABLE `__new_ScenarioMove` (
	`id` integer PRIMARY KEY,
	`scenario_id` integer NOT NULL,
	`item_no` text NOT NULL,
	`from_bin_code` text,
	`to_bin_code` text,
	`group_id` integer,
	CONSTRAINT `fk_ScenarioMove_scenario_id_Scenario_id_fk` FOREIGN KEY (`scenario_id`) REFERENCES `__new_Scenario`(`id`),
	CONSTRAINT `fk_ScenarioMove_item_no_Item_item_no_fk` FOREIGN KEY (`item_no`) REFERENCES `Item`(`item_no`)
);
--> statement-breakpoint
INSERT INTO `__new_ScenarioMove`(`id`, `scenario_id`, `item_no`, `from_bin_code`, `to_bin_code`, `group_id`) SELECT `id`, `scenario_id`, `item_no`, `from_bin_code`, `to_bin_code`, `group_id` FROM `ScenarioMove`;--> statement-breakpoint
DROP TABLE `ScenarioMove`;--> statement-breakpoint
DROP TABLE `Scenario`;--> statement-breakpoint
ALTER TABLE `__new_Scenario` RENAME TO `Scenario`;--> statement-breakpoint
ALTER TABLE `__new_ScenarioMove` RENAME TO `ScenarioMove`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
INSERT INTO `Scenario`(`layout_id`, `name`, `is_baseline`, `created_at`) SELECT `id`, 'Current setup', 1, CAST(strftime('%s', 'now') AS INTEGER) FROM `Layout` WHERE `id` NOT IN (SELECT `layout_id` FROM `Scenario` WHERE `is_baseline` = 1);--> statement-breakpoint
CREATE TRIGGER `Layout_baseline_scenario` AFTER INSERT ON `Layout`
BEGIN
	INSERT INTO `Scenario`(`layout_id`, `name`, `is_baseline`, `created_at`) VALUES (NEW.`id`, 'Current setup', 1, CAST(strftime('%s', 'now') AS INTEGER));
END;
