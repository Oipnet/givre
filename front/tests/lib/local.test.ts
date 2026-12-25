import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { countChanges, describeConnection, describeUnsent, LocalStore } from '../../app/lib/local'
import { createSynchronizer } from '../../app/lib/sync'
import type { Item, NewItem } from '../../shared/types/item'
import type { ShoppingFields } from '../../shared/types/shopping'
import type { Change, SyncRequest, SyncResponse } from '../../shared/types/sync'

const at = '2026-12-24T18:00:00.000Z'
const camille = { id: 'camille', email: 'camille@example.com', firstName: 'Camille' }
const home = { id: 'maison', name: 'La maison' }

const newItem = (id: string): NewItem =>
  ({ id, compartmentId: 'haut', name: id, category: 'other', frozenOn: '2026-12-24', bestBefore: '2027-03-24', bestBeforeManual: false, weight: null, barcode: null })
const item = (id: string, balance: number): Item => ({ ...newItem(id), addedBy: 'Camille', quantity: Math.max(0, balance), balance, photoId: null })
const exit = (id: string, itemId = 'Steaks'): Change =>
  ({ id, at, kind: 'movement', movement: { id, itemId, type: 'exit', quantity: -1, occurredAt: at, device: 'd' } })
const creation = (id: string, itemId: string): Change[] => [
  { id, at, kind: 'item.create', item: newItem(itemId) },
  { id: `${id}-entrée`, at, kind: 'movement', movement: { id: `${id}-entrée`, itemId, type: 'entry', quantity: 2, occurredAt: at, device: 'd' } },
]
const answer = (response: Partial<SyncResponse> = {}): SyncResponse =>
  ({ cursor: 'c1', reset: false, refused: [], adjusted: [], items: [], movements: [], freezers: [], labelFormats: [], shopping: [], ...response })

let name: string
const opened: LocalStore[] = []
/** Ouvre l'appli sur cet appareil : deux ouvertures partagent la même base. */
async function open() {
  const store = new LocalStore(undefined, name)
  opened.push(store)
  await store.refresh()
  return store
}

/** Un appareil connecté, avec quatre steaks. */
async function openWithSteaks() {
  const store = await open()
  await store.signIn(camille)
  await store.setHousehold(home)
  await receive(store, { reset: true, items: [item('Steaks', 4)] })
  return store
}

const receive = (store: LocalStore, response: Partial<SyncResponse> = {}, requests: SyncRequest[] = []) =>
  createSynchronizer(store.syncStore(home.id), async (request) => {
    requests.push(request)
    return answer(response)
  })()

const quantities = ({ data }: LocalStore) => data.items?.map(({ id, quantity }) => [id, quantity])

beforeEach(() => {
  name = `test-${crypto.randomUUID()}`
})
afterEach(() => opened.splice(0).forEach(store => store.close()))

