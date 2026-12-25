import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { answerDictation, fakeSpeech, openWith, readItems } from './helpers'

const drawer = (page: Page) => page.getByRole('region', { name: 'Tiroir 1 (haut)' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page) => page.getByRole('textbox', { name: 'Ce que vous rangez ou sortez' })
const waiting = (page: Page) => page.locator('section').filter({ has: page.getByRole('heading', { name: /^Phrase/ }) })

/** Écrit une phrase quand le micro manque. */
async function write(page: Page, text: string) {
  await button(page, 'Dicter').click()
  await field(page).fill(text)
  await button(page, 'Continuer').click()
}

test('dicter une phrase, la vérifier, tout ranger puis tout annuler', async ({ page }) => {
  await fakeSpeech(page, { heard: '3 steaks hachés et des haricots verts' })
  await answerDictation(page, [{ name: 'Steaks hachés', quantity: 3, category: 'meat' }, { name: 'Haricots verts', category: 'vegetables' }, { name: 'Glace' }])
  await openWith(page, [{ name: 'Pain', quantity: 2 }])

  await button(page, 'Dicter').click()
  await expect(page.getByText('Je vous écoute')).toBeVisible()
  await expect(page.getByText('3 steaks hachés et des haricots verts')).toBeVisible()
  await button(page, 'J’ai fini').click()

  await expect(page.getByRole('heading', { name: 'C’est bien ça ?' })).toBeVisible()
  await expect(page.getByText('« 3 steaks hachés et des haricots verts »')).toBeVisible()
  await expect(page.getByText('Cuisine, Tiroir 1 (haut)')).toHaveCount(3)
  await expect(page.getByText(/À finir avant le/)).toHaveCount(3)
  await page.getByRole('button', { name: 'Un de plus, Steaks hachés' }).click()
  await button(page, 'Retirer').last().click()
  await button(page, 'Modifier').last().click()
  await page.getByRole('textbox', { name: 'Nom' }).fill('Haricots plats')
  await button(page, 'Tout ranger').click()

  await expect(page).toHaveURL('/')
  await expect(page.getByText('2 produits rangés')).toBeVisible()
  await expect(drawer(page)).toContainText(/4\s*Steaks hachés/)
  await expect(drawer(page)).toContainText(/1\s*Haricots plats/)
  await expect(drawer(page)).not.toContainText('Glace')

  await button(page, 'Annuler').click()
  await expect(drawer(page)).not.toContainText('Steaks')
  await expect(drawer(page)).not.toContainText('Haricots')
  expect((await readItems(page)).filter(({ balance }) => balance).map(({ name, balance }) => [name, balance])).toEqual([['Pain', 2]])
})

test('une seule phrase range et sort', async ({ page }) => {
  await fakeSpeech(page, { error: 'not-allowed' })
  await answerDictation(page, [{ name: 'Glace', quantity: 2 }, { name: 'soupe', action: 'exit' }, { name: 'Pizza', action: 'exit' }])
  await openWith(page, [{ name: 'Soupe de potiron', quantity: 4 }, { name: 'Soupe de légumes', quantity: 1 }])

  await button(page, 'Dicter').click()
  await expect(page.getByText(/Givre n’a pas accès au micro/)).toBeVisible()
  await field(page).fill('j’ai mis deux glaces, pris une soupe et une pizza')
  await field(page).press('Enter')

  await expect(page.getByRole('heading', { name: 'Ce qui sort' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Ce qui entre' })).toBeVisible()
  await expect(page.getByText('Rien de ce nom dans le stock : rien ne sortira.')).toBeVisible()
  await button(page, 'Soupe de légumes').click()
  await expect(page.getByText('Il en reste 1.')).toBeVisible()
  await button(page, 'Ranger et sortir').click()

  await expect(page.getByText('1 produit rangé, 1 sorti')).toBeVisible()
  await expect(drawer(page)).toContainText(/2\s*Glace/)
  await expect(drawer(page)).toContainText(/4\s*Soupe de potiron/)
  await button(page, 'Annuler').click()
  await expect(drawer(page)).toContainText(/1\s*Soupe de légumes/)
  await expect(drawer(page)).not.toContainText('Glace')
})

test('une phrase incomprise laisse saisir ses produits, sans perdre le texte', async ({ page }) => {
  await fakeSpeech(page, { error: 'no-speech' })
  await page.route('**/api/households/*/dictations', route => route.fulfill({ status: 422, json: { message: 'Incompris' } }))
  await openWith(page, [{ name: 'Pain', quantity: 2 }])
  await write(page, 'trucs du marché')

  await expect(page.getByText(/Givre n’a pas compris cette phrase/)).toBeVisible()
  await expect(page.getByText('« trucs du marché »')).toBeVisible()
  await button(page, 'Tout ranger').click()
  await expect(page.getByText('Donnez un nom au produit.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Nom' }).fill('Girolles')
  await button(page, 'Tout ranger').click()
  await expect(drawer(page)).toContainText(/1\s*Girolles/)
})

test('sans réseau, la phrase attend, se corrige, puis se vérifie au retour', async ({ page }) => {
  await fakeSpeech(page, { error: 'network' })
  await openWith(page, [{ name: 'Pain', quantity: 2 }])
  await expect(drawer(page)).toContainText('Pain')
  await page.route('**/api/**', route => route.abort())

  await button(page, 'Dicter').click()
  await expect(page.getByText(/La reconnaissance de la voix demande du réseau/)).toBeVisible()
  await field(page).fill('trois lasagne')
  await button(page, 'Continuer').click()
  await expect(waiting(page)).toContainText('« trois lasagne »')

  // L'appli fermée puis rouverte la retrouve.
  await page.goto('/')
  await expect(waiting(page)).toContainText('Phrase en attente du réseau')
  await button(page, 'Modifier').click()
  await expect(field(page)).toHaveValue('trois lasagne')
  await field(page).fill('trois lasagnes')
  await button(page, 'Continuer').click()
  await expect(waiting(page)).toContainText('« trois lasagnes »')

  await button(page, 'Supprimer').click()
  await expect(waiting(page)).toBeHidden()
  await button(page, 'Annuler').click()
  await expect(waiting(page)).toBeVisible()

  await page.unroute('**/api/**')
  await answerDictation(page, [{ name: 'Lasagnes', quantity: 3 }])
  await expect(waiting(page)).toContainText('Phrase à vérifier', { timeout: 15_000 })
  await button(page, 'Vérifier').click()
  await button(page, 'Tout ranger').click()
  await expect(drawer(page)).toContainText(/3\s*Lasagnes/)
  await expect(waiting(page)).toBeHidden()
})

test('l’adresse non sécurisée propose d’écrire', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { value: false }))
  await openWith(page, [{ name: 'Pain', quantity: 2 }])
  await button(page, 'Dicter').click()
  await expect(page.getByText(/adresse sécurisée/)).toBeVisible()
  await expect(field(page)).toBeFocused()
})
