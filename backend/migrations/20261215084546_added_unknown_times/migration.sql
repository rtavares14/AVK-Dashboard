ALTER TABLE `Settings` ADD `unknown_location_drive_time_s` real DEFAULT 180 NOT NULL; --> statement-breakpoint
ALTER TABLE `Settings` ADD `unknown_location_return_time_s` real DEFAULT 180 NOT NULL; --> statement-breakpoint
ALTER TABLE `Settings` ADD `unknown_location_pick_time_s` real DEFAULT 60 NOT NULL;