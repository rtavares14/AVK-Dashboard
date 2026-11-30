import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import sqlite3 from 'sqlite3'

let database: sqlite3.Database | undefined

// Opens the SQLite file at `path`, and creates the file and its folder when
// they do not exist yet. SQLite only checks foreign keys on a connection that
// turns them on, so that happens here, right after opening.
export async function openDatabase(path: string): Promise<sqlite3.Database> {
    mkdirSync(dirname(path), { recursive: true })
    const db = await new Promise<sqlite3.Database>((resolve, reject) => {
        const opened = new sqlite3.Database(path, (error) =>
            error ? reject(error) : resolve(opened),
        )
    })
    await exec(db, 'PRAGMA foreign_keys = ON')
    database = db
    return db
}

// The connection opened at start-up, for the services that need the database.
export function getDatabase(): sqlite3.Database {
    if (!database) {
        throw new Error('The database is not open yet.')
    }
    return database
}

// Runs SQL that returns no rows. It may hold several statements.
export function exec(db: sqlite3.Database, sql: string): Promise<void> {
    return new Promise((resolve, reject) => {
        db.exec(sql, (error) => (error ? reject(error) : resolve()))
    })
}
