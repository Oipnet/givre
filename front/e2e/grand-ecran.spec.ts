import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Freezer } from '../shared/types/household'
import type { Item } from '../shared/types/item'
import { replay, replayShopping } from '../app/lib/replay'
import type { Change } from '../shared/types/sync'
import { answerDictation, answerMeals, answerPhotos, answerSync, fakeSpeech } from './helpers'

// Seule la mise en page est vérifiée ici : les réponses du serveur sont simulées.
const freezers: Freezer[] = [
  { id: 'cuisine', name: 'Cuisine', compartments: [{ id: 'c1', name: 'Tiroir 1 (haut)' }, { id: 'c2', name: 'Tiroir 2 (bas)' }] },
  { id: 'garage', name: 'Garage', compartments: [{ id: 'g1', name: 'Tiroir' }] },
]
const items: Item[] = [{
  id: 'i1',
  compartmentId: 'g1',
  name: 'Pavés de saumon',
  category: 'fish',
  frozenOn: '2026-12-01',
  bestBefore: '2099-06-01',
  bestBeforeManual: false,
  weight: null,
  addedBy: 'Arnaud',
  quantity: 4,
  balance: 4,
  photoId: null,
  barcode: null,
}]
const responses = {
  '/api/me': { id: 'arnaud', email: 'arnaud@example.com', firstName: 'Arnaud' },
  '/api/households': [{ id: 'foyer', name: 'La maison' }],
  '/api/households/foyer/invitations': [],
  '/api/households/foyer/members': [{ id: 'm1', userId: 'arnaud', firstName: 'Arnaud', role: 'owner' }],
}

async function signIn(page: Page, changes: Partial<Record<keyof typeof responses, unknown>> = {}, stock = items) {
  await answerSync(page, { freezers, items: stock })
  for (const [path, json] of Object.entries({ ...responses, ...changes })) {
    await page.route(url => url.pathname === path, route => route.fulfill({ json }))
  }
}

async function box(locator: Locator) {
  await expect(locator).toBeVisible()
  return (await locator.boundingBox())!
}

async function expectSideBySide(left: Locator, right: Locator) {
  // Un volet qui s'ouvre déplace le stock : les deux mesures se refont jusqu'à venir du même affichage.
  await expect(async () => {
    const [a, b] = [await box(left), await box(right)]
    expect(a.x + a.width).toBeLessThanOrEqual(b.x)
  }).toPass({ timeout: 5_000 })
}

test('la connexion place le formulaire à côté du dessin', async ({ page }) => {
  await page.goto('/connexion')

  await expectSideBySide(page.getByRole('banner'), page.getByRole('textbox', { name: 'Votre email' }))
  expect((await box(page.getByRole('banner'))).height).toBe(page.viewportSize()!.height)
})

test('l’assistant garde son bouton sous le contenu', async ({ page }) => {
  await signIn(page, { '/api/households': [] })
  await page.goto('/bienvenue')

  const field = page.getByRole('textbox', { name: 'Nom du foyer' })
  const next = page.getByRole('button', { name: 'Continuer' })
  await expectSideBySide(page.getByRole('banner'), next)
  expect((await box(next)).y - (await box(field)).y).toBeLessThan(300)
})

test('le foyer montre ses membres et ses congélateurs côte à côte', async ({ page }) => {
  await signIn(page)
  await page.goto('/foyer')

  await expectSideBySide(page.getByRole('heading', { name: 'Membres' }), page.getByRole('heading', { name: 'Congélateurs' }))
  await page.getByRole('link', { name: /^Garage/ }).click()
  await expect(page).toHaveURL('/congelateurs/garage')
})

