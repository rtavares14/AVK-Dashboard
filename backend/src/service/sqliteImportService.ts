import type { Database } from "sqlite3";

export interface ImportBatch {
    table: string;
    records: Record<string, unknown>[];
}

export class SQLiteImportService {

    async importRecords(
        db: Database,
        table: string,
        records: Record<string, unknown>[]
    ): Promise<number> {
        if (records.length === 0) return 0;

        this.validateIdentifier(table);

        const columns = Object.keys(records[0]);

        if (columns.length === 0) {
            throw new Error("Cannot import records without columns.");
        }

        columns.forEach((column) => this.validateIdentifier(column));

        const sql = `
            INSERT INTO "${table}" (
                ${columns.map((column) => `"${column}"`).join(", ")}
            )
            VALUES (${columns.map(() => "?").join(", ")})
        `;

        let inserted = 0;

        for (const record of records) {
            const values = columns.map((column) => record[column] ?? null);

            await new Promise<void>((resolve, reject) => {
                db.run(sql, values, (error) => {
                    if (error) {
                        reject(error);
                    } else {
                        inserted++;
                        resolve();
                    }
                });
            });
        }

        return inserted;
    }

    async importTransaction(
        db: Database,
        batches: ImportBatch[]
    ): Promise<number> {
        await this.runQuery(db, "BEGIN TRANSACTION");

        try {
            let totalInserted = 0;

            for (const batch of batches) {
                totalInserted += await this.importRecords(
                    db,
                    batch.table,
                    batch.records
                );
            }

            await this.runQuery(db, "COMMIT");

            return totalInserted;
        } catch (error) {
            await this.runQuery(db, "ROLLBACK");
            throw error;
        }
    }

    private validateIdentifier(identifier: string): void {
        if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(identifier)) {
            throw new Error(`Invalid SQLite identifier: ${identifier}`);
        }
    }

    private runQuery(db: Database, sql: string): Promise<void> {
        return new Promise((resolve, reject) => {
            db.run(sql, (error) => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        });
    }
}