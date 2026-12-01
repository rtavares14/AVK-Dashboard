import express from 'express'
import { afterEach, expect, test } from 'vitest'
import { openDatabase } from '../datalayer/database.ts'
import { migrate } from '../datalayer/migrate.ts'
import { apiRoutes } from './index.ts'

let closeDatabase: (() => Promise<void>) | undefined

afterEach(async () => {
  if (closeDatabase) {
    await closeDatabase()
    closeDatabase = undefined
  }
})

test('GET /api/warehouse returns the overview', async () => {
  const db = await openDatabase(':memory:')
  await migrate(db)

  closeDatabase = () =>
    new Promise((resolve, reject) => {
      db.close((error) => {
        if (error) reject(error)
        else resolve()
      })
    })

  const server = express().use('/api', apiRoutes).listen(0)
  const address = server.address()

  if (!address || typeof address === 'string') {
    throw new Error('Could not determine the server address.')
  }

  try {
    const res = await fetch(`http://localhost:${address.port}/api/warehouse`)

    expect(res.status).toBe(200)

    const responseText = await res.text()

    console.log('HTTP status:', res.status)
    console.log('Response body:', responseText)

    expect(JSON.parse(responseText)).toEqual({
      success: true,
      message: 'Warehouse data retrieved successfully.',
      data: {
        warehouse: 'AVK Warehouse',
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
