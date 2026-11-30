
import type { Database } from "sqlite3";
import type { ParsedExcelFile } from "./excelParserService.ts";
import { SQLiteImportService } from "./sqliteImportService.ts";

export interface WarehouseData {
    bins: ParsedExcelFile;
    items: ParsedExcelFile;
    picks: ParsedExcelFile;
}

const importer = new SQLiteImportService();

function runQuery(
    db: Database,
    sql: string,
    values: unknown[] = []
): Promise<void> {
    return new Promise((resolve, reject) => {
        db.run(sql, values, (error) => {
            if (error) reject(error);
            else resolve();
        });
    });
}

function getOrderId(
    db: Database,
    orderNo: string
): Promise<number | undefined> {
    return new Promise((resolve, reject) => {
        db.get(
            `SELECT id FROM "Order" WHERE order_no = ?`,
            [orderNo],
            (error, row: { id: number } | undefined) => {
                if (error) reject(error);
                else resolve(row?.id);
            }
        );
    });
}

function insertOrder(
    db: Database,
    orderNo: string,
    pickDate: string | null
): Promise<number> {
    return new Promise((resolve, reject) => {
        db.run(
            `INSERT INTO "Order" (order_no, pick_date, customer_no)
             VALUES (?, ?, NULL)`,
            [orderNo, pickDate],
            function (error) {
                if (error) {
                    reject(error);
                } else {
                    resolve(this.lastID);
                }
            }
        );
    });
}

function toDate(value: unknown): string | null {
    if (!value) return null;

    if (value instanceof Date) {
        return value.toISOString().slice(0, 10);
    }

    return String(value).slice(0, 10);
}

// Convert Excel item numbers to trimmed strings.
function normalizeItemNo(value: unknown): string {
    return String(value ?? "").trim();
}

export async function importWarehouseData(
    db: Database,
    data: WarehouseData
): Promise<number> {
    return importer.withTransaction(db, async () => {


        const itemMap = new Map<
            string,
            { item_no: string; description: string | null }
        >();

        function addItem(
            itemNoValue: unknown,
            descriptionValue?: unknown
        ): void {
            const itemNo = normalizeItemNo(itemNoValue);

            if (!itemNo) return;

            const description =
                String(descriptionValue ?? "").trim() || null;

            const existing = itemMap.get(itemNo);

            if (!existing) {
                itemMap.set(itemNo, {
                    item_no: itemNo,
                    description
                });
            } else if (!existing.description && description) {
                existing.description = description;
            }
        }

        // Import item numbers from the Items workbook.
        for (const row of data.items.data) {
            addItem(row["No."], row["Description"]);
        }

        // Add item numbers from the Bin Contents workbook.
        for (const row of data.bins.data) {
            addItem(row["Item No."]);
        }

        // Add item numbers and descriptions from the Picks workbook.
        for (const row of data.picks.data) {
            addItem(row["Item No."], row["Description"]);
        }

        const itemRecords = Array.from(itemMap.values());

        console.log("Unique items collected:", itemRecords.length);

        const itemsImported = await importer.importRecords(
            db,
            "Item",
            itemRecords
        );

        const stockRecords = data.bins.data
            .map((row) => ({
                bin_code: String(row["Bin Code"] ?? "").trim(),
                item_no: normalizeItemNo(row["Item No."]),
                quantity: Number(row["Quantity (Base)"] ?? 0)
            }))
            .filter(
                (row) =>
                    row.bin_code !== "" &&
                    row.item_no !== ""
            );

        const stockImported = await importer.importRecords(
            db,
            "Stock",
            stockRecords
        );

        const orderGroups = new Map<
            string,
            Record<string, unknown>[]
        >();

        for (const row of data.picks.data) {
            const orderNo = String(row["Source No."] ?? "").trim();
            const zoneCode = String(row["Zone Code"] ?? "").trim();

            if (
                !orderNo.startsWith("SO") ||
                zoneCode !== "PICK"
            ) {
                continue;
            }

            if (!orderGroups.has(orderNo)) {
                orderGroups.set(orderNo, []);
            }

            orderGroups.get(orderNo)!.push(row);
        }

        let ordersImported = 0;
        let orderLinesImported = 0;

        for (const [orderNo, rows] of orderGroups) {
            const pickDate = toDate(rows[0]["Registering Date"]);

            let orderId = await getOrderId(db, orderNo);

            if (orderId === undefined) {
                orderId = await insertOrder(
                    db,
                    orderNo,
                    pickDate
                );
            } else {
                await runQuery(
                    db,
                    `UPDATE "Order"
                     SET pick_date = ?
                     WHERE id = ?`,
                    [pickDate, orderId]
                );
            }

            ordersImported++;

            const lineRecords = rows
                .map((row) => ({
                    order_id: orderId!,
                    entry_no: row["Entry No."] ?? null,
                    item_no: normalizeItemNo(row["Item No."]),
                    bin_code: row["Bin Code"] ?? null,
                    quantity: Number(row["Quantity"] ?? 0)
                }))
                .filter((row) => row.item_no !== "");

            orderLinesImported += await importer.importRecords(
                db,
                "OrderLine",
                lineRecords
            );
        }


        return (
            itemsImported +
            stockImported +
            ordersImported +
            orderLinesImported
        );
    });
}
