import { expect, test } from '@playwright/test'
import { signUp } from './helpers'

test('l’assistant crée le foyer, ses congélateurs et leurs tiroirs', async ({ page }) => {
  await signUp(page)
  const next = page.getByRole('button', { name: 'Continuer' })

  const household = page.getByRole('textbox', { name: 'Nom du foyer' })
  await household.fill(' ')
  await next.click()
  await expect(household).toHaveAccessibleDescription('Donnez un nom au foyer.')
  await household.fill('Chez nous')
  await household.press('Enter')

  await expect(page.getByText('Étape 2 sur 3')).toBeVisible()
  await expect(next).toBeDisabled()
  await page.getByRole('button', { name: 'Cuisine', exact: true }).click()
  await page.getByRole('button', { name: 'Cave', exact: true }).click()
  await page.getByRole('button', { name: 'Retirer Cave' }).click()
  await page.getByRole('button', { name: 'Freezer du frigo', exact: true }).click()
  await page.getByRole('button', { name: 'Autre nom' }).click()
  await page.getByRole('textbox', { name: 'Nom du congélateur' }).fill('Chalet')
  await next.click()

  await expect(page.getByText('Étape 3 sur 3')).toBeVisible()
  // Le bouton « retour » du téléphone revient d'une étape, sans rien perdre.
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Chalet' })).toBeVisible()
  await next.click()
  await page.getByRole('button', { name: 'Un de moins, Chalet' }).click()
  await page.getByRole('button', { name: 'Ouvrir Givre' }).click()

  await expect(page).toHaveURL('/')
  const drawers = page.getByRole('main').getByRole('heading')
  await expect(drawers).toHaveText(['Tiroir 1 (haut)', 'Tiroir 2', 'Tiroir 3 (bas)'])
  await page.getByRole('button', { name: 'Chalet' }).click()
  await expect(drawers).toHaveText(['Tiroir 1 (haut)', 'Tiroir 2 (bas)'])
  await page.getByRole('button', { name: 'Freezer du frigo' }).click()
  await expect(drawers).toHaveText(['Étagère'])

  // L'assistant ne se rouvre pas.
  await page.goto('/bienvenue')
  await expect(page).toHaveURL('/')
})

test('une même pièce peut avoir deux congélateurs', async ({ page }) => {
  await signUp(page)
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Cuisine', exact: true }).click()
  await page.getByRole('button', { name: 'Cuisine 2', exact: true }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Un de moins, Cuisine 2' }).click()
  await page.getByRole('button', { name: 'Ouvrir Givre' }).click()
  const tabs = page.getByRole('group', { name: 'Congélateurs' }).getByRole('button')
  await expect(tabs).toHaveText(['Cuisine', 'Cuisine 2'])

  await page.goto('/congelateurs')
  await page.getByRole('button', { name: 'Autre nom' }).click()
  await page.getByRole('textbox', { name: 'Nom du congélateur' }).fill('cuisine')
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'cuisine 3' })).toBeVisible()
})

