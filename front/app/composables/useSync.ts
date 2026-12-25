import { FetchError } from 'ofetch'
import type { Connection } from '~/lib/local'
import { countChanges } from '~/lib/local'
import { createSynchronizer } from '~/lib/sync'

const FIRST_RETRY = 5_000
const LAST_RETRY = 60_000
/** Au-delà, un envoi en cours se voit. */
const SLOW = 3_000
const TIMEOUT = 20_000

const connection = ref<Connection>('ok')
let current: { householdId: string, run: () => Promise<void> } | undefined
let retryDelay = FIRST_RETRY
let retryTimer: ReturnType<typeof setTimeout> | undefined

/** Les échanges avec le serveur : ils envoient la file, puis enregistrent ce qui a changé ailleurs. */
export function useSync() {
  const { data, store } = useLocal()
  const waiting = computed(() => countChanges(data.value.queue))

  /** Échoue si le serveur ne répond pas. Un nouvel essai est alors déjà prévu. */
  async function sync(): Promise<void> {
    const household = data.value.household
    if (!household) throw new Error('Aucun foyer chargé.')
    const { id } = household
    if (current?.householdId !== id) {
      current = {
        householdId: id,
        run: createSynchronizer(store.syncStore(id), body =>
          $fetch<SyncResponse>(`/api/households/${id}/sync`, { method: 'POST', body, retry: 0, timeout: TIMEOUT })),
      }
    }

    const slow = setTimeout(() => {
      if (connection.value === 'ok') connection.value = 'slow'
    }, SLOW)
    try {
      await current.run()
      connection.value = 'ok'
      clearTimeout(retryTimer)
      retryTimer = undefined
      retryDelay = FIRST_RETRY
      // Le réseau est là : les phrases dictées et les photos prises sans lui peuvent être lues.
      void useDictation().readKept()
      void usePhotos().readKept()
    }
    catch (error) {
      await handle(error, id)
      throw error
    }
    finally {
      clearTimeout(slow)
    }
  }

  async function handle(error: unknown, householdId: string) {
    const status = error instanceof FetchError ? error.statusCode : 0
    if (status === 401) {
      connection.value = 'ok'
      await useAccount().endSession()
      return
    }
    // Un 404 peut aussi venir d'une mise à jour du serveur en cours : la liste des foyers tranche avant d'effacer.
    if (status === 404 && await isLost(householdId)) {
      connection.value = 'ok'
      await navigateTo('/')
      return
    }
    connection.value = status === undefined ? 'offline' : 'unavailable'
    retry()
  }

  async function isLost(householdId: string) {
    try {
      await useHousehold().load()
      return data.value.household?.id !== householdId
    }
    catch {
      return false
    }
  }

  function retry() {
    if (retryTimer) return
    retryTimer = setTimeout(() => {
      retryTimer = undefined
      retryDelay = Math.min(LAST_RETRY, retryDelay * 2)
      syncSoon()
    }, retryDelay)
  }

  /** Sans attendre ni échouer : l'accueil montre ce qui reste à envoyer. */
  function syncSoon() {
    if (data.value.household) sync().catch(() => {})
  }

  /** À l'ouverture d'un écran : la copie de l'appareil suffit. Sans elle, il faut attendre le serveur. */
  async function load() {
    if (data.value.items) syncSoon()
    else await sync()
  }

  return { connection, waiting, sync, syncSoon, load }
}