describe('LocalStore', () => {
  it('n’a pas d’articles avant la première réponse du serveur', async () => {
    const store = await open()
    await store.signIn(camille)
    await store.setHousehold(home)
    expect(store.data.items).toBeUndefined()
    await receive(store, { reset: true })
    expect(store.data.items).toEqual([])
  })

  it('montre un changement tout de suite, avant de l’avoir écrit', async () => {
    const store = await openWithSteaks()
    const saved = store.enqueue(exit('a'))
    expect(quantities(store)).toEqual([['Steaks', 3]])
    const savedToo = store.enqueue(exit('b'))
    expect(quantities(store)).toEqual([['Steaks', 2]])
    await Promise.all([saved, savedToo])
  })

  it('retrouve le compte, le stock et la file après une fermeture', async () => {
    const store = await openWithSteaks()
    await store.enqueue(...creation('a', 'Soupe'))
    await store.enqueue(exit('b'))
    store.close()

    const reopened = await open()
    expect(reopened.data.account).toEqual(camille)
    expect(quantities(reopened)).toEqual([['Steaks', 3], ['Soupe', 2]])
    expect(reopened.data.queue.map(({ id }) => id)).toEqual(['a', 'a-entrée', 'b'])
  })

  it('garde la file si l’envoi échoue, et ne compte jamais deux fois une réponse perdue', async () => {
    const store = await openWithSteaks()
    await store.enqueue(exit('a'))
    let received = 0
    const synchronize = createSynchronizer(store.syncStore(home.id), async () => {
      if (++received === 1) throw new Error('Réponse perdue')
      return answer({ cursor: 'c2', items: [item('Steaks', 3)] })
    })

    await expect(synchronize()).rejects.toThrow()
    expect(quantities(store)).toEqual([['Steaks', 3]])
    await synchronize()
    expect(quantities(store)).toEqual([['Steaks', 3]])
    expect(store.data.queue).toEqual([])
  })

  it('garde à l’écran ce qui est fait pendant un échange', async () => {
    const store = await openWithSteaks()
    await store.enqueue(exit('a'))
    const sent: string[][] = []
    await createSynchronizer(store.syncStore(home.id), async ({ changes }) => {
      sent.push(changes.map(({ id }) => id))
      if (sent.length === 1) await store.enqueue(exit('b'))
      return answer({ cursor: `c${sent.length + 1}`, items: [item('Steaks', 4 - sent.length)] })
    })()

    expect(sent).toEqual([['a'], ['b']])
    expect(quantities(store)).toEqual([['Steaks', 2]])
  })

  it('revient en arrière après un refus, avec un seul avis par produit', async () => {
    const store = await openWithSteaks()
    await store.enqueue(...creation('a', 'Soupe'), exit('b'))
    await receive(store, {
      cursor: 'c2',
      items: [item('Steaks', 3)],
      refused: [{ id: 'a', message: 'Ce tiroir n’existe plus.' }, { id: 'a-entrée', message: 'Cet article n’existe pas.' }],
    })

    expect(quantities(store)).toEqual([['Steaks', 3]])
    expect(store.data.notices).toEqual([{ id: 'a', message: 'Soupe : Ce tiroir n’existe plus.' }])
    await store.dismiss('a')
    expect(store.data.notices).toEqual([])
  })

  it('remplace tout quand le serveur renvoie tout', async () => {
    const store = await openWithSteaks()
    await receive(store, { cursor: 'c2', reset: true, items: [item('Pain', 1)] })
    expect(quantities(store)).toEqual([['Pain', 1]])
  })

  it('ignore une réponse arrivée après la déconnexion', async () => {
    const store = await openWithSteaks()
    await createSynchronizer(store.syncStore(home.id), async () => {
      if (store.data.account) await store.clear()
      return answer({ cursor: 'c2', items: [item('Steaks', 3)] })
    })()

    expect(store.data).toEqual({ queue: [], notices: [], sentences: [], photos: [] })
    await store.signIn(camille)
    await store.setHousehold(home)
    expect(store.data.items).toBeUndefined()
  })

  it('garde la file quand la session se termine, pour la même personne seulement', async () => {
    const store = await openWithSteaks()
    await store.enqueue(exit('a'))
    await store.expire()
    expect(store.data.account).toBeUndefined()
    expect(store.data.items).toBeUndefined()
    expect(store.data.queue).toHaveLength(1)

    await store.signIn(camille)
    expect(quantities(store)).toEqual([['Steaks', 3]])

    await store.signIn({ id: 'noé', email: 'noe@example.com', firstName: 'Noé' })
    expect(store.data).toMatchObject({ queue: [], account: { id: 'noé' } })
    expect(store.data.household).toBeUndefined()
  })

  it('dit ce qui est perdu quand la personne n’est plus dans le foyer', async () => {
    const store = await openWithSteaks()
    await store.enqueue(exit('a'))
    await store.setHousehold(undefined)
    expect(store.data.queue).toEqual([])
    expect(store.data.notices[0]?.message).toBe('Vous n’êtes plus dans le foyer « La maison » : 1 modification n’a pas été envoyée.')
  })

  it('garde les formats d’étiquettes du foyer, et montre tout de suite un réglage fait sans réseau', async () => {
    const roll = (width: number) => ({ output: 'thermal' as const, format: { width, height: 40, padding: 3 } })
    const store = await openWithSteaks()
    expect(store.data.labelFormats).toEqual([])
    await receive(store, { cursor: 'c2', labelFormats: [roll(62)] })

    await store.enqueue({ id: 'a', at, kind: 'labelFormat.update', ...roll(50) })
    expect(store.data.labelFormats).toEqual([roll(50)])
    expect(countChanges(store.data.queue)).toBe(1)
    await receive(store, { cursor: 'c3', labelFormats: [roll(62)], refused: [{ id: 'a', message: 'Refusé.' }] })
    expect(store.data.labelFormats).toEqual([roll(62)])
    expect(store.data.notices).toEqual([{ id: 'a', message: 'Refusé.' }])
  })

  it('garde la liste de courses, et ne la compte que pour une modification', async () => {
    const store = await openWithSteaks()
    const milk = { key: 'lait', name: 'Lait', quantity: 2, inBasket: false, note: '', minimum: 0, dismissedAt: null }
    const change = (id: string, key: string, fields: ShoppingFields): Change => ({ id, at, kind: 'shopping.update', key, name: key, fields })
    expect(store.data.shopping).toEqual([])
    await receive(store, { cursor: 'c2', shopping: [milk] })

    await store.enqueue(change('a', 'lait', { inBasket: true }), change('b', 'sel', { quantity: 100 }))
    expect(store.data.shopping).toMatchObject([{ ...milk, inBasket: true }, { key: 'sel', quantity: 100, minimum: 0 }])
    expect(countChanges(store.data.queue)).toBe(1)

    await receive(store, { cursor: 'c3', shopping: [{ ...milk, inBasket: true }], refused: [{ id: 'b', message: 'Refusé.' }] })
    expect(store.data.shopping).toEqual([{ ...milk, inBasket: true }])
    expect(store.data.notices).toEqual([{ id: 'b', message: 'sel : Refusé.' }])
  })

  it('partage les changements avec un autre onglet', async () => {
    const store = await openWithSteaks()
    const other = await open()
    await store.enqueue(exit('a'))
    await expect.poll(() => quantities(other)).toEqual([['Steaks', 3]])
  })

  it('lit l’historique de l’appareil, avec ce qui attend', async () => {
    const store = await openWithSteaks()
    await receive(store, { cursor: 'c2', movements: [{ id: '1', itemId: 'Steaks', type: 'entry', quantity: 4, occurredAt: '2026-12-01T10:00:00+00:00', author: 'Noé' }] })
    await store.enqueue(exit('a'))
    expect((await store.movements(50, ['Steaks'])).map(({ id, author }) => [id, author])).toEqual([['a', 'Camille'], ['1', 'Noé']])
  })
})

