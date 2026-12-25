import type { AddressInfo } from 'node:net'
import type { Page } from '@playwright/test'
import { createServer, request as forward } from 'node:http'
import { expect, test } from '@playwright/test'
import { fillRegistration, newEmail, openWith, readLink } from './helpers'

// Le service worker n'existe que dans l'appli construite, pas avec « nuxt dev ».
let built = false
test.beforeAll(async ({ request }) => {
  built = (await request.get('/sw.js')).headers()['content-type']?.includes('javascript') ?? false
})

/** Se fait passer pour un iPhone, où `standalone` dit si Givre est ouverte depuis l'écran d'accueil. */
const asIphone = (page: Page, standalone: boolean) =>
  page.addInitScript(value => Object.defineProperty(navigator, 'standalone', { value }), standalone)

const serviceWorkerReady = (page: Page) => page.evaluate(async () => void await navigator.serviceWorker.ready)

test('l’appli décrit son installation, et ses icônes existent', async ({ page, request }) => {
  await page.goto('/installer')
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifest = await (await request.get(href!)).json()

  expect(manifest).toMatchObject({ name: 'Givre', display: 'standalone', start_url: '/' })
  const images = [manifest, ...manifest.shortcuts].flatMap(({ icons }: { icons: { src: string }[] }) => icons.map(({ src }) => src))
  const icons = [...images, await page.locator('link[rel=apple-touch-icon]').getAttribute('href')]
  for (const icon of icons) expect((await request.get(icon)).headers()['content-type'], icon).toBe('image/png')
})

test('un raccourci de l’icône ouvre son écran, d’où l’on revient à l’accueil', async ({ page, request }) => {
  await openWith(page, [])
  const { shortcuts } = await (await request.get('/manifest.webmanifest')).json()
  expect(shortcuts.map(({ name }: { name: string }) => name)).toEqual(['Scanner', 'Dicter', 'Liste de courses'])

  for (const { url } of shortcuts) {
    await page.goto(url)
    await page.getByRole('link', { name: /^(Retour|Fermer)/ }).or(page.getByRole('button', { name: /^(Retour|Fermer)/ })).first().click()
    await expect(page, url).toHaveURL('/')
  }
})

test('l’appli s’ouvre sans réseau après une première visite', async ({ page, context }) => {
  test.skip(!built, 'Sans service worker en développement.')
  await page.goto('/installer')
  await serviceWorkerReady(page)
  await context.setOffline(true)

  await page.goto('/composants')
  await expect(page.getByRole('heading', { name: 'Composants' })).toBeVisible()
  await page.goto('/')
  await expect(page.getByRole('alert')).toHaveText('Le service est momentanément indisponible.')

  // Les données ne viennent jamais du service worker.
  expect(await page.evaluate(() => fetch('/api/me').then(() => 'réponse', () => 'échec'))).toBe('échec')
})

test('une nouvelle version attend l’accord de la personne', async ({ page, baseURL }) => {
  test.skip(!built, 'Sans service worker en développement.')
  // Un relais vers l'appli, qui peut changer le service worker comme le ferait une nouvelle version.
  let version = ''
  const target = new URL(baseURL!)
  const relay = createServer((incoming, outgoing) => {
    // Entière et lisible : ni « inchangé » (304), ni compressée.
    const { 'if-none-match': _, 'if-modified-since': __, ...headers } = { ...incoming.headers, 'accept-encoding': 'identity' }
    incoming.pipe(forward({ hostname: target.hostname, port: target.port || 80, path: incoming.url, method: incoming.method, headers }, (answer) => {
      const changed = incoming.url === '/sw.js' && version
      if (changed) delete answer.headers['content-length']
      outgoing.writeHead(answer.statusCode!, answer.headers)
      answer.pipe(outgoing, { end: !changed })
      if (changed) answer.on('end', () => outgoing.end(version))
    }))
  })
  await new Promise<void>(resolve => relay.listen(0, resolve))
  const origin = `http://localhost:${(relay.address() as AddressInfo).port}`

  try {
    await openWith(page, [{ name: 'Petits pois', quantity: 2 }])
    await page.goto(origin)
    await serviceWorkerReady(page)
    await page.reload()
    await expect(page.getByText('Petits pois')).toBeVisible()
    const notice = page.getByText('Une nouvelle version de Givre est prête.')
    await expect(notice).toBeHidden()

    // Une saisie est en cours quand la version arrive : rien ne bouge.
    await page.goto(`${origin}/ajouter?nom=Soupe`)
    const name = page.getByRole('textbox', { name: 'Nom' })
    await name.fill('Soupe de potiron')
    version = '\n// Nouvelle version'
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      await registration.update()
      while (!registration.waiting) await new Promise(resolve => setTimeout(resolve, 50))
    })
    await expect(name).toHaveValue('Soupe de potiron')
    await expect(notice).toBeHidden()

    await page.getByRole('link', { name: 'Retour' }).click()
    await page.getByRole('button', { name: 'Fermer la recherche' }).click()
    await expect(notice).toBeVisible()
    const reloaded = page.waitForEvent('load')
    await page.getByRole('button', { name: 'Mettre à jour' }).click()
    await reloaded
    await expect(page.getByText('Petits pois')).toBeVisible()
    await expect(notice).toBeHidden()
    expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).waiting)).toBeNull()
  }
  finally {
    relay.closeAllConnections()
    relay.close()
  }
})

test('l’installation est expliquée sur iPhone, et Android la propose en un geste', async ({ page }) => {
  await page.goto('/installer')
  await expect(page.getByRole('heading', { name: 'Sur iPhone' })).toBeVisible()
  await expect(page.getByText('Dans Safari, touchez Partager')).toBeVisible()

  await page.evaluate(() => {
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => window.dispatchEvent(new Event('appinstalled')),
    }))
  })
  await page.getByRole('button', { name: 'Installer Givre' }).click()
  await expect(page.getByRole('heading', { name: 'C’est fait' })).toBeVisible()
})

test('sur iPhone, le lien reçu par email connecte l’appli installée', async ({ browser, request }) => {
  const app = await browser.newPage()
  await asIphone(app, true)
  const email = newEmail()
  await app.goto('/inscription')
  await fillRegistration(app, email)

  // L'email ouvre Safari, qui n'utilise pas le lien tout seul.
  const safari = await browser.newPage()
  await asIphone(safari, false)
  await safari.goto(await readLink(request, email))
  await expect(safari.getByRole('button', { name: 'Continuer dans ce navigateur' })).toBeVisible()
  const link = await safari.getByRole('textbox', { name: 'Lien de connexion' }).inputValue()

  const field = app.getByRole('textbox', { name: 'Lien reçu' })
  await field.fill('bonjour')
  await app.getByRole('button', { name: 'Se connecter' }).click()
  await expect(field).toHaveAccessibleDescription('Ce n’est pas un lien de connexion à Givre.')
  await field.fill(link)
  await app.getByRole('button', { name: 'Se connecter' }).click()
  await expect(app).toHaveURL('/bienvenue')
})