test('l’accueil montre tous les congélateurs côte à côte', async ({ page }) => {
  await signIn(page)
  await page.goto('/')

  await expectSideBySide(page.getByRole('heading', { name: 'Cuisine' }), page.getByRole('heading', { name: 'Garage' }))
  await expect(page.getByText('Pavés de saumon')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Congélateurs' })).toBeHidden()
})

test('« / » place le curseur dans le champ, qui le garde pendant la recherche', async ({ page }) => {
  await signIn(page)
  await page.goto('/')
  const field = page.getByRole('textbox', { name: 'Chercher ou ajouter' })
  const products = page.getByRole('list', { name: 'Produits à ajouter' })
  await expect(field).toBeVisible()

  await page.keyboard.press('/')
  await expect(field).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Garage' })).toBeVisible()

  await page.keyboard.type('saumon')
  await expect(field).toHaveValue('saumon')
  await expect(field).toBeFocused()
  await expect(products).toContainText('Pavés de saumon')
  await expect(page.getByRole('heading', { name: 'Oui, il en reste 4' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'En stock' })).toContainText('Garage, Tiroir')

  await field.clear()
  await expect(products).toBeHidden()
  await expect(page.getByText('Pavés de saumon')).toBeVisible()
})

test('la fiche s’ouvre dans un volet, à côté du stock', async ({ page }) => {
  await signIn(page)
  await page.goto('/')
  const row = page.getByRole('button', { name: /^4 Pavés de saumon/ })
  const sheet = page.getByRole('complementary', { name: 'Fiche du produit' })

  await row.click()
  await expect(sheet.getByRole('heading', { name: 'Pavés de saumon' })).toBeVisible()
  await expectSideBySide(row, sheet)
  await expect(row).toHaveAttribute('aria-current', 'true')

  await sheet.getByRole('link', { name: 'Modifier' }).click()
  await expect(page).toHaveURL('/produits/i1/modifier')
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(sheet).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(page).toHaveURL('/')
})

test('sortir la dernière unité ferme le volet, et « Annuler » reste proposé', async ({ page }) => {
  await signIn(page, {}, [{ ...items[0]!, quantity: 1, balance: 1 }])
  await page.goto('/?produit=i1')
  const sheet = page.getByRole('complementary')

  await sheet.getByRole('button', { name: 'Sortir 1' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('button', { name: 'Annuler' })).toBeVisible()
})

test('un produit cherché se range dans le volet, sans quitter la recherche', async ({ page }) => {
  await signIn(page)
  await page.goto('/')
  await page.getByRole('textbox', { name: 'Chercher ou ajouter' }).fill('3 saumon')
  await page.getByRole('list', { name: 'Produits à ajouter' }).getByRole('button', { name: /Pavés de saumon/ }).click()

  const sheet = page.getByRole('complementary', { name: 'Produit à ranger' })
  await expect(sheet.getByRole('button', { name: 'Ranger' })).toBeInViewport()
  await expectSideBySide(page.getByRole('heading', { name: 'Oui, il en reste 4' }), sheet)

  await sheet.getByRole('button', { name: 'Fermer le volet' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Oui, il en reste 4' })).toBeVisible()
})

test('le même produit cherché avec un autre nombre change celui du volet', async ({ page }) => {
  await signIn(page)
  await page.goto('/')
  const search = page.getByRole('textbox', { name: 'Chercher ou ajouter' })
  const quantity = page.getByRole('complementary', { name: 'Produit à ranger' }).getByRole('textbox', { name: /^Quantité/ })
  await search.fill('4 gâteaux')
  await search.press('Enter')
  await expect(quantity).toHaveValue('4')
  await search.fill('2 gâteaux')
  await search.press('Enter')
  await expect(quantity).toHaveValue('2')
})

test('une fenêtre trop étroite pour le volet ouvre la page', async ({ page }) => {
  await signIn(page)
  await page.goto('/?produit=i1')
  await expect(page.getByRole('complementary')).toBeVisible()

  await page.setViewportSize({ width: 800, height: 900 })
  await expect(page).toHaveURL('/produits/i1')
  await expect(page.getByRole('heading', { name: 'Pavés de saumon' })).toBeVisible()
})

test('la dictée s’ouvre dans le volet, à côté du stock', async ({ page }) => {
  await fakeSpeech(page, { heard: 'j’ai pris un pavé de saumon et mis une glace' })
  await answerDictation(page, [{ name: 'pavé de saumon', action: 'exit' }, { name: 'Glace' }])
  await signIn(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Dicter', exact: true }).click()

  const sheet = page.getByRole('complementary', { name: 'Dictée' })
  await expectSideBySide(page.getByRole('heading', { name: 'Garage' }), sheet)
  await expect(sheet).toContainText('j’ai pris un pavé de saumon')
  await sheet.getByRole('button', { name: 'J’ai fini' }).click()
  await expect(sheet.getByRole('heading', { name: 'Ce qui sort' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Ranger et sortir' }).click()

  await expect(page).toHaveURL('/')
  await expect(sheet).toBeHidden()
  await expect(page.getByText('1 produit rangé, 1 sorti')).toBeVisible()
})

test('une photo se dépose dans le volet, puis ses produits se vérifient à côté du stock', async ({ page }) => {
  await answerPhotos(page, [{ name: 'Pavés de saumon', category: 'fish', quantity: 2 }])
  await signIn(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Ajouter par photo' }).click()

  const sheet = page.getByRole('complementary', { name: 'Ajout par photo' })
  await expectSideBySide(page.getByRole('heading', { name: 'Garage' }), sheet)
  const image = await page.evaluateHandle(async () => {
    const canvas = document.createElement('canvas')
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve))
    const transfer = new DataTransfer()
    transfer.items.add(new File([blob!], 'courses.png', { type: 'image/png' }))
    return transfer
  })
  await sheet.getByText('Déposez une photo ici').dispatchEvent('drop', { dataTransfer: image })

  await expect(sheet.getByRole('heading', { name: 'Pavés de saumon' })).toBeVisible()
  await expect(sheet).toContainText('Il y en a déjà 4.')
  await sheet.getByRole('button', { name: 'Ranger 2 produits' }).click()
  await expect(page).toHaveURL('/')
  await expect(sheet).toBeHidden()
  await expect(page.getByText('2 produits rangés, photo effacée')).toBeVisible()
})

test('les idées de repas s’ouvrent dans le volet, et leurs produits se voient dans le stock', async ({ page }) => {
  await answerMeals(page, [{ name: 'Saumon au four', minutes: 25, products: [{ name: 'Pavés de saumon', quantity: 1, perPerson: true }], extras: ['Citron'], steps: ['Cuire au four.'] }])
  await signIn(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Idées de repas' }).click()

  const sheet = page.getByRole('complementary', { name: 'Idées de repas' })
  await expectSideBySide(page.getByRole('heading', { name: 'Garage' }), sheet)
  await sheet.getByRole('button', { name: /Saumon au four/ }).click()
  await expect(sheet.getByRole('heading', { name: 'Saumon au four' })).toBeVisible()
  await expect(page.locator('[aria-current=true]')).toContainText('Pavés de saumon')

  await sheet.getByRole('button', { name: 'Toutes les idées' }).click()
  await sheet.getByRole('button', { name: /Saumon au four/ }).click()
  await sheet.getByRole('button', { name: 'Sortir 2 du stock' }).click()
  await expect(page).toHaveURL('/')
  await expect(sheet).toBeHidden()
  await expect(page.getByText('2 sortis pour le repas')).toBeVisible()
})

test('les courses se font dans le volet, et le stock suit à côté', async ({ page }) => {
  await signIn(page)
  // Ce serveur-ci retient ce qu'on lui envoie : la liste passe par lui.
  const received: Change[] = []
  await answerSync(page, (changes) => {
    received.push(...changes)
    return { freezers, items: replay(items, received), shopping: replayShopping([], received) }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Courses' }).click()

  const sheet = page.getByRole('complementary', { name: 'Liste de courses' })
  await expectSideBySide(page.getByRole('heading', { name: 'Garage' }), sheet)
  await sheet.getByRole('textbox', { name: 'Ajouter à la liste' }).fill('2 pavés de saumon')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Courses, 1 à acheter' })).toBeVisible()
  await sheet.getByRole('checkbox', { name: 'Pavés de saumon' }).click()

  await sheet.getByRole('button', { name: 'J’ai fini mes courses' }).click()
  await expect(sheet.getByRole('heading', { name: 'Ranger les courses' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Revenir à la liste' }).click()
  await sheet.getByRole('button', { name: 'J’ai fini mes courses' }).click()
  await sheet.getByRole('button', { name: 'Tout ranger' }).click()

  await expect(page).toHaveURL('/')
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Courses rangées : 2 de plus au congélateur')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Pavés de saumon|^6/ })).toContainText('6')
})
