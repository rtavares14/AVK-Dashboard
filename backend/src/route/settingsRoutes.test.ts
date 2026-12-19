import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { openDatabase, runMigrations } from '../datalayer/database.ts'
import type { SettingsInput } from '../model/settings.ts'
import { settingsRoutes } from './settingsRoutes.ts'

const database = openDatabase(':memory:')
let settingsUrl: string
let stopServer: () => void

const newSettings: SettingsInput = {
  forkliftSpeedMS: 2.5,
  levelTimesS: [0, 5, 9],
  handlingTimeS: 20,
  dockTimeS: 60,
  levelHeightM: 1.5,
  colourA: '#111111',
  colourB: '#222222',
  colourC: '#333333',
  colourEmpty: '#444444',
  colourMixed: '#555555',
  heatmapMediumFrom: 5,
  heatmapHighFrom: 20,
  unknownLocationDriveTimeS: 10,
  unknownLocationReturnTimeS: 15,
  unknownLocationPickTimeS: 20,
}

beforeAll(() => {
  runMigrations(database)
  const server = express()
    .use(express.json())
    .use('/api/settings', settingsRoutes)
    .listen(0)
  const { port } = server.address() as AddressInfo
  settingsUrl = `http://localhost:${port}/api/settings`
  stopServer = () => void server.close()
})

afterAll(() => stopServer())

async function putSettings(body: unknown) {
  const response = await fetch(settingsUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: response.status, body: await response.json() }
}

async function fetchSettings() {
  return (await fetch(settingsUrl)).json()
}

test('serves the defaults before anything is saved', async () => {
  expect(await fetchSettings()).toMatchObject({
    forkliftSpeedMS: 0.93,
    colourA: '#93c2b0',
    levelHeightM: 1.2,
    heatmapHighFrom: 20,
    unknownLocationDriveTimeS: 180,
    unknownLocationReturnTimeS: 180,
    unknownLocationPickTimeS: 60,
  })
})

test('saves the settings and serves them back', async () => {
  expect((await putSettings(newSettings)).status).toBe(200)
  expect(await fetchSettings()).toEqual({ id: 1, ...newSettings })
})

test('rejects wrong values and keeps the saved ones', async () => {
  const { status, body } = await putSettings({
    ...newSettings,
    colourA: 'green',
    heatmapHighFrom: 1,
    extra: true,
  })
  expect(status).toBe(400)
  expect(body.issues.map((issue: { path: string }) => issue.path)).toEqual([
    'colourA',
    'extra',
    'heatmapHighFrom',
  ])
  expect(await fetchSettings()).toEqual({ id: 1, ...newSettings })
})

test('resets every value to the database defaults', async () => {
  const response = await fetch(`${settingsUrl}/reset`, { method: 'POST' })
  const defaults = await response.json()

  expect(defaults).toMatchObject({
    id: 1,
    forkliftSpeedMS: 0.93,
    levelHeightM: 1.2,
    unknownLocationDriveTimeS: 180,
    unknownLocationReturnTimeS: 180,
    unknownLocationPickTimeS: 60,
  })

  expect(await fetchSettings()).toEqual(defaults)
})
