import { expect, test } from '@playwright/test'

test('l’accueil joint Symfony en passant par le serveur Nuxt', async ({ page, baseURL }) => {
  const origins = new Set<string>()
  page.on('request', request => origins.add(new URL(request.url()).origin))

  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Givre' })).toBeVisible()
  await expect(page.getByText('Le service répond.')).toBeVisible()
  expect([...origins]).toEqual([new URL(baseURL!).origin])
})
