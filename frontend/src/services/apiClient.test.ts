import { afterEach, expect, test, vi } from 'vitest'
import { apiGet } from './apiClient.ts'

afterEach(() => vi.unstubAllGlobals())

test('apiGet returns parsed JSON', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ok: 1 })))
  await expect(apiGet('/x')).resolves.toEqual({ ok: 1 })
})

test('apiGet throws on non-2xx', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(null, { status: 500 })),
  )
  await expect(apiGet('/x')).rejects.toThrow('status 500')
})
