import { afterEach, expect, test, vi } from 'vitest'
import { apiDelete, apiGet, apiPost, apiPut, apiRequest } from './apiClient.ts'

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

test('apiRequest attaches status and body to the error', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ message: 'bad' }, { status: 400 })),
  )
  await expect(apiRequest('/x', { method: 'POST' })).rejects.toMatchObject({
    status: 400,
    body: { message: 'bad' },
  })
})

test('apiPost, apiPut and apiDelete send the right method and JSON body', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(Response.json({})))
  vi.stubGlobal('fetch', fetchMock)

  await apiPost('/x', { a: 1 })
  await apiPut('/x', { a: 2 })
  await apiDelete('/x')

  const inits = fetchMock.mock.calls.map(([, init]) => init)
  expect(inits).toEqual([
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"a":1}',
    },
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{"a":2}',
    },
    { method: 'DELETE' },
  ])
})
