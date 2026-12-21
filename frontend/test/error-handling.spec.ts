import { test, expect } from '@playwright/test'

test('Handles an unavailable backend', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort('failed'))

  await page.goto('/')

  const ordersPanel = page.getByTestId('orders-panel')
  await expect(ordersPanel).toBeVisible()

  await expect(
    ordersPanel.getByText(
      /unable to connect|network error|server unavailable/i,
    ),
  ).toBeVisible()
})

test('Handles an HTTP 500 response', async ({ page }) => {
  await page.route('**/api/orders**', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Internal server error' }),
    }),
  )

  await page.goto('/')

  const ordersPanel = page.getByTestId('orders-panel')
  await expect(ordersPanel).toBeVisible()

  await expect(
    ordersPanel.getByText(/server error|something went wrong|failed to load/i),
  ).toBeVisible()
})

test('Handles malformed API data', async ({ page }) => {
  await page.route('**/api/orders**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{ invalid json',
    }),
  )

  await page.goto('/')

  await page.getByTestId('orders-panel').waitFor()

  await expect(page.getByTestId('application-error')).toBeVisible()
  await expect(page.getByTestId('orders-panel')).toBeVisible()
})

test('Rejects an invalid import file', async ({ page }) => {
  await page.goto('/')

  await page.getByTestId('order-import-input').setInputFiles({
    name: 'invalid-orders.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('This is not a valid order file'),
  })

  await expect(
    page.getByText(/invalid file|unsupported file|import failed/i),
  ).toBeVisible()
})

test('Handles an API request timeout', async ({ page }) => {
  await page.route('**/api/orders**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 10000))
    await route.abort('timedout')
  })

  await page.goto('/')

  await page.getByTestId('orders-panel').waitFor()

  await expect(
    page.getByText(/timed out|request failed|unable to load/i),
  ).toBeVisible({ timeout: 15000 })

  await expect(page.getByTestId('loading-indicator')).not.toBeVisible()
})

test('Handles a nonexistent scenario', async ({ page }) => {
  await page.route('**/api/scenarios', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        scenarios: [
          {
            id: 999999,
            name: 'Missing scenario',
            isBaseline: false,
          },
        ],
      }),
    }),
  )

  await page.route('**/api/scenarios/999999', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({
        message: 'There is no such scenario.',
      }),
    }),
  )

  await page.goto('/')

  await page.getByTestId('scenario-option-999999').click()

  await expect(
    page.getByText(/could not load the scenario|there is no such scenario/i),
  ).toBeVisible()
})


test('Rejects an invalid stock move', async ({ page }) => {
  await page.route('**/api/scenarios', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        scenarios: [
          { id: 1, name: 'Current setup', isBaseline: true },
          { id: 2, name: 'Test scenario', isBaseline: false },
        ],
      }),
    })
  })

  await page.route('**/api/scenarios/2', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        scenario: {
          id: 2,
          name: 'Test scenario',
          isBaseline: false,
        },
        moves: [],
        placement: [{ itemNo: 'ITEM-001', binCode: 'A-01-1-1' }],
        changes: [],
        types: {},
      }),
    })
  })

  await page.route('**/api/scenarios/2/moves', async (route) => {
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({
        message: 'Invalid stock move.',
      }),
    })
  })

  await page.goto('/')
  await page.getByTestId('scenario-option-2').click()

  await page.getByText('Edit bins', { exact: true }).click()
  await expect(page.getByRole('switch', { name: /edit bins/i })).toBeChecked()
  await page.getByTestId('scenario-item-ITEM-001').click()

  const canvas = page.locator('canvas')
  const bounds = await canvas.boundingBox()

  if (!bounds) {
    throw new Error('Warehouse canvas is not visible')
  }

  await page.mouse.click(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  )

  const moveRequest = page.waitForRequest(
    (request) =>
      request.url().endsWith('/api/scenarios/2/moves') &&
      request.method() === 'POST',
  )

  await page.getByRole('button', { name: /confirm move/i }).click()

  const request = await moveRequest

  expect(request.postDataJSON()).toEqual({
    moves: [
      {
        itemNo: 'ITEM-001',
        fromBinCode: 'A-01-1-1',
        toBinCode: expect.any(String),
      },
    ],
  })
})

