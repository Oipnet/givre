import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { SyncRequest, SyncResponse } from '../shared/types/sync'
import { openWith, readItems } from './helpers'

const takeOut = (page: Page, name: string) => page.getByRole('button', { name: `Sortir 1 ${name}` })
const undo = (page: Page) => page.getByRole('button', { name: 'Annuler' })
const drawer = (page: Page, name = 'Tiroir 1 (haut)') => page.getByRole('region', { name })

test('deux appuis rapides sortent deux unités, et « Annuler » les remet', async ({ page }) => {
  await openWith(page, [{ name: 'Steaks hachés', quantity: 4 }])

  await takeOut(page, 'Steaks hachés').click({ clickCount: 2 })
  await expect(page.getByText('Steaks hachés : il en reste 2')).toBeVisible()
  await expect(drawer(page)).toContainText(/2\s*Steaks hachés/)
  await expect.poll(async () => (await readItems(page))[0]!.balance).toBe(2)

  await undo(page).click()
  await expect(drawer(page)).toContainText(/4\s*Steaks hachés/)
  await expect(undo(page)).toBeHidden()
  await expect.poll(async () => (await readItems(page))[0]!.balance).toBe(4)

  await page.reload()
  await expect(drawer(page)).toContainText(/4\s*Steaks hachés/)
})

test('« Annuler » marche aussi avant la réponse du serveur', async ({ page }) => {
  await openWith(page, [{ name: 'Soupe', quantity: 3 }])
  let answer = () => {}
  const slow = new Promise<void>((resolve) => {
    answer = resolve
  })
  await page.waitForLoadState('networkidle')
  await page.route('**/api/households/*/sync', async (route) => {
    await slow
    await route.continue()
  }, { times: 1 })

  await takeOut(page, 'Soupe').click()
  await expect(drawer(page)).toContainText(/2\s*Soupe/)
  await undo(page).click()
  await expect(drawer(page)).toContainText(/3\s*Soupe/)

  answer()
  expect((await readItems(page))[0]!.balance).toBe(3)
})

test('le dernier garde sa ligne le temps d’annuler, sans toucher l’article suivant', async ({ page }) => {
  await openWith(page, [{ name: 'Lasagnes', quantity: 1 }, { name: 'Soupe', quantity: 3 }])

  await takeOut(page, 'Lasagnes').click()
  await expect(page.getByText('Lasagnes : c’était le dernier')).toBeVisible()
  await expect(takeOut(page, 'Lasagnes')).toBeDisabled()
  await expect(drawer(page)).toContainText(/0\s*Lasagnes.*3\s*Soupe/)

  await expect(undo(page)).toBeHidden({ timeout: 8000 })
  await expect(drawer(page)).not.toContainText('Lasagnes')
  await expect(drawer(page)).toContainText(/3\s*Soupe/)
})

test('« −1 » sort du lot le plus urgent, puis du suivant, sans que la ligne bouge', async ({ page }) => {
  // Les dates limites se suivent dans l'ordre de cette liste.
  await openWith(page, [{ name: 'Pain', quantity: 1 }, { name: 'Soupe', quantity: 1 }, { name: 'Pain', quantity: 2 }])
  await expect(drawer(page)).toContainText(/3\s*Pain.*1\s*Soupe/)

  await takeOut(page, 'Pain').click({ clickCount: 2 })
  await expect(page.getByText('Pain : il en reste 1')).toBeVisible()
  await expect(drawer(page)).toContainText(/1\s*Pain.*1\s*Soupe/)
  const stock = async () => (await readItems(page)).toSorted((a, b) => a.id < b.id ? -1 : 1).map(({ balance }) => balance)
  await expect.poll(stock).toEqual([0, 1, 1])

  await undo(page).click()
  await expect(drawer(page)).toContainText(/3\s*Pain/)
  await expect.poll(stock).toEqual([1, 1, 2])
})

test('le message ne gêne pas un deuxième appui en bas de l’écran', async ({ page }) => {
  await openWith(page, [{ name: 'Pain', quantity: 5 }], 2)
  const button = takeOut(page, 'Pain')
  await button.waitFor()

  // Le « −1 » vient juste au-dessus de la barre du bas, là où le message s'affiche.
  const bar = (await page.getByRole('textbox', { name: 'Chercher ou ajouter' }).boundingBox())!
  const before = (await button.boundingBox())!
  await page.setViewportSize({ width: 412, height: Math.round(page.viewportSize()!.height - (bar.y - before.y - before.height - 30)) })
  const { x, y, width, height } = (await button.boundingBox())!
  const target = [x + width / 2, y + height / 2] as const

  await page.mouse.click(...target)
  await expect(undo(page)).toBeVisible()
  const covered = (await undo(page).boundingBox())!
  expect(target[1]).toBeGreaterThan(covered.y)
  expect(target[1]).toBeLessThan(covered.y + covered.height)
  await page.mouse.click(...target)

  await expect(page.getByText('Pain : il en reste 3')).toBeVisible()
})

test('une sortie refusée par le serveur revient à l’écran, avec un avis, et n’arrête pas la suivante', async ({ page }) => {
  await openWith(page, [{ name: 'Glace', quantity: 2 }, { name: 'Soupe', quantity: 3 }])
  const glace = (await readItems(page)).find(({ name }) => name === 'Glace')
  await page.route('**/api/households/*/sync', async (route) => {
    const request = route.request().postDataJSON() as SyncRequest
    const refused = request.changes.filter(change => change.kind === 'movement' && change.movement.itemId === glace!.id)
    const response = await route.fetch({ postData: { ...request, changes: request.changes.filter(change => !refused.includes(change)) } })
    const json = await response.json() as SyncResponse
    await route.fulfill({ json: { ...json, refused: refused.map(({ id }) => ({ id, message: 'Cette sortie est refusée.' })) } })
  })

  await takeOut(page, 'Glace').click()
  await takeOut(page, 'Soupe').click()
  const notice = page.getByRole('alert').filter({ hasText: 'Glace : Cette sortie est refusée.' })
  await expect(notice).toBeVisible()
  await expect(drawer(page)).toContainText(/2\s*Glace.*2\s*Soupe/)
  expect((await readItems(page)).map(({ name, balance }) => [name, balance])).toEqual(expect.arrayContaining([['Glace', 2], ['Soupe', 2]]))

  await notice.getByRole('button', { name: 'Compris' }).click()
  await expect(notice).toBeHidden()
  await page.reload()
  await expect(drawer(page)).toContainText('Glace')
  await expect(notice).toBeHidden()
  await page.unrouteAll({ behavior: 'wait' })
})

test('« −1 » marche aussi dans la recherche, et la réponse suit', async ({ page }) => {
  await openWith(page, [{ name: 'Lasagnes', quantity: 1 }, { name: 'Soupe', quantity: 3 }])
  const answer = page.getByRole('heading', { level: 1 })
  const results = page.getByRole('region', { name: 'En stock' })
  const field = page.getByRole('textbox', { name: 'Chercher ou ajouter' })

  await field.click()
  await field.fill('soupe')
  await takeOut(page, 'Soupe').click()
  await expect(answer).toHaveText('Oui, il en reste 2')

  await field.fill('lasagnes')
  await takeOut(page, 'Lasagnes').click()
  await expect(answer).toHaveText('Non, il n’y en a plus')
  await expect(results).toContainText(/0\s*Lasagnes/)
  await undo(page).click()
  await expect(answer).toHaveText('Oui, il en reste 1')
  await expect.poll(async () => (await readItems(page)).map(({ balance }) => balance).sort()).toEqual([1, 2])
})
