import type { APIRequestContext, Page } from '@playwright/test'
import type { Item, NewItem, NewMovement } from '../shared/types/item'
import { expect } from '@playwright/test'
import { uuidv7 } from '../app/lib/uuid'

const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8025'
export const PASSWORD = 'un mot de passe solide'

export const newEmail = () => `camille-${crypto.randomUUID()}@example.com`

/** Attend le dernier email envoyé à cette adresse et rend le lien qu'il contient, sans l'origine. */
export async function readLink(request: APIRequestContext, email: string) {
  const inbox = `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`
  let id = ''
  await expect(async () => {
    id = (await (await request.get(inbox)).json()).messages[0].ID
  }).toPass({ timeout: 10_000 })

  const { Text: text } = await (await request.get(`${MAILPIT_URL}/api/v1/message/${id}`)).json()
  const url = new URL(/https?:\S+/.exec(text)![0])
  return url.pathname + url.hash
}

/** Remplit l'inscription affichée et l'envoie. */
export async function fillRegistration(page: Page, email: string, firstName = 'Camille') {
  await page.getByRole('textbox', { name: 'Votre prénom' }).fill(firstName)
  await page.getByRole('textbox', { name: 'Votre email' }).fill(email)
  await page.getByRole('switch', { name: 'Choisir un mot de passe' }).click()
  await page.getByLabel('Votre mot de passe').fill(PASSWORD)
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.getByRole('heading', { name: 'Regardez vos emails' })).toBeVisible()
}

/** Crée un compte et ouvre son lien : la personne arrive connectée dans l'assistant. */
export async function signUp(page: Page, firstName = 'Camille') {
  const email = newEmail()
  await page.goto('/inscription')
  await fillRegistration(page, email, firstName)
  await page.goto(await readLink(page.request, email))
  await expect(page).toHaveURL('/bienvenue')
  return email
}

/** Crée un compte et son foyer, avec les congélateurs donnés : la personne arrive sur l'accueil. */
export async function signUpWithFreezers(page: Page, freezers: string[]) {
  const email = await signUp(page)
  await page.getByRole('button', { name: 'Continuer' }).click()
  for (const name of freezers) await page.getByRole('button', { name, exact: true }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Ouvrir Givre' }).click()
  await expect(page).toHaveURL('/')
  return email
}

/** Les articles du foyer, tels que le serveur les a enregistrés. */
export async function readItems(page: Page): Promise<Item[]> {
  const [household] = await (await page.request.get('/api/households')).json()
  return (await page.request.get(`/api/households/${household.id}/items`)).json()
}

/** Un foyer et ses articles, rangés dans l'emplacement `place` (compté depuis 0) du congélateur. */
export async function openWith(page: Page, stock: { name: string, quantity: number }[], place = 0) {
  await signUpWithFreezers(page, ['Cuisine'])
  const [household] = await (await page.request.get('/api/households')).json()
  const [freezer] = await (await page.request.get(`/api/households/${household.id}/freezers`)).json()

  // Le serveur refuse une modification qui ne vient pas d'une page de Givre.
  const headers = { origin: new URL(page.url()).origin }

  for (const [index, { name, quantity }] of stock.entries()) {
    const item: NewItem = {
      id: uuidv7(),
      compartmentId: freezer.compartments[place].id,
      name,
      category: 'other',
      frozenOn: '2026-12-01',
      bestBefore: `2030-01-0${index + 1}`,
      bestBeforeManual: true,
      weight: null,
    }
    const entry: NewMovement = { id: uuidv7(), itemId: item.id, type: 'entry', quantity, occurredAt: new Date().toISOString(), device: uuidv7() }
    expect((await page.request.post('/api/items', { headers, data: item })).ok()).toBe(true)
    expect((await page.request.post('/api/movements', { headers, data: entry })).ok()).toBe(true)
  }
  await page.reload()
}
