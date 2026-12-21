import { test, expect, type Page } from '@playwright/test'

type Scenario = {
  id: number
  collectionUrl: string
}

let createdScenarios: Scenario[] = []

test.beforeEach(() => {
  createdScenarios = []
})

test.afterEach(async ({ page }) => {
  for (const scenario of createdScenarios.reverse()) {
    const response = await page.request.delete(
      `${scenario.collectionUrl}/${scenario.id}`,
    )

    if (!response.ok() && response.status() !== 404) {
      console.error(`Could not delete scenario ${scenario.id}`)
    }
  }
})

function uniqueScenarioName(prefix = 'E2E') {
  return `${prefix}-${Date.now().toString().slice(-8)}`
}

async function openScenarioNavigation(page: Page) {
  await page.goto('/')

  const navigation = page.getByRole('navigation', {
    name: 'Scenarios',
  })

  await expect(navigation).toBeVisible()

  return navigation
}

async function createScenarioInCurrentPage(page: Page, name: string) {
  const navigation = page.getByRole('navigation', {
    name: 'Scenarios',
  })

  await navigation.getByRole('button', { name: 'New scenario' }).click()

  await page.getByRole('textbox', { name: 'Scenario name' }).fill(name)

  const responsePromise = page.waitForResponse((response) => {
    return (
      new URL(response.url()).pathname.endsWith('/api/scenarios') &&
      response.request().method() === 'POST'
    )
  })

  await page.getByRole('button', { name: 'Create', exact: true }).click()

  const response = await responsePromise
  expect(response.ok()).toBeTruthy()

  const detail = await response.json()
  const scenario = {
    id: detail.scenario.id,
    collectionUrl: response.url(),
  }

  createdScenarios.push(scenario)

  await expect(navigation).toContainText(name)

  return { navigation, scenario, detail }
}

async function createScenario(page: Page, name: string) {
  await openScenarioNavigation(page)
  return createScenarioInCurrentPage(page, name)
}

async function getScenarioDetail(page: Page, scenario: Scenario) {
  const response = await page.request.get(
    `${scenario.collectionUrl}/${scenario.id}`,
  )

  expect(response.ok()).toBeTruthy()

  return response.json()
}

async function postMove(page: Page, scenario: Scenario, moves: any[]) {
  return page.request.post(`${scenario.collectionUrl}/${scenario.id}/moves`, {
    data: { moves },
  })
}

async function undoMove(page: Page, scenario: Scenario) {
  return page.request.post(`${scenario.collectionUrl}/${scenario.id}/undo`)
}

function getDifferentDestination(detail: any, sourceBinCode: string) {
  return Object.keys(detail.types).find((binCode) => binCode !== sourceBinCode)
}

async function makeValidMove(
  page: Page,
  scenario: Scenario,
  detail: any,
  itemIndex = 0,
) {
  const item = detail.placement[itemIndex]

  expect(item, `Expected placement entry at index ${itemIndex}`).toBeTruthy()

  const destination = getDifferentDestination(detail, item.binCode)

  expect(destination).toBeTruthy()

  const response = await postMove(page, scenario, [
    {
      itemNo: item.itemNo,
      fromBinCode: item.binCode,
      toBinCode: destination,
    },
  ])

  expect(response.status()).toBe(201)

  return {
    item,
    destination,
    detail: await response.json(),
  }
}

async function enableBinEditing(page: Page) {
  const editBins = page.getByRole('switch', { name: 'Edit bins' })
  const label = page.locator('label').filter({ has: editBins })

  await expect(editBins).toBeVisible()
  await label.click()
  await expect(editBins).toBeChecked()
}

async function getChangesSection(page: Page) {
  return page
    .getByRole('heading', { name: 'Changes vs current setup' })
    .locator('xpath=ancestor::section[1]')
}

test('Creates a new scenario', async ({ page }) => {
  const name = uniqueScenarioName()
  const { navigation } = await createScenario(page, name)

  await expect(navigation.getByText(name, { exact: true })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Items in this scenario' }),
  ).toBeVisible()
})

