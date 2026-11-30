import path from "node:path";
import { readExcelFiles } from "./importService.ts";
import type { ParsedExcelFile } from "./excelParserService.ts";

export interface WarehouseData {
    bins: ParsedExcelFile;
    items: ParsedExcelFile;
    picks: ParsedExcelFile;
}

const DATA_DIRECTORY = path.resolve(
    process.cwd(),
    "data",
    "warehouse"
);

let warehouseData: WarehouseData | null = null;

export function loadWarehouseData(): void {
    console.log("Loading warehouse Excel files...");

    const files = readExcelFiles(DATA_DIRECTORY, [
        "Bin Contents List.xlsx",
        "Items - LNS and value class.xlsx",
        "Picks 16-11..20-11.xlsx"
    ]);

    warehouseData = {
        bins: files[0],
        items: files[1],
        picks: files[2]
    };

    console.log("Warehouse Excel files loaded:");
    console.log(`Bins: ${warehouseData.bins.recordCount} rows`);
    console.log(`Items: ${warehouseData.items.recordCount} rows`);
    console.log(`Picks: ${warehouseData.picks.recordCount} rows`);
}

export function getWarehouseData(): WarehouseData {
    if (!warehouseData) {
        throw new Error("Warehouse data has not been loaded.");
    }

    return warehouseData;
}
