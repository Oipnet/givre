import { describe, expect, it } from 'vitest'
import { countUnits, summarizeWeek } from '../../app/lib/week'
import type { Item, Movement } from '../../shared/types/item'

const items = [{ id: 'steaks', name: 'Steaks hachés' }, { id: 'steak', name: 'Steak haché' }, { id: 'pois', name: 'Petits pois' }] as Item[]
const now = new Date(2026, 11, 24, 18, 0)

const movement = (type: Movement['type'], quantity: number, itemId = 'steaks', occurredAt = new Date(2026, 11, 22, 12, 0)): Movement =>
  ({ id: crypto.randomUUID(), itemId, type, quantity, occurredAt: occurredAt.toISOString(), author: 'Arnaud' })

const summarize = (...movements: Movement[]) => {
  const { entrees, sorties } = summarizeWeek(movements, items, now)
  return { entrees: entrees.map(({ nom, quantite }) => [nom, quantite]), sorties: sorties.map(({ nom, quantite }) => [nom, quantite]) }
}

describe('summarizeWeek', () => {
  it.each([
    [new Date(2026, 11, 24, 18, 0), 'La semaine du 18 au 24 décembre'],
    [new Date(2026, 11, 4, 0, 5), 'La semaine du 28 novembre au 4 décembre'],
    [new Date(2026, 11, 7, 12, 0), 'La semaine du 1er au 7 décembre'],
    [new Date(2027, 0, 1, 12, 0), 'La semaine du 26 décembre au 1er janvier'],
  ])('nomme les sept jours', (date, title) => {
    expect(summarizeWeek([], [], date).titre).toBe(title)
  })

  it('additionne les entrées et les sorties par produit, les plus nombreuses en premier', () => {
    expect(summarize(
      movement('entry', 1, 'pois'),
      movement('entry', 4),
      movement('entry', 2, 'steak'),
      movement('exit', -1),
      movement('exit', -1),
      movement('exit', -3, 'pois'),
    )).toEqual({ entrees: [['Steaks hachés', 6], ['Petits pois', 1]], sorties: [['Petits pois', 3], ['Steaks hachés', 2]] })
  })

  it('s’arrête au début du premier jour', () => {
    expect(summarize(
      movement('exit', -1, 'pois', new Date(2026, 11, 18, 0, 1)),
      movement('exit', -5, 'pois', new Date(2026, 11, 17, 23, 59)),
    ).sorties).toEqual([['Petits pois', 1]])
  })

  it('une vérification qui corrige le stock compte comme une sortie', () => {
    expect(summarize(movement('correction', -2)).sorties).toEqual([['Steaks hachés', 2]])
  })

  it('une sortie annulée ne compte pas, et une correction en plus n’est pas une entrée', () => {
    expect(summarize(movement('exit', -1), movement('correction', 1), movement('correction', 2, 'pois'))).toEqual({ entrees: [], sorties: [] })
  })

  it('un ajout annulé aussitôt ne compte pas, mais un produit entré puis disparu compte deux fois', () => {
    expect(summarize(movement('entry', 3), movement('correction', -3, 'steaks', new Date(2026, 11, 22, 12, 0, 5)))).toEqual({ entrees: [], sorties: [] })
    expect(summarize(movement('entry', 3), movement('correction', -3, 'steaks', new Date(2026, 11, 23, 12, 0))))
      .toEqual({ entrees: [['Steaks hachés', 3]], sorties: [['Steaks hachés', 3]] })
  })

  it('compte les unités', () => {
    expect(countUnits([{ nom: 'a', quantite: 2 }, { nom: 'b', quantite: 3 }])).toBe(5)
  })
})
