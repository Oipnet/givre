import type { EntityTable, Table } from 'dexie'
import { Dexie } from 'dexie'
import type { Account } from '../../shared/types/account'
import type { Freezer, Household } from '../../shared/types/household'
import type { Item, Movement } from '../../shared/types/item'
import type { LabelFormat } from '../../shared/types/label'
import type { Change, SyncNotice } from '../../shared/types/sync'
import { latestMovements, replay, replayLabelFormats } from './replay'
import type { SyncStore } from './sync'

/** Un changement refusé, ou enregistré autrement que demandé, à montrer jusqu'à ce que la personne l'ait lu. */
export type Notice = SyncNotice

/** Ce que les écrans lisent. */
export interface LocalData {
  /** Absent sans connexion, ou si le serveur n'accepte plus la session. */
  account?: Account
  household?: Household
  /** Absents tant que le serveur ne les a jamais donnés. */
  items?: Item[]
  freezers?: Freezer[]
  /** Seulement les formats d'étiquettes réglés par le foyer. */
  labelFormats?: LabelFormat[]
  /** Changements à envoyer, dans l'ordre. Ils restent là quand la session se termine. */
  queue: Change[]
  notices: Notice[]
}

/** Le compte, son foyer, et où en est la synchronisation. Une seule ligne. */
interface Session {
  key: 'session'
  account?: Account
  /** Vrai si le serveur n'accepte plus la session : rien ne s'affiche avant une nouvelle connexion. */
  expired: boolean
  household?: Household
  cursor: string | null
  freezers: Freezer[]
  /** Absent d'un appareil qui n'a pas synchronisé depuis l'arrivée des étiquettes. */
  labelFormats?: LabelFormat[]
}

interface Snapshot {
  session: Session
  items: Item[]
  queue: Change[]
  notices: Notice[]
}

const NO_SESSION: Session = { key: 'session', expired: false, cursor: null, freezers: [] }

class Database extends Dexie {
  declare session: EntityTable<Session, 'key'>
  declare items: EntityTable<Item, 'id'>
  declare movements: EntityTable<Movement, 'id'>
  /** `order` garde l'ordre des changements : deux UUID créés à la même milliseconde n'en ont pas. */
  declare queue: Table<Change & { order?: number }, number>
  declare notices: EntityTable<Notice, 'id'>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      session: 'key',
      items: 'id',
      movements: 'id',
      queue: '++order, id',
      notices: 'id',
    })
  }
}

/**
 * Les données gardées par l'appareil : la copie de celles du serveur, et la file des changements à lui envoyer.
 * Les deux restent séparées, et `data` montre l'une rejouée sur l'autre.
 *
 * Un changement est visible dans `data` tout de suite, avant son écriture : un deuxième appui rapide voit le premier.
 */
export class LocalStore {
  data: LocalData = { queue: [], notices: [] }

  private readonly db: Database
  /** Prévient les autres onglets, qui partagent la même base. */
  private readonly channel: BroadcastChannel
  private snapshot: Snapshot = { session: NO_SESSION, items: [], queue: [], notices: [] }
  /** Changements faits ici et absents de `snapshot`. `saved` devient vrai une fois écrits. */
  private readonly recent = new Map<string, { change: Change, saved: boolean }>()
  private reads = 0
  private shownRead = 0

  constructor(private readonly onChange: (data: LocalData) => void = () => {}, name = 'givre') {
    this.db = new Database(name)
    this.channel = new BroadcastChannel(name)
    this.channel.onmessage = () => void this.refresh()
  }

