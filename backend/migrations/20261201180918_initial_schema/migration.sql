CREATE TABLE `Aisle` (
	`layout_id` integer NOT NULL,
	`code` text NOT NULL,
	`x1_m` real NOT NULL,
	`y1_m` real NOT NULL,
	`x2_m` real NOT NULL,
	`y2_m` real NOT NULL,
	CONSTRAINT `Aisle_pk` PRIMARY KEY(`layout_id`, `code`),
	CONSTRAINT `fk_Aisle_layout_id_Layout_id_fk` FOREIGN KEY (`layout_id`) REFERENCES `Layout`(`id`)
);
--> statement-breakpoint
CREATE TABLE `Bin` (
	`layout_id` integer NOT NULL,
	`code` text NOT NULL,
	`rack_code` text NOT NULL,
	`position` integer NOT NULL,
	`level` integer NOT NULL,
	CONSTRAINT `Bin_pk` PRIMARY KEY(`layout_id`, `code`),
	CONSTRAINT `fk_Bin_layout_id_Layout_id_fk` FOREIGN KEY (`layout_id`) REFERENCES `Layout`(`id`),
	CONSTRAINT `fk_Bin_layout_id_rack_code_Rack_layout_id_code_fk` FOREIGN KEY (`layout_id`,`rack_code`) REFERENCES `Rack`(`layout_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `DataImport` (
	`id` integer PRIMARY KEY,
	`kind` text,
	`file_name` text,
	`imported_at` integer,
	`rows_imported` integer
);
--> statement-breakpoint
CREATE TABLE `Item` (
	`item_no` text PRIMARY KEY,
	`description` text
);
--> statement-breakpoint
CREATE TABLE `Layout` (
	`id` integer PRIMARY KEY,
	`warehouse_id` integer NOT NULL,
	`name` text NOT NULL UNIQUE,
	`file_name` text,
	`imported_at` integer,
	`is_current` integer,
	`outline` text NOT NULL,
	`dock_x_m` real NOT NULL,
	`dock_y_m` real NOT NULL,
	CONSTRAINT `fk_Layout_warehouse_id_Warehouse_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `Warehouse`(`id`)
);
--> statement-breakpoint
CREATE TABLE `OrderLine` (
	`id` integer PRIMARY KEY,
	`order_id` integer NOT NULL,
	`entry_no` integer UNIQUE,
	`item_no` text NOT NULL,
	`bin_code` text,
	`quantity` real,
	CONSTRAINT `fk_OrderLine_order_id_Order_id_fk` FOREIGN KEY (`order_id`) REFERENCES `Order`(`id`),
	CONSTRAINT `fk_OrderLine_item_no_Item_item_no_fk` FOREIGN KEY (`item_no`) REFERENCES `Item`(`item_no`)
);
--> statement-breakpoint
CREATE TABLE `Order` (
	`id` integer PRIMARY KEY,
	`order_no` text,
	`pick_date` text,
	`customer_no` text,
	CONSTRAINT `Order_order_no_pick_date_unique` UNIQUE(`order_no`,`pick_date`)
);
--> statement-breakpoint
CREATE TABLE `Rack` (
	`layout_id` integer NOT NULL,
	`code` text NOT NULL,
	`row_code` text NOT NULL,
	`x_m` real NOT NULL,
	`y_m` real NOT NULL,
	`width_m` real NOT NULL,
	`length_m` real NOT NULL,
	CONSTRAINT `Rack_pk` PRIMARY KEY(`layout_id`, `code`),
	CONSTRAINT `fk_Rack_layout_id_Layout_id_fk` FOREIGN KEY (`layout_id`) REFERENCES `Layout`(`id`),
	CONSTRAINT `fk_Rack_layout_id_row_code_Row_layout_id_code_fk` FOREIGN KEY (`layout_id`,`row_code`) REFERENCES `Row`(`layout_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `Row` (
	`layout_id` integer NOT NULL,
	`code` text NOT NULL,
	`aisle_code` text,
	CONSTRAINT `Row_pk` PRIMARY KEY(`layout_id`, `code`),
	CONSTRAINT `fk_Row_layout_id_Layout_id_fk` FOREIGN KEY (`layout_id`) REFERENCES `Layout`(`id`),
	CONSTRAINT `fk_Row_layout_id_aisle_code_Aisle_layout_id_code_fk` FOREIGN KEY (`layout_id`,`aisle_code`) REFERENCES `Aisle`(`layout_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `ScenarioMove` (
	`id` integer PRIMARY KEY,
	`scenario_id` integer NOT NULL,
	`item_no` text NOT NULL,
	`from_bin_code` text,
	`to_bin_code` text,
	CONSTRAINT `fk_ScenarioMove_scenario_id_Scenario_id_fk` FOREIGN KEY (`scenario_id`) REFERENCES `Scenario`(`id`),
	CONSTRAINT `fk_ScenarioMove_item_no_Item_item_no_fk` FOREIGN KEY (`item_no`) REFERENCES `Item`(`item_no`)
);
--> statement-breakpoint
CREATE TABLE `Scenario` (
	`id` integer PRIMARY KEY,
	`layout_id` integer NOT NULL,
	`name` text UNIQUE,
	`is_baseline` integer,
	`created_at` integer,
	CONSTRAINT `fk_Scenario_layout_id_Layout_id_fk` FOREIGN KEY (`layout_id`) REFERENCES `Layout`(`id`)
);
--> statement-breakpoint
CREATE TABLE `Settings` (
	`id` integer PRIMARY KEY,
	`forklift_speed_m_s` real,
	`level_times_s` text,
	`handling_time_s` real,
	`pallet_time_s` real,
	`dock_time_s` real,
	`level_height_m` real,
	`colour_a` text,
	`colour_b` text,
	`colour_c` text,
	`colour_other` text,
	`heatmap_medium_from` real,
	`heatmap_high_from` real
);
--> statement-breakpoint
CREATE TABLE `Stock` (
	`bin_code` text NOT NULL,
	`item_no` text NOT NULL,
	`quantity` real,
	CONSTRAINT `Stock_pk` PRIMARY KEY(`bin_code`, `item_no`),
	CONSTRAINT `fk_Stock_item_no_Item_item_no_fk` FOREIGN KEY (`item_no`) REFERENCES `Item`(`item_no`)
);
--> statement-breakpoint
CREATE TABLE `Warehouse` (
	`id` integer PRIMARY KEY,
	`location_code` text NOT NULL,
	`name` text
);
