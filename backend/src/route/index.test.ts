import express from 'express'
import { afterEach, expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import { apiRoutes } from './index.ts'

let closeDatabase: (() => void) | undefined

afterEach(() => {
  if (closeDatabase) {
    closeDatabase()
    closeDatabase = undefined
  }
})

test('GET /api/import returns the overview', async () => {
  const db = openDatabase(':memory:')
  runMigrations(db)

  closeDatabase = () => {
    db.$client.close()
  }

  const server = express().use('/api', apiRoutes).listen(0)
  const address = server.address()

  if (!address || typeof address === 'string') {
    throw new Error('Could not determine the server address.')
  }

  try {
    const res = await fetch(`http://localhost:${address.port}/api/import`)

    expect(res.status).toBe(200)

    const responseText = await res.text()

    expect(JSON.parse(responseText)).toEqual({
      success: true,
      message: 'Warehouse data retrieved successfully.',
      data: {
        warehouseName: 'Warehouse',
        racks: 0,
        bins: 0,
        items: 0,
      },
    })
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  }
})