  /** Relit la base. À appeler une fois à l'ouverture ; ensuite, chaque écriture le fait. */
  async refresh(): Promise<void> {
    const read = ++this.reads
    const saved = [...this.recent.values()].filter(({ saved }) => saved)
    const { db } = this
    const snapshot = await db.transaction('r', db.session, db.items, db.queue, db.notices, async (): Promise<Snapshot> => ({
      session: await db.session.get('session') ?? NO_SESSION,
      items: await db.items.toArray(),
      queue: (await db.queue.orderBy('order').toArray()).map(withoutOrder),
      notices: await db.notices.toArray(),
    }))
    // Une lecture plus récente est déjà affichée.
    if (read < this.shownRead) return
    this.shownRead = read
    this.snapshot = snapshot
    // Écrits avant cette lecture, ils y sont, ou ont déjà été envoyés.
    for (const { change } of saved) this.recent.delete(change.id)
    this.show()
  }

  private show() {
    const { session, items, queue: stored, notices } = this.snapshot
    const known = new Set(stored.map(({ id }) => id))
    const queue = [...stored, ...[...this.recent.values()].map(({ change }) => change).filter(({ id }) => !known.has(id))]

    this.data = { queue, notices }
    if (session.account && !session.expired) {
      this.data.account = session.account
      this.data.household = session.household
      if (session.household && session.cursor !== null) {
        this.data.freezers = session.freezers
        this.data.labelFormats = replayLabelFormats(session.labelFormats ?? [], queue)
        this.data.items = replay(items, queue, session.account.firstName)
      }
    }
    this.onChange(this.data)
  }

  private async written() {
    await this.refresh()
    this.channel.postMessage(null)
  }

  /** La personne connectée, d'après le serveur. Les données d'un autre compte sont effacées. */
  async signIn(account: Account): Promise<void> {
    const { db } = this
    await db.transaction('rw', db.tables, async () => {
      const session = await db.session.get('session')
      const same = session?.account?.id === account.id
      if (!same) await this.erase()
      await db.session.put({ ...(same && session ? session : NO_SESSION), account, expired: false })
    })
    await this.written()
  }

  /** La session n'est plus acceptée. La file attend que la même personne se reconnecte. */
  async expire(): Promise<void> {
    await this.db.session.update('session', { expired: true })
    await this.written()
  }

  /**
   * Le foyer courant, d'après le serveur, ou aucun. Les données d'un autre foyer sont effacées :
   * leurs changements ne peuvent plus être envoyés.
   */
  async setHousehold(household: Household | undefined): Promise<void> {
    const { db } = this
    await db.transaction('rw', db.tables, async () => {
      const session = await db.session.get('session')
      if (!session) return
      if (session.household?.id === household?.id) return db.session.put({ ...session, household })

      const lost = countChanges(await db.queue.toArray())
      await this.erase()
      await db.session.put({ ...NO_SESSION, account: session.account, expired: session.expired, household })
      if (lost && session.household) {
        await db.notices.put({ id: session.household.id, message: `Vous n’êtes plus dans le foyer « ${session.household.name} » : ${modifications(lost)} n’${lost > 1 ? 'ont' : 'a'} pas été envoyée${lost > 1 ? 's' : ''}.` })
      }
    })
    await this.written()
  }

  /** Ajoute des changements à la file, tous ou aucun. Ils sont dans `data` au retour, et écrits quand la promesse aboutit. */
  async enqueue(...changes: Change[]): Promise<void> {
    for (const change of changes) this.recent.set(change.id, { change, saved: false })
    this.show()
    try {
      await this.db.transaction('rw', this.db.queue, () => this.db.queue.bulkAdd(changes.map(change => ({ ...change }))))
    }
    catch (error) {
      for (const { id } of changes) this.recent.delete(id)
      this.show()
      throw error
    }
    for (const { id } of changes) {
      const entry = this.recent.get(id)
      if (entry) entry.saved = true
    }
    this.channel.postMessage(null)
  }

