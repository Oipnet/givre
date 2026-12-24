import type { Change, SyncRequest, SyncResponse } from '../../shared/types/sync'

/** Nombre de changements par envoi. Le serveur en accepte jusqu'à 500. */
export const BATCH_SIZE = 100

/** Ce que l'appareil garde : sa copie des données du serveur, et la file des changements à envoyer. */
export interface SyncStore {
  /** Les plus anciens changements de la file, et le `cursor` de la dernière réponse enregistrée. */
  read: (limit: number) => Promise<{ since: string | null, changes: Change[] }>
  /**
   * Retire de la file les changements envoyés et enregistre la réponse, avec son `cursor`, en une seule transaction :
   * une fermeture de l'appli entre les deux compterait un mouvement deux fois à l'écran, ou pas du tout.
   */
  commit: (sent: Change[], response: SyncResponse) => Promise<void>
}

/**
 * Prépare la synchronisation d'un appareil. La fonction rendue envoie la file, puis enregistre ce qui a changé ailleurs.
 *
 * Elle échoue si l'envoi échoue. La file reste alors intacte, et l'appel suivant renvoie les mêmes changements :
 * le serveur reconnaît ceux qu'il a déjà enregistrés.
 *
 * Deux appels ne se croisent jamais : une réponse ancienne pourrait remplacer une plus récente.
 * Un appel fait pendant une synchronisation la prolonge d'un tour.
 */
export function createSynchronizer(store: SyncStore, send: (request: SyncRequest) => Promise<SyncResponse>): () => Promise<void> {
  let running: Promise<void> | undefined
  let requested = false

  async function exchange() {
    let { since, changes } = await store.read(BATCH_SIZE)
    // Même sans rien à envoyer, un premier échange apporte les changements des autres.
    do {
      await store.commit(changes, await send({ since, sentAt: new Date().toISOString(), changes }));
      ({ since, changes } = await store.read(BATCH_SIZE))
    } while (changes.length)
  }

  async function run() {
    try {
      while (requested) {
        requested = false
        await exchange()
      }
    }
    finally {
      running = undefined
    }
  }

  return () => {
    requested = true
    return running ??= run()
  }
}
