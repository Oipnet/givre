import type { APIRequestContext, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8025'
const PASSWORD = 'un mot de passe solide'

const newEmail = () => `camille-${crypto.randomUUID()}@example.com`

async function readLink(request: APIRequestContext, email: string) {
  const inbox = `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`
  let id = ''
  await expect(async () => {
    id = (await (await request.get(inbox)).json()).messages[0].ID
  }).toPass({ timeout: 10_000 })

  const { Text: text } = await (await request.get(`${MAILPIT_URL}/api/v1/message/${id}`)).json()
  const url = new URL(/https?:\S+/.exec(text)![0])
  return url.pathname + url.hash
}

async function register(page: Page, email: string) {
  await page.goto('/inscription')
  await page.getByRole('textbox', { name: 'Votre prénom' }).fill('Camille')
  await page.getByRole('textbox', { name: 'Votre email' }).fill(email)
  await page.getByRole('switch', { name: 'Choisir un mot de passe' }).click()
  await page.getByLabel('Votre mot de passe').fill(PASSWORD)
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.getByRole('heading', { name: 'Regardez vos emails' })).toBeVisible()
}

test('sans connexion, l’accueil mène à la connexion, et tout passe par le serveur Nuxt', async ({ page, baseURL }) => {
  const origins = new Set<string>()
  page.on('request', request => origins.add(new URL(request.url()).origin))

  await page.goto('/')

  await expect(page).toHaveURL('/connexion')
  await expect(page.getByRole('heading', { name: 'Givre' })).toBeVisible()
  expect([...origins]).toEqual([new URL(baseURL!).origin])
})

test('s’inscrire, rester connecté, se déconnecter, revenir avec le mot de passe', async ({ page, request }) => {
  const email = newEmail()
  await register(page, email)
  const link = await readLink(request, email)
  await page.goto(link)
  await expect(page.getByRole('heading', { name: 'Bonjour Camille' })).toBeVisible()

  const cookies = await page.context().cookies()
  expect(cookies).toHaveLength(2)
  expect(cookies.every(cookie => cookie.httpOnly && cookie.sameSite === 'Strict' && cookie.expires > 0)).toBe(true)

  // Le jeton d'accès a expiré : la session continue sans rien demander.
  await page.context().clearCookies({ name: 'givre_access' })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Bonjour Camille' })).toBeVisible()

  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL('/connexion')
  expect(await page.context().cookies()).toEqual([])

  await page.goto(link)
  await expect(page.getByRole('alert')).toHaveText('Ce lien a expiré ou a déjà servi. Demandez-en un autre.')
  await page.getByRole('link', { name: 'Demander un autre lien' }).click()

  await page.getByRole('button', { name: 'Utiliser un mot de passe' }).click()
  await page.getByRole('textbox', { name: 'Votre email' }).fill(email)
  await page.getByLabel('Votre mot de passe').fill('raté')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('alert')).toHaveText('Email ou mot de passe incorrect.')
  await page.getByLabel('Votre mot de passe').fill(PASSWORD)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { name: 'Bonjour Camille' })).toBeVisible()
})

test('une erreur de saisie est affichée sous son champ', async ({ page }) => {
  await page.goto('/connexion')
  await page.getByRole('textbox', { name: 'Votre email' }).fill('camille')
  await page.getByRole('button', { name: 'Recevoir un lien de connexion' }).click()

  await expect(page.getByRole('textbox', { name: 'Votre email' })).toHaveAccessibleDescription('Cet email n’est pas valide.')
})

test('un autre site ne peut pas agir à la place de la personne', async ({ request }) => {
  const response = await request.post('/api/auth/logout', { headers: { origin: 'https://ailleurs.example' } })

  expect(response.status()).toBe(403)
})
