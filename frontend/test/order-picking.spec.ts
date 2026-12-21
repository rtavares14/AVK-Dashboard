import { test, expect } from '@playwright/test'

async function selectTestDate(page) {
  await page.goto('/')

  const dateInput = page.locator('#orders-date')

  await expect(dateInput).toBeVisible()
  await dateInput.fill('2026-11-16')

  // Wait until the order list has finished loading.
  await expect(page.getByRole('button', { name: /SO26-10542/ })).toBeVisible()
}

test('Opens the Orders panel', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByTestId('orders-panel')).toBeVisible()
})

test('Selects a picking date', async ({ page }) => {
  await page.goto('/')

  const dateInput = page.locator('#orders-date')

  await expect(dateInput).toBeVisible()
  await dateInput.fill('2026-12-20')

  await expect(dateInput).toHaveValue('2026-12-20')
})


test('Selects an order', async ({ page }) => {
  await selectTestDate(page)

  const order = page.getByRole('button', {
    name: /SO26-10542/,
  })

  await order.click()

  await expect(order).toHaveAttribute('aria-pressed', 'true')

  await expect(
    page.getByRole('button', { name: 'Show route steps' }),
  ).toBeVisible()
})

test('Expands the order route steps', async ({ page }) => {
  await selectTestDate(page)

  await page
    .getByRole('button', {
      name: /SO26-10542/,
    })
    .click()

  await page
    .getByRole('button', {
      name: 'Show route steps',
    })
    .click()

  await expect(page.getByText(/Route steps ·/)).toBeVisible()

  await expect(
    page.getByRole('button', { name: /Select pick 1:/ }),
  ).toBeVisible()
})

test('Selects a route step', async ({ page }) => {
  await selectTestDate(page)

  await page
    .getByRole('button', {
      name: /SO26-10542/,
    })
    .click()

  await page
    .getByRole('button', {
      name: 'Show route steps',
    })
    .click()

  const routeStep = page.getByRole('button', {
    name: /Select pick 1:/,
  })

  await routeStep.click()

  await expect(routeStep).toHaveAttribute('aria-pressed', 'true')
})

test('Clears the previous selection when selecting another order', async ({
  page,
}) => {
  await selectTestDate(page)

  const firstOrder = page.getByRole('button', {
    name: /SO26-10542/,
  })

  const secondOrder = page.getByRole('button', {
    name: /SO26-11038/,
  })

  await firstOrder.click()
  await expect(firstOrder).toHaveAttribute('aria-pressed', 'true')

  await secondOrder.click()

  await expect(secondOrder).toHaveAttribute('aria-pressed', 'true')
  await expect(firstOrder).toHaveAttribute('aria-pressed', 'false')
})

test('Displays the order picking route', async ({ page }) => {
  await selectTestDate(page)

  await page
    .getByRole('button', {
      name: /SO26-10542/,
    })
    .click()

  await page
    .getByRole('button', {
      name: 'Show route steps',
    })
    .click()

  await expect(page.getByText(/Route steps ·/)).toBeVisible()

  await expect(
    page.getByRole('button', { name: /Select pick 1:/ }),
  ).toBeVisible()
})

test('Displays the order picking times', async ({ page }) => {
  await selectTestDate(page)

  const order = page.getByRole('button', { name: /SO26-10542/ })

  await expect(order).not.toContainText('Calculating...', {
    timeout: 20_000,
  })

  const timeBar = order.locator('[aria-label^="Drive "]')

  await expect(timeBar).toBeVisible()

  await expect(timeBar).toHaveAttribute(
    'aria-label',
    /Drive .* picking .* return .* total/,
  )
})

test('Diagnostic: find orders with unassigned bins', async ({
  page,
}) => {
  const ordersResponsePromise = page.waitForResponse((response) => {
    const url = new URL(response.url())

    return (
      url.pathname.endsWith('/orders') &&
      url.searchParams.get('date') === '2026-11-16' &&
      response.request().method() === 'GET'
    )
  })

  await selectTestDate(page)

  const response = await ordersResponsePromise
  const body = await response.json()

  const orders = body.orders ?? body.data?.orders ?? []

  const matches = orders
    .filter((order) =>
      order.products?.some((product) => product.binCode === null),
    )
    .map((order) => ({
      orderNo: order.orderNo,
      orderId: order.orderId,
      products: order.products.filter((product) => product.binCode === null),
    }))

  console.log('Orders with unassigned bins:', JSON.stringify(matches, null, 2))
})

test('Updates orders when the picking date changes', async ({
  page,
}) => {
  await page.goto('/')

  const dateInput = page.locator('#orders-date')

  await dateInput.fill('2026-12-20')
  await expect(dateInput).toHaveValue('2026-12-20')

  await dateInput.fill('2026-12-21')
  await expect(dateInput).toHaveValue('2026-12-21')
})

test('Selects a different picking step', async ({ page }) => {
  await selectTestDate(page)

  await page.getByRole('button', { name: /SO26-11038/ }).click()

  await page.getByRole('button', { name: 'Show route steps' }).click()

  const firstStep = page.getByRole('button', {
    name: /Select pick 1:/,
  })
  const secondStep = page.getByRole('button', {
    name: /Select pick 2:/,
  })

  await expect(firstStep).toBeVisible()
  await expect(secondStep).toBeVisible()

  await firstStep.click()
  await expect(firstStep).toHaveAttribute('aria-pressed', 'true')

  await secondStep.click()
  await expect(secondStep).toHaveAttribute('aria-pressed', 'true')
  await expect(firstStep).toHaveAttribute('aria-pressed', 'false')
})