test('Selects an existing scenario', async ({ page }) => {
  const suffix = Date.now().toString().slice(-8)
  const first = `A-${suffix}`
  const second = `B-${suffix}`

  await openScenarioNavigation(page)

  const navigation = page.getByRole('navigation', { name: 'Scenarios' })

  await createScenarioInCurrentPage(page, first)
  await createScenarioInCurrentPage(page, second)

  const firstButton = navigation.locator(`button[title="${first}"]`)

  await expect(firstButton).toBeVisible()
  await firstButton.click()

  await expect(navigation.locator('[aria-current="page"]')).toContainText(first)
})

test('Enters bin-edit mode', async ({ page }) => {
  await createScenario(page, uniqueScenarioName())
  await enableBinEditing(page)

  await expect(page.getByRole('switch', { name: 'Edit bins' })).toBeChecked()
})

test('Identifies a source bin containing stock', async ({ page }) => {
  const { detail } = await createScenario(page, uniqueScenarioName())

  expect(detail.placement.length).toBeGreaterThan(0)

  const source = detail.placement[0]

  expect(source.itemNo).toBeTruthy()
  expect(source.binCode).toBeTruthy()
  expect(detail.types).toHaveProperty(source.binCode)
})

test('Identifies a valid destination bin', async ({ page }) => {
  const { detail } = await createScenario(page, uniqueScenarioName())
  const source = detail.placement[0]

  expect(source).toBeTruthy()

  const destination = getDifferentDestination(detail, source.binCode)

  expect(destination).toBeTruthy()
  expect(detail.types).toHaveProperty(destination!)
  expect(destination).not.toBe(source.binCode)
})

test('Confirms and persists a stock move', async ({ page }) => {
  const { scenario, detail } = await createScenario(page, uniqueScenarioName())

  const result = await makeValidMove(page, scenario, detail)

  expect(result.detail.changes).toContainEqual({
    itemNo: result.item.itemNo,
    fromBinCode: result.item.binCode,
    toBinCode: result.destination,
  })

  const persisted = await getScenarioDetail(page, scenario)

  expect(persisted.changes).toContainEqual({
    itemNo: result.item.itemNo,
    fromBinCode: result.item.binCode,
    toBinCode: result.destination,
  })

  expect(
    persisted.placement.some(
      (entry: any) =>
        entry.itemNo === result.item.itemNo &&
        entry.binCode === result.destination,
    ),
  ).toBeTruthy()
})

test('Displays the initial scenario changes state', async ({ page }) => {
  await createScenario(page, uniqueScenarioName())

  const changes = await getChangesSection(page)

  await expect(changes).toBeVisible()
  await expect(changes).toContainText('No changes yet.')
})

test('Undoes a stock move', async ({ page }) => {
  const { scenario, detail } = await createScenario(page, uniqueScenarioName())

  const result = await makeValidMove(page, scenario, detail)

  expect(result.detail.changes).toHaveLength(1)

  const response = await undoMove(page, scenario)

  expect(response.ok()).toBeTruthy()

  const restored = await response.json()

  expect(restored.changes).toHaveLength(0)
  expect(restored.moves).toHaveLength(0)

  expect(
    restored.placement.some(
      (entry: any) =>
        entry.itemNo === result.item.itemNo &&
        entry.binCode === result.item.binCode,
    ),
  ).toBeTruthy()
})

test('Undoes multiple stock moves individually', async ({ page }) => {
  const { scenario, detail } = await createScenario(page, uniqueScenarioName())

  expect(detail.placement.length).toBeGreaterThanOrEqual(2)

  const first = await makeValidMove(page, scenario, detail)

  const afterFirstMove = await getScenarioDetail(page, scenario)

  const secondItem = afterFirstMove.placement.find(
    (entry: any) => entry.itemNo !== first.item.itemNo,
  )

  expect(secondItem).toBeTruthy()

  const secondDestination = getDifferentDestination(
    afterFirstMove,
    secondItem.binCode,
  )

  expect(secondDestination).toBeTruthy()

  const secondResponse = await postMove(page, scenario, [
    {
      itemNo: secondItem.itemNo,
      fromBinCode: secondItem.binCode,
      toBinCode: secondDestination,
    },
  ])

  expect(secondResponse.status()).toBe(201)
  const afterSecondMove = await secondResponse.json()
  expect(afterSecondMove.changes).toHaveLength(2)
  const firstUndo = await undoMove(page, scenario)
  expect(firstUndo.ok()).toBeTruthy()
  const afterFirstUndo = await firstUndo.json()
  expect(afterFirstUndo.changes).toHaveLength(1)

  expect(
    afterFirstUndo.placement.some(
      (entry: any) =>
        entry.itemNo === secondItem.itemNo &&
        entry.binCode === secondItem.binCode,
    ),
  ).toBeTruthy()

  expect(
    afterFirstUndo.placement.some(
      (entry: any) =>
        entry.itemNo === first.item.itemNo &&
        entry.binCode === first.destination,
    ),
  ).toBeTruthy()

  const secondUndo = await undoMove(page, scenario)

  expect(secondUndo.ok()).toBeTruthy()

  const afterSecondUndo = await secondUndo.json()

  expect(afterSecondUndo.changes).toHaveLength(0)
  expect(afterSecondUndo.moves).toHaveLength(0)

  expect(
    afterSecondUndo.placement.some(
      (entry: any) =>
        entry.itemNo === first.item.itemNo &&
        entry.binCode === first.item.binCode,
    ),
  ).toBeTruthy()

  expect(
    afterSecondUndo.placement.some(
      (entry: any) =>
        entry.itemNo === secondItem.itemNo &&
        entry.binCode === secondItem.binCode,
    ),
  ).toBeTruthy()
})

