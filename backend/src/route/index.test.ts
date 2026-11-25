import type { AddressInfo } from 'node:net'
import express from 'express'
import { expect, test } from 'vitest'
import { apiRoutes } from './index.ts'

test('GET /api/warehouse returns the overview', async () => {
  const server = express().use('/api', apiRoutes).listen(0)
  const { port } = server.address() as AddressInfo
  try {
    const res = await fetch(`http://localhost:${port}/api/warehouse`)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ warehouse: 'AVK Warehouse', racks: 0 })
  } finally {
    server.close()
  }
})
