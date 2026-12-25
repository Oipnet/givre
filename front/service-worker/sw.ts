import type { PushMessage } from '../shared/types/push'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from '@vite-pwa/workbox-swkit/precaching'
import { NavigationRoute, registerRoute } from '@vite-pwa/workbox-swkit/routing'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Parameters<typeof precacheAndRoute>[0] }

// Il garde l'appli elle-même, jamais les données : /api/ ne passe pas par lui.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(createHandlerBoundToURL('/'), { denylist: [/^\/api\//] }))

// Demandé par useAppUpdate(), quand la personne accepte la nouvelle version.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

// Chaque message doit montrer une notification, sinon le navigateur peut retirer l'abonnement.
self.addEventListener('push', (event) => {
  const { title, body, path, topic } = event.data!.json() as PushMessage
  event.waitUntil(self.registration.showNotification(title, {
    body,
    lang: 'fr',
    icon: '/icones/givre-192.png',
    // Un rappel remplace celui de la semaine d'avant, s'il est encore affiché.
    tag: topic,
    data: path,
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(openPage(new URL(event.notification.data, self.location.origin).href))
})

/** Dans l'appli déjà ouverte si possible. */
async function openPage(url: string) {
  const [app] = await self.clients.matchAll({ type: 'window' })
  if (!app) return self.clients.openWindow(url)
  await app.focus()
  return app.navigate(url)
}
