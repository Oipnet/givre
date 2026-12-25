import type { BrowserContext, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { openWith } from './helpers'

// Le service worker n'existe que dans l'appli construite, pas avec « nuxt dev ».
let built = false
test.beforeAll(async ({ request }) => {
  built = (await request.get('/sw.js')).headers()['content-type']?.includes('javascript') ?? false
})

/** Clé publique inventée, au format d'une vraie : 65 octets dont le premier vaut 4. */
const PUBLIC_KEY = `B${'A'.repeat(86)}`

/**
 * Le navigateur des tests n'a pas de service d'envoi : son abonnement est simulé.
 * Le serveur de Givre, lui, reçoit et enregistre vraiment l'abonnement.
 */
async function fakePushService(page: Page, context: BrowserContext, permission: NotificationPermission = 'granted') {
  await page.route('**/api/push', route => route.fulfill({ json: { publicKey: PUBLIC_KEY } }))
  if (permission === 'granted') await context.grantPermissions(['notifications'])
  await page.addInitScript(({ permission, endpoint }) => {
    Object.defineProperty(Notification, 'permission', { get: () => permission })
    Notification.requestPermission = async () => permission
    const key = new Uint8Array(65)
    key[0] = 4
    const subscription = {
      endpoint,
      options: { applicationServerKey: key.buffer },
      getKey: (name: string) => name === 'auth' ? new Uint8Array(16).buffer : key.buffer,
      unsubscribe: async () => {
        sessionStorage.removeItem('abonnement')
        return true
      },
    } as unknown as PushSubscription
    PushManager.prototype.getSubscription = async () => sessionStorage.getItem('abonnement') ? subscription : null
    PushManager.prototype.subscribe = async () => {
      sessionStorage.setItem('abonnement', 'oui')
      return subscription
    }
  }, { permission, endpoint: `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}` })
}

test('les notifications se demandent dans « Notre foyer », et s’arrêtent au même endroit', async ({ page, context }) => {
  test.skip(!built, 'Sans service worker en développement.')
  await fakePushService(page, context)
  await openWith(page, [])
  await page.goto('/foyer')

  const subscribing = page.waitForResponse('**/api/push/subscribe')
  await page.getByRole('button', { name: 'Recevoir les notifications' }).click()
  expect((await subscribing).status()).toBe(204)
  await expect(page.getByText('Cet appareil reçoit les notifications')).toBeVisible()

  // À chaque ouverture, le serveur reçoit le fuseau du moment.
  const renewing = page.waitForRequest('**/api/push/subscribe')
  await page.reload()
  expect((await renewing).postDataJSON()).toMatchObject({ timeZone: 'Europe/Paris' })
  await expect(page.getByText('Cet appareil reçoit les notifications')).toBeVisible()

  // Le réglage reste après une nouvelle ouverture.
  const reminder = page.getByRole('group', { name: 'À finir cette semaine' })
  await expect(reminder.getByLabel('Jour')).toHaveValue('1')
  await expect(reminder.getByLabel('Heure')).toHaveValue('18:00')
  const saved = () => page.waitForResponse(response => response.url().includes('/api/reminders/') && response.ok())
  await Promise.all([saved(), reminder.getByLabel('Jour').selectOption('jeudi')])
  await Promise.all([saved(), reminder.getByLabel('Heure').fill('19:15').then(() => reminder.getByLabel('Heure').blur())])
  await page.reload()
  await expect(reminder.getByLabel('Jour')).toHaveValue('4')
  await expect(reminder.getByLabel('Heure')).toHaveValue('19:15')

  await Promise.all([saved(), reminder.getByRole('switch').click()])
  await page.reload()
  await expect(reminder.getByRole('switch')).not.toBeChecked()
  await expect(reminder.getByLabel('Jour')).toBeHidden()

  const unsubscribing = page.waitForResponse('**/api/push/unsubscribe')
  await page.getByRole('button', { name: 'Arrêter sur cet appareil' }).click()
  expect((await unsubscribing).status()).toBe(204)
  await expect(page.getByRole('button', { name: 'Recevoir les notifications' })).toBeVisible()
})

test('des notifications refusées sont expliquées', async ({ page, context }) => {
  test.skip(!built, 'Sans service worker en développement.')
  await fakePushService(page, context, 'denied')
  await openWith(page, [])
  await page.goto('/foyer')

  await expect(page.getByText('Les notifications de Givre sont bloquées sur cet appareil.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Recevoir les notifications' })).toBeHidden()
})

test('sur iPhone, Givre demande d’abord d’être installée', async ({ page }) => {
  await openWith(page, [])
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: false }))
  await page.goto('/foyer')

  await expect(page.getByText('Sur iPhone, installez d’abord Givre pour recevoir les notifications.')).toBeVisible()
  await page.getByRole('link', { name: 'Installer Givre' }).click()
  await expect(page.getByText('activez les notifications')).toBeVisible()
})

test('une notification reçue s’affiche, et la toucher ouvre sa page', async ({ page, context, baseURL }) => {
  test.skip(!built, 'Sans service worker en développement.')
  await context.grantPermissions(['notifications'])
  await openWith(page, [{ name: 'Petits pois', quantity: 2 }])
  await page.evaluate(async () => void await navigator.serviceWorker.ready)
  // Rechargée, la page est contrôlée par le service worker, comme à toute ouverture suivante.
  await page.reload()

  const devtools = await context.newCDPSession(page)
  const registered = new Promise<string>((resolve) => {
    devtools.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      if (registrations[0]) resolve(registrations[0].registrationId)
    })
  })
  await devtools.send('ServiceWorker.enable')
  await devtools.send('ServiceWorker.deliverPushMessage', {
    origin: new URL(baseURL!).origin,
    registrationId: await registered,
    data: JSON.stringify({ title: 'À finir en priorité', body: 'Petits pois.', path: '/?q=&filtre=soon', topic: 'to_finish' }),
  })

  const shown = () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    return (await registration.getNotifications()).map(({ title, body, tag }) => ({ title, body, tag }))
  })
  await expect.poll(shown).toEqual([{ title: 'À finir en priorité', body: 'Petits pois.', tag: 'to_finish' }])

  await context.serviceWorkers()[0]!.evaluate(async () => {
    const worker = self as unknown as ServiceWorkerGlobalScope
    // Sans vrai toucher, le navigateur refuse de passer la fenêtre au premier plan.
    WindowClient.prototype.focus = async function () {
      return this
    }
    const [notification] = await worker.registration.getNotifications()
    worker.dispatchEvent(new NotificationEvent('notificationclick', { notification: notification! }))
  })
  await expect(page).toHaveURL('/?q=&filtre=soon')
  await expect(page.getByRole('button', { name: 'À finir', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await shown()).toEqual([])
})
