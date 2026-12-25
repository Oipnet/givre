export default defineNuxtPlugin(() => {
  watchInstallation()
  // Le service worker n'existe qu'après une construction. S'il manque, l'appli marche avec le réseau.
  if (import.meta.dev) return
  watchUpdates().catch(() => {})
  // Sans réseau, la prochaine ouverture s'en chargera.
  useNotifications().renew().catch(() => {})
})
