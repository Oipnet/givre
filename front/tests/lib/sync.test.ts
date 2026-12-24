import { describe, expect, it } from 'vitest'
import type { SyncStore } from '../../app/lib/sync'
import { BATCH_SIZE, createSynchronizer } from '../../app/lib/sync'
import type { Change, SyncRequest, SyncResponse } from '../../shared/types/sync'

const exit = (id: string): Change => ({
  id,
  at: '2026-12-24T18:00:00.000Z',
  kind: 'movement',
  movement: { id, itemId: 'steaks', type: 'exit', quantity: -1, occurredAt: '2026-12-24T18:00:00.000Z', device: 'd' },
})

const answer = (cursor: string): SyncResponse => ({ cursor, reset: false, refused: [], adjusted: [], items: [], movements: [], freezers: [] })

/** Un appareil dont la file et les réponses reçues restent en mémoire. */
function device(...queue: Change[]) {
  const responses: SyncResponse[] = []
  const store: SyncStore = {
    read: async limit => ({ since: responses.at(-1)?.cursor ?? null, changes: queue.slice(0, limit) }),
    commit: async (sent, response) => {
      queue.splice(0, queue.length, ...queue.filter(change => !sent.includes(change)))
      responses.push(response)
    },
  }
  return { queue, responses, store }
}

const ids = ({ changes }: SyncRequest) => changes.map(({ id }) => id)

describe('createSynchronizer', () => {
  it('demande les changements des autres même sans rien à envoyer, à partir de la dernière réponse', async () => {
    const { store, responses } = device()
    const requests: SyncRequest[] = []
    const synchronize = createSynchronizer(store, async (request) => {
      requests.push(request)
      return answer(`c${requests.length}`)
    })

    await synchronize()
    await synchronize()

    expect(requests.map(({ since }) => since)).toEqual([null, 'c1'])
    expect(responses).toHaveLength(2)
  })

  it('renvoie les mêmes changements après une coupure, puis vide la file', async () => {
    const { store, queue } = device(exit('a'), exit('b'))
    const sent: string[][] = []
    const synchronize = createSynchronizer(store, async (request) => {
      sent.push(ids(request))
      if (sent.length === 1) throw new Error('Réponse perdue')
      return answer('c1')
    })

    await expect(synchronize()).rejects.toThrow('Réponse perdue')
    expect(queue).toHaveLength(2)

    await synchronize()
    expect(sent).toEqual([['a', 'b'], ['a', 'b']])
    expect(queue).toEqual([])
  })

  it('envoie une longue file en plusieurs fois, dans l’ordre', async () => {
    const changes = Array.from({ length: BATCH_SIZE + 1 }, (_, index) => exit(String(index)))
    const { store, queue } = device(...changes)
    const sent: string[][] = []

    await createSynchronizer(store, async (request) => {
      sent.push(ids(request))
      return answer(`c${sent.length}`)
    })()

    expect(sent.map(({ length }) => length)).toEqual([BATCH_SIZE, 1])
    expect(sent.flat()).toEqual(changes.map(({ id }) => id))
    expect(queue).toEqual([])
  })

  it('ne lance jamais deux échanges à la fois, et envoie ce qui arrive pendant le premier', async () => {
    const { store, queue } = device(exit('a'))
    const sent: string[][] = []
    let open = 0
    const synchronize = createSynchronizer(store, async (request) => {
      sent.push(ids(request))
      expect(++open).toBe(1)
      await Promise.resolve()
      open--
      return answer(`c${sent.length}`)
    })

    const first = synchronize()
    queue.push(exit('b'))
    await Promise.all([first, synchronize()])

    expect(sent.flat()).toEqual(['a', 'b'])
    expect(queue).toEqual([])
  })
})
