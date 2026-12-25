import type { Browser, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { fillRegistration, newEmail, PASSWORD, readLink, signUp } from './helpers'

/** Un propriétaire connecté, sur l'écran de son foyer. */
async function openHousehold(page: Page, baseURL: string) {
  await signUp(page, 'Arnaud')
  const response = await page.request.post('/api/households', { data: { name: 'La maison' }, headers: { origin: new URL(baseURL).origin } })
  expect(response.ok()).toBe(true)
  await page.goto('/foyer')
  await expect(page.getByText('Propriétaire (vous)')).toBeVisible()
}

async function invite(page: Page) {
  await page.getByRole('button', { name: 'Inviter par lien' }).click()
  const field = page.getByRole('textbox', { name: 'Lien à envoyer' })
  await expect(field).toHaveValue(/\/invitation#[0-9a-f]{64}$/)
  return field.inputValue()
}

async function openAsGuest(browser: Browser, link: string) {
  const page = await (await browser.newContext()).newPage()
  await page.goto(link)
  return page
}

test('inviter un proche, qui crée son compte et rejoint le foyer, puis le retirer', async ({ page, browser, baseURL }) => {
  await openHousehold(page, baseURL!)
  const link = await invite(page)

  const guest = await openAsGuest(browser, link)
  await expect(guest.getByRole('heading', { name: 'Rejoindre « La maison »' })).toBeVisible()
  await expect(guest.getByText('Arnaud vous invite')).toBeVisible()
  await guest.getByRole('link', { name: 'Créer un compte' }).click()
  const email = newEmail()
  await fillRegistration(guest, email, 'Sacha')

  // L'email est ouvert dans un autre navigateur que l'invitation.
  const mailBrowser = await openAsGuest(browser, new URL(await readLink(guest.request, email), baseURL).href)
  await mailBrowser.getByRole('button', { name: 'Rejoindre le foyer' }).click()
  await expect(mailBrowser).toHaveURL('/')
  await mailBrowser.getByRole('link', { name: 'Notre foyer' }).click()
  await expect(mailBrowser.getByText('Membre (vous)')).toBeVisible()
  await expect(mailBrowser.getByRole('button', { name: 'Inviter par lien' })).toBeHidden()

  await page.reload()
  await expect(page.getByText('Sacha')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Invitations en attente' })).toBeHidden()
  await page.getByRole('button', { name: 'Retirer : Sacha' }).click()
  await expect(page.getByText('Retirer Sacha du foyer ?')).toBeVisible()
  await page.getByRole('button', { name: 'Retirer : Sacha' }).click()
  await expect(page.getByText('Sacha')).toBeHidden()
})

test('une personne qui a déjà un compte rejoint le foyer avec son mot de passe', async ({ page, browser, baseURL }) => {
  const guest = await openAsGuest(browser, new URL('/inscription', baseURL).href)
  const email = await signUp(guest, 'Sacha')
  await guest.context().clearCookies()

  await openHousehold(page, baseURL!)
  await guest.goto(await invite(page))
  await guest.getByRole('link', { name: 'J’ai déjà un compte' }).click()
  await guest.getByRole('button', { name: 'Utiliser un mot de passe' }).click()
  await guest.getByRole('textbox', { name: 'Votre email' }).fill(email)
  await guest.getByLabel('Votre mot de passe').fill(PASSWORD)
  await guest.getByRole('button', { name: 'Se connecter' }).click()

  await guest.getByRole('button', { name: 'Rejoindre le foyer' }).click()
  await expect(guest).toHaveURL('/')
})

test('un lien annulé ne sert plus', async ({ page, browser, baseURL }) => {
  await openHousehold(page, baseURL!)
  const link = await invite(page)

  await page.getByRole('button', { name: 'Annuler : Nouveau lien' }).click()
  await expect(page.getByRole('heading', { name: 'Lien d’invitation' })).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Invitations en attente' })).toBeHidden()

  const guest = await openAsGuest(browser, link)
  await expect(guest.getByRole('alert')).toHaveText('Cette invitation a expiré, a été annulée ou a déjà servi. Demandez un autre lien.')
})

test('sur un serveur sans inscription libre, la page le dit, sauf à une personne invitée', async ({ page }) => {
  await page.route('**/api/auth/registration-status', route => route.fulfill({ json: { open: false } }))

  await page.goto('/connexion')
  await page.getByRole('link', { name: 'Créer un compte' }).click()
  await expect(page.getByText('Les comptes se créent sur invitation.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Créer mon compte' })).toBeHidden()

  await page.goto('/invitation')
  await page.goto(`/inscription#${'a'.repeat(64)}`)
  await expect(page.getByRole('button', { name: 'Créer mon compte' })).toBeVisible()
})
