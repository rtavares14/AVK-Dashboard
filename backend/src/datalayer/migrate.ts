import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type sqlite3 from 'sqlite3'
import { exec } from './database.ts'

// The schema is the SQL files in backend/migrations, named 0001_name.sql,
// 0002_name.sql, and so on. A file that is on dev is never changed again: a
// change to the schema is a new file with the next number.
const MIGRATIONS_DIR = fileURLToPath(
    new URL('../../migrations', import.meta.url),
)

// Runs the migration files that have not run on this database yet, in order.
// SQLite keeps the number of the last one in PRAGMA user_version (0 for a new
// database). Each file runs in its own transaction, so a file that fails
// leaves nothing behind, and the error stops the backend from starting.
export async function migrate(db: sqlite3.Database): Promise<void> {
    const files = readdirSync(MIGRATIONS_DIR)
        .filter((file) => file.endsWith('.sql'))
        .toSorted()
    const version = await getUserVersion(db)

    for (const [index, file] of files.entries()) {
        const number = index + 1
        if (!file.startsWith(`${String(number).padStart(4, '0')}_`)) {
            throw new Error(
                `Migration ${file} should start with ${String(number).padStart(4, '0')}_`,
            )
        }
        if (number <= version) {
            continue
        }
        const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
        await exec(db, 'BEGIN')
        try {
            await exec(db, sql)
            await exec(db, `PRAGMA user_version = ${number}`)
            await exec(db, 'COMMIT')
        } catch (error) {
            await exec(db, 'ROLLBACK')
            throw new Error(`Migration ${file} failed`, { cause: error })
        }
        console.log(`Database: ran migration ${file}`)
    }
}

function getUserVersion(db: sqlite3.Database): Promise<number> {
    return new Promise((resolve, reject) => {
        db.get<{ user_version: number }>('PRAGMA user_version', (error, row) =>
            error ? reject(error) : resolve(row.user_version),
        )
    })
}
