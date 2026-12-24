/** Lit les données de l'appareil avant le premier écran, puis choisit quand synchroniser. */
export default defineNuxtPlugin(async () => {
  const { store } = useLocal()
  const { syncSoon } = useSync()

  try {
    await store.refresh()
  }
  catch (cause) {
    throw createError({ fatal: true, message: 'Givre ne peut rien enregistrer sur cet appareil. Quittez la navigation privée ou libérez de la place, puis rouvrez l’appli.', cause })
  }

  window.addEventListener('online', syncSoon)
  // Sans réseau, l'essai échoue tout de suite, et l'accueil le montre.
  window.addEventListener('offline', syncSoon)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncSoon()
  })
})
