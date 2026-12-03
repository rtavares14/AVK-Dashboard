import express from 'express'
import { expect, test } from 'vitest'
import { apiRoutes } from './index.ts'

test('POST /api/import/upload returns an error when no files are uploaded', async () => {
  const app = express()
  app.use('/api', apiRoutes)

  const server = app.listen(0)
  const address = server.address()

  if (!address || typeof address === 'string') {
    throw new Error('Could not determine the server address.')
  }

  try {
    const response = await fetch(
      `http://localhost:${address.port}/api/import/upload`,
      {
        method: 'POST',
      },
    )

    expect(response.status).toBe(400)

    const result = await response.json()

    expect(result).toEqual({
      success: false,
      message: 'Please upload at least one XSLX-file.',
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
