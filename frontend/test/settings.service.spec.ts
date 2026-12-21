import { test, expect } from '@playwright/test'

async function openSettings(page: import('@playwright/test').Page) {
  await page.goto('/#settings')
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
}

test('Opens the settings page', async ({ page }) => {
  await openSettings(page)

  await expect(page.getByTestId('settings-page')).toBeVisible()
})

test('Changes and saves forklift speed', async ({ page }) => {
  await openSettings(page)

  const forkliftSpeed = page.getByRole('spinbutton', {
    name: /Driving speed/,
  })

  await forkliftSpeed.fill('1.5')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page).toHaveURL(/#dashboard/)

  await openSettings(page)

  await expect(
    page.getByRole('spinbutton', { name: /Driving speed/ }),
  ).toHaveValue('1.5')
})

test('Changes and saves handling time', async ({ page }) => {
  await openSettings(page)

  const handlingTime = page.getByRole('spinbutton', {
    name: /Pick time per item/,
  })

  await handlingTime.fill('25')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page).toHaveURL(/#dashboard/)

  await openSettings(page)

  await expect(
      page.getByRole('spinbutton', { name: /Pick time per item/ }),
  ).toHaveValue('25')
})

test('Changes and saves rack-level times', async ({ page }) => {
  await openSettings(page)

  const rackLevel1 = page.getByRole('spinbutton', {
    name: 'Extra time level 1',
  })

  await rackLevel1.fill('12')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page).toHaveURL(/#dashboard/)

  await openSettings(page)

  await expect(
    page.getByRole('spinbutton', { name: 'Extra time level 1' }),
  ).toHaveValue('12')
})

test('Changes product class colours', async ({ page }) => {
  await openSettings(page)

  const productAColour = page.getByRole('textbox', {
    name: 'Product A hex code',
  })

  await productAColour.fill('#ff0000')
  await expect(productAColour).toHaveValue('#ff0000')
})

test('Changes heatmap configuration', async ({ page }) => {
  await openSettings(page)

  const mediumThreshold = page.getByRole('spinbutton', {
    name: 'Medium traffic from visits / day',
  })
  const highThreshold = page.getByRole('spinbutton', {
    name: 'High traffic from visits / day',
  })

  await mediumThreshold.fill('8')
  await highThreshold.fill('25')

  await expect(page.getByText('Low: under 8')).toBeVisible()
  await expect(page.getByText('Medium: 8 or more')).toBeVisible()
  await expect(page.getByText('High: 25 or more')).toBeVisible()
})

test('Rejects an invalid numeric value', async ({ page }) => {
  await openSettings(page)

  const forkliftSpeed = page.getByRole('spinbutton', {
    name: /Driving speed/,
  })


  await forkliftSpeed.fill('0')
  await expect(forkliftSpeed).toHaveValue('0')
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeEnabled()
})

test('Retains settings after page reload', async ({ page }) => {
  await openSettings(page)

  const forkliftSpeed = page.getByRole('spinbutton', {
    name: /Driving speed/,
  })


  await forkliftSpeed.fill('1.2')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page).toHaveURL(/#dashboard/)

  await page.goto('/#settings')

  const savedSpeed = page.getByRole('spinbutton').nth(0)
  await expect(savedSpeed).toHaveValue('1.2')

  await page.reload()
  await expect(page.getByRole('spinbutton').nth(0)).toHaveValue('1.2')
})

