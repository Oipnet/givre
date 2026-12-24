/** La version installée en arrière-plan, qui attend l'accord de la personne. */
const waiting = shallowRef<ServiceWorker | null>(null)

/** Enregistre le service worker et guette les nouvelles versions. À appeler une fois, au démarrage. */
export async function watchUpdates() {
  // Absent en HTTP, sauf sur localhost.
  if (!('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.register('/sw.js')

  function announce() {
    const worker = registration.waiting
    // Sans version active, c'est la première installation : rien à annoncer.
    if (!worker || !navigator.serviceWorker.controller) return
    waiting.value = worker
    worker.addEventListener('statechange', () => {
      // Appliquée depuis un autre onglet, ou remplacée par une version plus récente.
      if (waiting.value === worker) waiting.value = null
    }, { once: true })
  }

  announce()
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') announce()
    })
  })
  // Une appli installée reste ouverte des jours : revenir dessus vaut une ouverture.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration.update().catch(() => {})
  })
}

/** Une nouvelle version ne s'applique jamais seule : le rechargement ferait perdre une saisie. */
export function useAppUpdate() {
  /** Active la nouvelle version et recharge cet onglet, pas les autres. */
  async function apply() {
    const worker = waiting.value
    if (!worker) return
    await new Promise<void>((resolve) => {
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated') resolve()
      })
      worker.postMessage({ type: 'SKIP_WAITING' })
    })
    window.location.reload()
  }

  /** Remet à la prochaine ouverture. */
  function dismiss() {
    waiting.value = null
  }

  return { ready: computed(() => waiting.value !== null), apply, dismiss }
}
