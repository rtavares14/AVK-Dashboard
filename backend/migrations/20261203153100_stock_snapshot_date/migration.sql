PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_Stock` (
	`snapshot_date` text NOT NULL,
	`bin_code` text NOT NULL,
	`item_no` text NOT NULL,
	`quantity` real,
	CONSTRAINT `Stock_pk` PRIMARY KEY(`snapshot_date`, `bin_code`, `item_no`),
	CONSTRAINT `fk_Stock_item_no_Item_item_no_fk` FOREIGN KEY (`item_no`) REFERENCES `Item`(`item_no`)
);
--> statement-breakpoint
INSERT INTO `__new_Stock`(`bin_code`, `item_no`, `quantity`) SELECT `bin_code`, `item_no`, `quantity` FROM `Stock`;--> statement-breakpoint
DROP TABLE `Stock`;--> statement-breakpoint
ALTER TABLE `__new_Stock` RENAME TO `Stock`;--> statement-breakpoint
PRAGMA foreign_keys=ON;