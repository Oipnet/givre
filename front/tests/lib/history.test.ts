import { describe, expect, it } from 'vitest'
import { historyByDay } from '../../app/lib/history'
import type { Item, Movement } from '../../shared/types/item'

const items = [{ id: 'steaks', name: 'Steaks hachés' }, { id: 'pois', name: 'Petits pois' }] as Item[]
const now = new Date(2026, 11, 24, 18, 0)

const movement = (occurredAt: Date, changes: Partial<Movement> = {}): Movement => ({
  id: occurredAt.toISOString(),
  itemId: 'steaks',
  type: 'exit',
  quantity: -1,
  occurredAt: occurredAt.toISOString(),
  author: 'Arnaud',
  ...changes,
})

const history = (...movements: Movement[]) => historyByDay(movements, { items, placeOf: () => 'Cuisine' }, now)

describe('historyByDay', () => {
  it('range les mouvements par jour, à l’heure du téléphone', () => {
    const days = history(
      movement(new Date(2026, 11, 24, 0, 5)),
      movement(new Date(2026, 11, 23, 23, 55)),
      movement(new Date(2026, 11, 23, 7, 50)),
      movement(new Date(2026, 11, 22, 20, 14)),
      movement(new Date(2026, 4, 1, 12, 0)),
      movement(new Date(2025, 11, 24, 12, 0)),
    )

    expect(days.map(({ titre, lignes }) => [titre, ...lignes.map(({ heure }) => heure)])).toEqual([
      ['Aujourd’hui', '00:05'],
      ['Hier', '23:55', '07:50'],
      ['Mardi 22 décembre', '20:14'],
      ['Vendredi 1er mai', '12:00'],
      ['Mercredi 24 décembre 2025', '12:00'],
    ])
  })

  it('dit qui a ajouté, sorti ou corrigé quoi', () => {
    const [day] = history(
      movement(new Date(2026, 11, 24, 12, 10), { quantity: -2 }),
      movement(new Date(2026, 11, 24, 9, 42), { itemId: 'pois', type: 'entry', quantity: 12, author: 'Camille' }),
      movement(new Date(2026, 11, 24, 8, 0), { type: 'correction', quantity: 1, author: null }),
    )

    expect(day!.lignes.map(({ quantite, entree, nom, detail }) => [quantite, entree, nom, detail])).toEqual([
      ['−2', false, 'Steaks hachés', 'Arnaud, Cuisine'],
      ['+12', true, 'Petits pois', 'Camille, Cuisine'],
      ['+1', true, 'Steaks hachés', 'Corrigé par un ancien membre, Cuisine'],
    ])
  })

  it('ne répète pas le nom dans l’historique d’un seul produit', () => {
    const [day] = historyByDay([
      movement(new Date(2026, 11, 24, 12, 10)),
      movement(new Date(2026, 11, 24, 8, 0), { type: 'correction', quantity: 1, author: 'Camille' }),
    ], { items, placeOf: () => 'Cuisine', oneProduct: true }, now)

    expect(day!.lignes.map(({ nom, detail }) => [nom, detail])).toEqual([['Sortie', 'Arnaud'], ['Correction', 'Camille']])
  })
})