describe('describeConnection', () => {
  it.each([
    ['ok', 2, ''],
    ['offline', 0, 'Hors ligne'],
    ['offline', 1, 'Hors ligne, 1 modification en attente'],
    ['offline', 2, 'Hors ligne, 2 modifications en attente'],
    ['unavailable', 2, 'Le service ne répond pas, 2 modifications en attente'],
    ['slow', 0, ''],
    ['slow', 1, '1 modification en attente'],
  ] as const)('%s avec %i en attente : « %s »', (connection, waiting, text) => {
    expect(describeConnection(connection, waiting)).toBe(text)
  })

  it('compte un produit rangé comme une seule modification', () => {
    expect(countChanges([...creation('a', 'Soupe'), exit('b')])).toBe(2)
  })
})

describe('phrases dictées', () => {
  it('survivent à la fermeture de l’appli, la plus ancienne en premier', async () => {
    const store = await openWithSteaks()
    await store.keepSentence('2', 'une pizza')
    await store.keepSentence('1', 'trois steaks')

    expect((await open()).data.sentences).toEqual([{ id: '1', text: 'trois steaks' }, { id: '2', text: 'une pizza' }])
  })

  it('oublient une analyse faite avant une correction', async () => {
    const store = await openWithSteaks()
    await store.keepSentence('1', 'trois steaks')
    const [before] = store.data.sentences
    await store.keepSentence('1', 'deux steaks')
    await store.answerSentence(before!, { failed: true })
    expect(store.data.sentences).toEqual([{ id: '1', text: 'deux steaks' }])

    await store.answerSentence(store.data.sentences[0]!, { products: [] })
    expect(store.data.sentences).toEqual([{ id: '1', text: 'deux steaks', products: [] }])
  })

  it('se retirent et se remettent', async () => {
    const store = await openWithSteaks()
    await store.keepSentence('1', 'trois steaks')
    const [sentence] = store.data.sentences
    await store.removeSentence('1')
    expect(store.data.sentences).toEqual([])
    await store.restoreSentence(sentence!)
    expect(store.data.sentences).toEqual([sentence])
  })

  it('s’effacent en quittant le foyer, avec un avis', async () => {
    const store = await openWithSteaks()
    await store.keepSentence('1', 'trois steaks')
    await store.setHousehold(undefined)
    expect(store.data.sentences).toEqual([])
    expect(store.data.notices[0]?.message).toBe('Vous n’êtes plus dans le foyer « La maison » : 1 phrase dictée n’a pas été envoyée.')
  })
})

