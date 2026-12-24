import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/composants')
  await expect(page.getByRole('heading', { name: 'Composants' })).toBeVisible()
})

test('« −1 » sort une unité, et « Annuler » la remet', async ({ page }) => {
  const row = page.getByRole('button', { name: /^\d+ Steaks hachés/ })
  const message = page.getByText('Steaks hachés : il en reste 2')

  await page.getByRole('button', { name: 'Sortir 1 Steaks hachés' }).click({ clickCount: 2 })
  await expect(row).toContainText('2')
  await expect(message).toBeVisible()

  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(row).toContainText('3')
  await expect(message).toBeHidden()
})

test('« Annuler » reste 6 secondes après la dernière sortie', async ({ page }) => {
  await page.clock.install()
  const takeOut = page.getByRole('button', { name: 'Sortir 1 Steaks hachés' })
  const undo = page.getByRole('button', { name: 'Annuler' })

  await takeOut.click()
  await page.clock.runFor(4000)
  await takeOut.click()
  await page.clock.runFor(5000)
  await expect(undo).toBeVisible()
  await page.clock.runFor(1500)
  await expect(undo).toBeHidden()
})

test('un tiroir sans article est affiché comme vide', async ({ page }) => {
  await expect(page.getByRole('region', { name: 'Tiroir 2' })).toContainText('Ce tiroir est vide.')
})

test('la quantité s’arrête à ses limites', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Haricots verts' })
  const less = group.getByRole('button', { name: /Un de moins/ })
  const more = group.getByRole('button', { name: /Un de plus/ })

  await more.click()
  await more.click()
  await expect(group.getByRole('status')).toHaveText('5')
  await expect(more).toBeDisabled()

  for (let i = 0; i < 4; i++) await less.click()
  await expect(group.getByRole('status')).toHaveText('1')
  await expect(less).toBeDisabled()
})

test('les choix et les réglages changent d’état', async ({ page }) => {
  const garage = page.getByRole('button', { name: 'Garage', exact: true })
  await garage.click()
  await expect(garage).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Cuisine', exact: true })).toHaveAttribute('aria-pressed', 'false')

  const summary = page.getByRole('switch', { name: 'Résumé de la semaine' })
  await summary.click()
  await expect(summary).toBeChecked()
})

test('une liste se range avec les flèches', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Monter Tiroir 1 (haut)' })).toBeDisabled()

  await page.getByRole('button', { name: 'Descendre Tiroir 1 (haut)' }).click()

  await expect(page.getByRole('button', { name: 'Monter Tiroir 2' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Monter Tiroir 1 (haut)' })).toBeEnabled()
})

test('un nom déjà utilisé n’est ni proposé ni accepté', async ({ page }) => {
  const garage = page.getByRole('button', { name: 'Garage', exact: true })
  // Seul l'onglet de l'en-tête porte ce nom : la suggestion est retirée.
  await expect(garage).toHaveCount(1)

  await page.getByRole('button', { name: 'Autre nom' }).click()
  const field = page.getByRole('textbox', { name: 'Nom du congélateur' })
  await expect(field).toBeFocused()
  await field.fill(' garage ')
  await field.press('Enter')
  await expect(field).toHaveAccessibleDescription('Ce nom est déjà utilisé.')

  await field.fill('cave')
  await field.press('Enter')
  await expect(field).toBeHidden()
  await expect(page.getByRole('button', { name: 'Cave', exact: true })).toBeHidden()
})

test('un champ en erreur est relié à son message', async ({ page }) => {
  const email = page.getByRole('textbox', { name: 'Votre email' })

  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await expect(email).toHaveAccessibleDescription('Cette adresse n’est pas complète.')
})

test('les actions fréquentes font au moins 56 px', async ({ page }) => {
  for (const name of ['Sortir 1 Steaks hachés', 'Scanner un code-barres', 'Dicter', 'Tout ranger']) {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox()
    expect(box?.width, name).toBeGreaterThanOrEqual(56)
    expect(box?.height, name).toBeGreaterThanOrEqual(56)
  }
})

test('le focus au clavier est visible', async ({ page }) => {
  await page.keyboard.press('Tab')

  await expect(page.getByRole('link', { name: 'Retour' })).toBeFocused()
  await expect(page.getByRole('link', { name: 'Retour' })).toHaveCSS('outline-style', 'solid')
})

test('l’écran ne déborde pas en largeur', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('le thème suit le réglage du téléphone', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)

  await page.emulateMedia({ colorScheme: 'light' })
  expect(await background()).toBe('rgb(255, 255, 255)')
  await page.emulateMedia({ colorScheme: 'dark' })
  expect(await background()).toBe('rgb(6, 20, 31)')
})