test('ajouter, renommer, ranger et retirer', async ({ page }) => {
  await signUp(page)
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Cuisine', exact: true }).click()
  await page.getByRole('button', { name: 'Garage', exact: true }).click()
  await page.getByRole('button', { name: 'Continuer' }).click()
  await page.getByRole('button', { name: 'Ouvrir Givre' }).click()
  await page.getByRole('link', { name: 'Notre foyer' }).click()
  await page.getByRole('link', { name: 'Congélateurs et tiroirs' }).click()

  await page.getByRole('button', { name: 'Monter Garage' }).click()
  await expect(page.getByRole('button', { name: 'Monter Garage' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Monter Cuisine' })).toBeEnabled()
  await page.getByRole('link', { name: 'Garage' }).click()

  await page.getByRole('button', { name: 'Ajouter Tiroir 4' }).click()
  await page.getByRole('button', { name: 'Tiroir 4', exact: true }).click()
  await page.getByRole('textbox', { name: 'Nom de l’emplacement' }).fill('Bac à glaçons')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await page.getByRole('button', { name: 'Monter Bac à glaçons' }).click()
  await expect(page.getByRole('button', { name: 'Descendre Bac à glaçons' })).toBeEnabled()
  await page.getByRole('button', { name: 'Tiroir 2', exact: true }).click()
  await page.getByRole('button', { name: 'Retirer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Tiroir 2', exact: true })).toBeHidden()

  await page.getByRole('button', { name: 'Renommer le congélateur' }).click()
  await page.getByRole('textbox', { name: 'Nom du congélateur' }).fill('Cellier')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { name: 'Cellier' })).toBeVisible()

  await page.goto('/')
  const tabs = page.getByRole('group', { name: 'Congélateurs' }).getByRole('button')
  await expect(tabs).toHaveText(['Cellier', 'Cuisine'])
  await expect(page.getByRole('main').getByRole('heading')).toHaveText(['Tiroir 1 (haut)', 'Bac à glaçons', 'Tiroir 3 (bas)'])

  await page.goto('/congelateurs')
  await page.getByRole('link', { name: 'Cuisine' }).click()
  await page.getByRole('button', { name: 'Retirer le congélateur' }).click()
  await page.getByRole('button', { name: 'Retirer', exact: true }).click()
  await expect(page).toHaveURL('/congelateurs')
  await expect(page.getByRole('link', { name: 'Cellier' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Cuisine' })).toBeHidden()
})

test('avant de retirer un tiroir ou un congélateur plein, choisir où vont ses articles', async ({ page, baseURL }) => {
  await signUp(page)
  // L'écran d'ajout d'un article n'existe pas encore : tout passe par les routes du serveur Nuxt.
  const headers = { origin: new URL(baseURL!).origin }
  const { id } = await (await page.request.post('/api/households', {
    headers,
    data: { name: 'La maison', freezers: [{ name: 'Cuisine', compartments: ['Tiroir 1', 'Tiroir 2'] }, { name: 'Garage', compartments: ['Bac'] }] },
  })).json()
  const [kitchen] = await (await page.request.get(`/api/households/${id}/freezers`)).json()

  // Le serveur Nuxt répond à la place de Symfony tant qu'aucune destination n'est choisie.
  const removals: string[] = []
  await page.route(/\/api\/(compartments|freezers)\/[^/]+$/, async (route) => {
    const url = new URL(route.request().url())
    removals.push(url.pathname + url.search)
    if (route.request().method() !== 'DELETE' || url.search) return route.continue()
    await route.fulfill({ status: 409, json: { statusCode: 409, message: 'Il reste 2 articles ici. Choisissez où les déplacer.' } })
  })

  await page.goto(`/congelateurs/${kitchen.id}`)
  await page.getByRole('button', { name: 'Tiroir 2', exact: true }).click()
  await page.getByRole('button', { name: 'Retirer', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Retirer Tiroir 2' })).toBeVisible()
  await expect(page.getByText('Il reste 2 articles ici. Choisissez où les déplacer.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Garage, Bac' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cuisine, Tiroir 2' })).toBeHidden()
  await page.getByRole('button', { name: 'Cuisine, Tiroir 1' }).click()
  await expect(page.getByRole('button', { name: 'Tiroir 1', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tiroir 2', exact: true })).toBeHidden()
  expect(removals.at(-1)).toBe(`/api/compartments/${kitchen.compartments[1].id}?moveTo=${kitchen.compartments[0].id}`)

  await page.getByRole('button', { name: 'Retirer le congélateur' }).click()
  await page.getByRole('button', { name: 'Retirer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Cuisine, Tiroir 1' })).toBeHidden()
  await page.getByRole('button', { name: 'Garage, Bac' }).click()
  await expect(page).toHaveURL('/congelateurs')
  await expect(page.getByRole('link', { name: 'Cuisine' })).toBeHidden()
})