describe('photos', () => {
  const image = new Uint8Array([255, 216, 255]).buffer
  const peas = { name: 'Petits pois', description: 'Sachet', quantity: 1, weight: null, category: 'vegetables' as const, freezable: true }

  it('survivent à la fermeture de l’appli, avec les produits reconnus', async () => {
    const store = await openWithSteaks()
    await store.keepPhoto({ id: '2', image })
    await store.keepPhoto({ id: '1', image })
    await store.answerPhoto('1', [peas])

    expect((await open()).data.photos).toEqual([{ id: '1', image, products: [peas] }, { id: '2', image }])
  })

  it('ne reviennent pas si elles sont lues après avoir été retirées', async () => {
    const store = await openWithSteaks()
    await store.keepPhoto({ id: '1', image })
    await store.removePhoto('1')
    await store.answerPhoto('1', [peas])
    expect(store.data.photos).toEqual([])
  })

  it('s’effacent en quittant le foyer, avec un avis', async () => {
    const store = await openWithSteaks()
    await store.keepPhoto({ id: '1', image })
    await store.setHousehold(undefined)
    expect(store.data.photos).toEqual([])
    expect(store.data.notices[0]?.message).toBe('Vous n’êtes plus dans le foyer « La maison » : 1 photo n’a pas été envoyée.')
  })
})

describe('describeUnsent', () => {
  it.each([
    [0, 0, 0, ''],
    [1, 0, 0, '1 modification'],
    [0, 2, 0, '2 phrases dictées'],
    [0, 0, 1, '1 photo'],
    [2, 1, 0, '2 modifications et 1 phrase dictée'],
    [2, 1, 3, '2 modifications, 1 phrase dictée et 3 photos'],
  ])('%i, %i et %i', (changes, sentences, photos, text) => {
    expect(describeUnsent(changes, sentences, photos)).toBe(text)
  })
})

describe('idées de repas', () => {
  it('les dernières remplacent les précédentes, restent sans réseau et s’effacent à la déconnexion', async () => {
    const meals = { key: 'last' as const, at, people: 2, wish: 'any' as const, ideas: [], seen: ['Soupe'] }
    const store = await openWithSteaks()
    await store.keepMeals(meals)
    await store.keepMeals({ ...meals, people: 4 })
    expect((await open()).data.meals).toEqual({ ...meals, people: 4 })

    await store.clear()
    expect((await open()).data.meals).toBeUndefined()
  })
})
