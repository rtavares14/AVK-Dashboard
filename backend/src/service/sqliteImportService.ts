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

        columns.forEach((column) =>
            this.validateIdentifier(column)
        );

        // Ensure all records use the same columns.
        for (let i = 0; i < records.length; i++) {
            const recordColumns = Object.keys(records[i]);

            if (
                recordColumns.length !== columns.length ||
                columns.some((column) => !recordColumns.includes(column))
            ) {
                throw new Error(
                    `Inconsistent columns in ${table}, record ${i + 1}.`
                );
            }
        }

        const updateColumns = columns.filter(
            (column) => column !== "id"
        );

        const conflictClause =
            updateColumns.length > 0
                ? `DO UPDATE SET ${updateColumns
                    .map(
                        (column) =>
                            `"${column}" = excluded."${column}"`
                    )
                    .join(", ")}`
                : "DO NOTHING";

        const sql = `
            INSERT INTO "${table}" (
                ${columns.map((column) => `"${column}"`).join(", ")}
            )
            VALUES (${columns.map(() => "?").join(", ")})
                ON CONFLICT ${conflictClause}
        `;

        let imported = 0;

        for (let i = 0; i < records.length; i++) {
            const record = records[i];

            const values = columns.map(
                (column) => record[column] ?? null
            );

            await new Promise<void>((resolve, reject) => {
                db.run(sql, values, (error) => {
                    if (error) {
                        reject(
                            new Error(
                                `SQLite import failed.\n` +
                                `Table: ${table}\n` +
                                `Record number: ${i + 1}\n` +
                                `Record: ${JSON.stringify(record)}\n` +
                                `Error: ${error.message}`
                            )
                        );
                    } else {
                        imported++;
                        resolve();
                    }
                });
            });
        }

        return imported;
    }

    async withTransaction<T>(
        db: Database,
        callback: () => Promise<T>
    ): Promise<T> {

        await this.runQuery(db, "BEGIN TRANSACTION");

        try {
            const result = await callback();

            await this.runQuery(db, "COMMIT");

            return result;

        } catch (error) {
            await this.runQuery(db, "ROLLBACK");
            throw error;
        }
    }

    private validateIdentifier(identifier: string): void {
        if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(identifier)) {
            throw new Error(
                `Invalid SQLite identifier: ${identifier}`
            );
        }
    }

    private runQuery(
        db: Database,
        sql: string
    ): Promise<void> {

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
