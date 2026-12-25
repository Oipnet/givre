import type { APIRequestContext, Page } from '@playwright/test'
import type { DictatedProduct } from '../shared/types/dictation'
import type { Item, NewItem, NewMovement } from '../shared/types/item'
import type { SeenProduct } from '../shared/types/photo'
import type { MealIdea, MealRequest } from '../shared/types/meal'
import type { Change, SyncRequest, SyncResponse } from '../shared/types/sync'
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

/** Nombre de changements que l'appareil n'a pas encore envoyés. */
export const countWaiting = (page: Page) => page.evaluate(() => new Promise<number>((resolve, reject) => {
  const opening = indexedDB.open('givre')
  opening.onerror = () => reject(opening.error)
  opening.onsuccess = () => {
    const counting = opening.result.transaction('queue').objectStore('queue').count()
    counting.onsuccess = () => {
      opening.result.close()
      resolve(counting.result)
    }
  }
}))

/** Simule la réponse du serveur à toute synchronisation. */
export function answerSync(page: Page, response: Partial<SyncResponse> | ((changes: Change[]) => Partial<SyncResponse>)) {
  return page.route('**/api/households/*/sync', (route) => {
    const { changes } = route.request().postDataJSON() as SyncRequest
    const json: SyncResponse = {
      cursor: 'simulé',
      reset: true,
      refused: [],
      adjusted: [],
      items: [],
      movements: [],
      freezers: [],
      labelFormats: [],
      shopping: [],
      ...(typeof response === 'function' ? response(changes) : response),
    }
    return route.fulfill({ json })
  })
}

/** Les articles du foyer, tels que le serveur les a enregistrés, une fois la file de l'appareil envoyée. */
export async function readItems(page: Page): Promise<Item[]> {
  // Après une coupure, l'envoi reprend au bout de quelques secondes.
  await expect.poll(() => countWaiting(page), { timeout: 15_000 }).toBe(0)
  const [household] = await (await page.request.get('/api/households')).json()
  return (await page.request.get(`/api/households/${household.id}/items`)).json()
}

/** Un foyer et ses articles, rangés dans l'emplacement `place` (compté depuis 0) du congélateur. */
export async function openWith(page: Page, stock: { name: string, quantity: number }[], place = 0) {
  const email = await signUpWithFreezers(page, ['Cuisine'])
  const [household] = await (await page.request.get('/api/households')).json()
  const [freezer] = await (await page.request.get(`/api/households/${household.id}/freezers`)).json()

  // Le serveur refuse une modification qui ne vient pas d'une page de Givre.
  const headers = { origin: new URL(page.url()).origin }

  // Rangés il y a une minute : une correction faite aussitôt passerait pour l'annulation de l'ajout.
  const occurredAt = new Date(Date.now() - 60_000).toISOString()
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
      barcode: null,
    }
    const entry: NewMovement = { id: uuidv7(), itemId: item.id, type: 'entry', quantity, occurredAt, device: uuidv7() }
    expect((await page.request.post('/api/items', { headers, data: item })).ok()).toBe(true)
    expect((await page.request.post('/api/movements', { headers, data: entry })).ok()).toBe(true)
  }
  await page.reload()
  return email
}

/** Remplace la reconnaissance vocale du navigateur : elle entend `heard`, ou échoue avec `error`. */
export function fakeSpeech(page: Page, { heard = '', error = '' }: { heard?: string, error?: string }) {
  return page.addInitScript(({ heard, error }) => {
    class FakeRecognition {
      onresult?: (event: unknown) => void
      onerror?: (event: unknown) => void
      onend?: () => void

      start() {
        setTimeout(() => {
          if (error) {
            this.onerror?.({ error })
            this.onend?.()
          }
          else {
            this.onresult?.({ results: [[{ transcript: heard }]] })
          }
        }, 50)
      }

      stop() {
        this.onend?.()
      }

      abort() {}
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition })
  }, { heard, error })
}

/** Simule l'analyse d'une phrase. Aucun test n'appelle Claude. */
export function answerDictation(page: Page, products: Partial<DictatedProduct>[]) {
  return page.route('**/api/households/*/dictations', route => route.fulfill({
    json: { products: products.map(product => ({ action: 'entry', quantity: 1, weight: null, category: 'other', compartmentId: null, ...product })) },
  }))
}

/** Simule la recherche d'idées de repas, et garde les demandes reçues. Aucun test n'appelle Claude. */
export async function answerMeals(page: Page, ...answers: MealIdea[][]) {
  const requests: MealRequest[] = []
  await page.route('**/api/households/*/meal-ideas', (route) => {
    const ideas = answers[Math.min(requests.length, answers.length - 1)]
    requests.push(route.request().postDataJSON())
    return route.fulfill({ json: { ideas } })
  })
  return requests
}

/** Simule la lecture des photos, la dernière réponse valant pour les suivantes. Aucun test n'appelle Claude. Rend les images reçues. */
export async function answerPhotos(page: Page, ...answers: (Partial<SeenProduct>[] | number)[]) {
  const images: (Buffer | null)[] = []
  await page.route('**/api/households/*/photo-readings', (route) => {
    const answer = answers[Math.min(images.length, answers.length - 1)]!
    images.push(route.request().postDataBuffer())
    if (typeof answer === 'number') return route.fulfill({ status: answer, json: { message: 'Échec simulé' } })
    return route.fulfill({
      json: { products: answer.map(product => ({ name: null, description: 'Sachet', quantity: 1, weight: null, category: 'other', freezable: true, ...product })) },
    })
  })
  return images
}
