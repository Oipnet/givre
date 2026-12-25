import { describe, expect, it } from 'vitest'
import type { Draft } from '../../app/lib/draft'
import { draftBestBefore, draftChanges, draftErrors, draftOf, newDraft, toNewItem } from '../../app/lib/draft'

const draft = (changes: Partial<Draft> = {}): Draft => ({
  ...newDraft({ name: 'Steaks hachés', category: 'meat', compartmentId: 'c1', quantity: 0 }),
  frozenOn: '2026-12-24',
  ...changes,
})

describe('draftBestBefore', () => {
  it('suit la catégorie et la date de congélation', () => {
    expect(draftBestBefore(draft())).toBe('2027-03-24')
    expect(draftBestBefore(draft({ category: 'vegetables', frozenOn: '2026-11-30' }))).toBe('2027-11-30')
  })

  it('garde la date choisie à la main', () => {
    expect(draftBestBefore(draft({ manualBestBefore: '2027-01-15', category: 'vegetables' }))).toBe('2027-01-15')
  })

  it('attend la date de congélation', () => {
    expect(draftBestBefore(draft({ frozenOn: '' }))).toBe('')
  })
})

describe('draftErrors', () => {
  const fields = (changes: Partial<Draft>) => Object.keys(draftErrors(draft(changes), '2026-12-24'))

  it('accepte un produit complet, avec ou sans poids', () => {
    expect(fields({})).toEqual([])
    expect(fields({ weight: ' 750 ' })).toEqual([])
  })

  it.each<[string, Partial<Draft>]>([
    ['name', { name: '  ' }],
    ['compartmentId', { compartmentId: '' }],
    ['weight', { weight: '1,5 kg' }],
    ['weight', { weight: '0' }],
    ['frozenOn', { frozenOn: '' }],
    ['frozenOn', { frozenOn: '2026-12-25' }],
    ['frozenOn', { frozenOn: '0026-12-24' }],
    ['manualBestBefore', { manualBestBefore: '2026-12-23' }],
  ])('refuse %s dans %j', (field, changes) => {
    expect(fields(changes)).toEqual([field])
  })
})

describe('newDraft', () => {
  it.each([[6, 6], [undefined, 1], [NaN, 1], [-2, 1], [500, 99]])('avec %s, demande %s unités', (asked, quantity) => {
    expect(newDraft({ name: 'Pain', category: 'bread', quantity: 0 }, asked).quantity).toBe(quantity)
  })
})

describe('toNewItem', () => {
  it('dit si la date limite a été choisie à la main', () => {
    const { itemId, ...rest } = draft({ name: ' Steaks ', weight: '750' })

    expect(toNewItem({ itemId, ...rest })).toEqual({
      id: itemId, compartmentId: 'c1', name: 'Steaks', category: 'meat', frozenOn: '2026-12-24', bestBefore: '2027-03-24', bestBeforeManual: false, weight: 750, barcode: null,
    })
    expect(toNewItem(draft({ manualBestBefore: '2027-01-15' }))).toMatchObject({ bestBefore: '2027-01-15', bestBeforeManual: true, weight: null })
  })
})

describe('draftOf', () => {
  const item = { ...toNewItem(draft({ weight: '500' })), addedBy: 'Camille', quantity: 2, balance: 2, photoId: null }

  it('n’envoie rien quand rien n’a changé', () => {
    expect(draftChanges(draftOf(item), item)).toEqual({})
    expect(draftChanges(draftOf({ ...item, bestBefore: '2027-01-15', bestBeforeManual: true }), { ...item, bestBefore: '2027-01-15', bestBeforeManual: true })).toEqual({})
  })

  it('n’envoie que ce qui a changé, date limite recalculée comprise', () => {
    expect(draftChanges({ ...draftOf(item), quantity: 5, weight: '', category: 'vegetables' }, item))
      .toEqual({ weight: null, category: 'vegetables', bestBefore: '2027-12-24' })
  })
})