test('Compares baseline and scenario picking times', async ({ page }) => {
  const { scenario } = await createScenario(page, uniqueScenarioName())

  const date = '2026-11-16'

  const response = await page.request.get(
    `${scenario.collectionUrl}/${scenario.id}/picking-times?date=${date}`,
  )

  expect(response.ok()).toBeTruthy()

  const result = await response.json()

  expect(result.date).toBe(date)
  expect(result.orderCount).toBeGreaterThanOrEqual(0)
  expect(result.changedOrderCount).toBe(0)
  expect(result.scenario).toEqual(result.baseline)
  expect(result.scenario.totalS).toBeGreaterThanOrEqual(0)
  expect(result.baseline.totalS).toBeGreaterThanOrEqual(0)
})

test('Switches between scenarios', async ({ page }) => {
  const suffix = Date.now().toString().slice(-8)
  const first = `A-${suffix}`
  const second = `B-${suffix}`

  await openScenarioNavigation(page)

  const navigation = page.getByRole('navigation', { name: 'Scenarios' })

  await createScenarioInCurrentPage(page, first)
  await createScenarioInCurrentPage(page, second)

  await navigation.locator(`button[title="${first}"]`).click()

  await expect(navigation.locator('[aria-current="page"]')).toContainText(first)

  await navigation.locator(`button[title="${second}"]`).click()

  await expect(navigation.locator('[aria-current="page"]')).toContainText(
    second,
  )
})

test('Retains the scenario after page reload', async ({ page }) => {
  const name = uniqueScenarioName()

  await createScenario(page, name)

  await expect(
    page.getByRole('heading', { name: 'Items in this scenario' }),
  ).toBeVisible()

  await page.reload()

  const navigation = page.getByRole('navigation', { name: 'Scenarios' })

  await expect(navigation).toBeVisible()
  await expect(navigation.getByText(name, { exact: true })).toBeVisible()

  const scenarioButton = navigation.locator(`button[title="${name}"]`)

  if (await scenarioButton.count()) {
    await scenarioButton.click()
  }

  await expect(navigation.locator('[aria-current="page"]')).toContainText(name)

  await expect(
    page.getByRole('heading', { name: 'Items in this scenario' }),
  ).toBeVisible()
})

test('Rejects a stock move to an invalid destination', async ({ page }) => {
  const { scenario, detail } = await createScenario(page, uniqueScenarioName())

  const source = detail.placement[0]

  expect(source).toBeTruthy()

  const invalidBinCode = 'INVALID-E2E-BIN'

  const response = await postMove(page, scenario, [
    {
      itemNo: source.itemNo,
      fromBinCode: source.binCode,
      toBinCode: invalidBinCode,
    },
  ])

  expect(response.status()).toBe(400)

  const body = await response.json()

  expect(body.message).toBe(`Bin ${invalidBinCode} is not in the layout.`)

  expect(body.issues).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        path: 'moves.0.toBinCode',
        message: `unknown bin ${invalidBinCode}`,
      }),
    ]),
  )

  const persisted = await getScenarioDetail(page, scenario)

  expect(persisted.changes).toHaveLength(0)
  expect(persisted.moves).toHaveLength(0)
})
