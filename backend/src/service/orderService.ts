import type { Database } from "sqlite3";
import type { ParsedExcelFile } from "./excelParserService.ts";
import { SQLiteImportService } from "./sqliteImportService.ts";

export interface WarehouseData {
    bins: ParsedExcelFile;
    items: ParsedExcelFile;
    picks: ParsedExcelFile;
}


export interface OrderProduct {
    entryNo: number | null;
    itemNo: string;
    description: string | null;
    binCode: string | null;
    quantity: number;
}

export interface OrderWithProducts {
    id: number;
    orderNo: string;
    pickDate: string | null;
    customerNo: string | null;
    products: OrderProduct[];
}

interface OrderQueryRow {
    orderId: number;
    orderNo: string | null;
    pickDate: string | null;
    customerNo: string | null;
    lineId: number | null;
    entryNo: number | null;
    itemNo: string | null;
    description: string | null;
    binCode: string | null;
    quantity: number | null;
}

export function getOrders(
    db: Database
): Promise<OrderWithProducts[]> {
    return new Promise((resolve, reject) => {
        const sql = `
            SELECT
                o.id AS orderId,
                o.order_no AS orderNo,
                o.pick_date AS pickDate,
                o.customer_no AS customerNo,
                ol.id AS lineId,
                ol.entry_no AS entryNo,
                ol.item_no AS itemNo,
                i.description AS description,
                ol.bin_code AS binCode,
                ol.quantity AS quantity
            FROM "Order" o
            LEFT JOIN OrderLine ol
                ON ol.order_id = o.id
            LEFT JOIN Item i
                ON i.item_no = ol.item_no
            ORDER BY o.pick_date DESC, o.order_no, ol.id
        `;

        db.all(sql, [], (error, rows: OrderQueryRow[]) => {
            if (error) {
                reject(error);
                return;
            }

            const orderMap = new Map<number, OrderWithProducts>();

            for (const row of rows) {
                let order = orderMap.get(row.orderId);

                if (!order) {
                    order = {
                        id: row.orderId,
                        orderNo: row.orderNo ?? "",
                        pickDate: row.pickDate,
                        customerNo: row.customerNo,
                        products: []
                    };

                    orderMap.set(row.orderId, order);
                }

                if (row.lineId !== null && row.itemNo !== null) {
                    order.products.push({
                        entryNo: row.entryNo,
                        itemNo: row.itemNo,
                        description: row.description,
                        binCode: row.binCode,
                        quantity: row.quantity ?? 0
                    });
                }
            }

            resolve(Array.from(orderMap.values()));
        });
    });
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