  /** Ce dont le moteur de synchronisation a besoin, pour un foyer. */
  syncStore(householdId: string): SyncStore {
    const { db } = this
    let since: string | null = null

    return {
      read: limit => db.transaction('r', db.session, db.queue, async () => {
        const session = await db.session.get('session')
        since = session?.household?.id === householdId ? session.cursor : null
        return { since, changes: (await db.queue.orderBy('order').limit(limit).toArray()).map(withoutOrder) }
      }),

      commit: async (sent, response) => {
        await db.transaction('rw', db.tables, async () => {
          const session = await db.session.get('session')
          // La personne s'est déconnectée, ou un autre onglet a déjà enregistré une réponse : celle-ci ne vaut plus.
          // Les changements encore dans la file repartiront, et le serveur les reconnaîtra.
          if (!session || session.household?.id !== householdId || session.cursor !== since) return

          const label = labeller(await db.items.toArray(), sent)
          if (response.reset) await Promise.all([db.items.clear(), db.movements.clear()])
          await db.items.bulkPut(response.items)
          await db.movements.bulkPut(response.movements)
          await db.notices.bulkPut([...response.refused, ...response.adjusted].flatMap(label))
          await db.queue.where('id').anyOf(sent.map(({ id }) => id)).delete()
          await db.session.put({ ...session, cursor: response.cursor, freezers: response.freezers, labelFormats: response.labelFormats })
        })
        await this.written()
      },
    }
  }

  /** Les derniers mouvements connus de l'appareil, le plus récent en premier. */
  async movements(limit: number, itemIds?: readonly string[]): Promise<Movement[]> {
    return latestMovements(await this.db.movements.toArray(), this.data.queue, { firstName: this.data.account?.firstName, itemIds, limit })
  }

  async dismiss(noticeId: string): Promise<void> {
    await this.db.notices.delete(noticeId)
    await this.written()
  }

  /** Efface tout, à la déconnexion. */
  async clear(): Promise<void> {
    await this.db.transaction('rw', this.db.tables, () => this.erase())
    this.recent.clear()
    await this.written()
  }

  close() {
    this.channel.close()
    this.db.close()
  }

  private async erase() {
    await Promise.all(this.db.tables.map(table => table.clear()))
  }
}

function withoutOrder({ order: _order, ...change }: Change & { order?: number }): Change {
  return change as Change
}

/** Nomme le produit dans un avis. Un ajout refusé entraîne le refus de son entrée en stock : un seul avis suffit. */
function labeller(items: readonly Item[], sent: readonly Change[]) {
  const names = new Map(items.map(({ id, name }) => [id, name]))
  for (const change of sent) if (change.kind === 'item.create') names.set(change.item.id, change.item.name)
  const targets = new Map(sent.map(change => [change.id, targetOf(change)]))
  const told = new Set<string>()

  return ({ id, message }: SyncNotice): Notice[] => {
    const target = targets.get(id)
    if (target) {
      if (told.has(target)) return []
      told.add(target)
    }
    const name = target && names.get(target)
    return [{ id, message: name ? `${name} : ${message}` : message }]
  }
}

function targetOf(change: Change): string {
  if (change.kind === 'labelFormat.update') return `labels ${change.output}`
  if (change.kind === 'item.create') return change.item.id
  return change.kind === 'item.update' ? change.itemId : change.movement.itemId
}

/** Pour la personne, ranger un produit est une seule modification : son entrée en stock n'en est pas une autre. */
export function countChanges(changes: readonly Change[]): number {
  return changes.filter(change => change.kind !== 'movement' || change.movement.type !== 'entry').length
}

export const modifications = (count: number) => `${count} modification${count > 1 ? 's' : ''}`

/** Ce qu'a donné la dernière synchronisation. `slow` : l'envoi en cours dure. */
export type Connection = 'ok' | 'slow' | 'offline' | 'unavailable'

/** L'état à montrer sur l'accueil. Vide quand tout va bien. */
export function describeConnection(connection: Connection, waiting: number): string {
  const pending = waiting ? `${modifications(waiting)} en attente` : ''
  if (connection === 'offline') return pending ? `Hors ligne, ${pending}` : 'Hors ligne'
  if (connection === 'unavailable') return pending ? `Le service ne répond pas, ${pending}` : 'Le service ne répond pas'
  return connection === 'slow' ? pending : ''
}
