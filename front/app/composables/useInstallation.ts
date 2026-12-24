/** Proposition d'installation de Chrome et d'Edge, absente des types du DOM. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const prompt = shallowRef<InstallPromptEvent | null>(null)
const installed = ref(false)

/** Garde la proposition du navigateur jusqu'à ce que la personne touche « Installer ». À appeler une fois, au démarrage. */
export function watchInstallation() {
  installed.value = isInstalledApp()
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt.value = event as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => {
    installed.value = true
    prompt.value = null
  })
}

/** L'installation sur l'écran d'accueil. `canInstall` : le navigateur sait le faire en un geste. */
export function useInstallation() {
  async function install() {
    const event = prompt.value
    // Une proposition ne sert qu'une fois ; après un refus, le navigateur en envoie une autre plus tard.
    prompt.value = null
    await event?.prompt()
  }

  return { installed: readonly(installed), canInstall: computed(() => prompt.value !== null), install }
}
