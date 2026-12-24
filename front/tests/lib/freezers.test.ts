import { describe, expect, it } from 'vitest'
import { compartmentNames, defaultLayout, describeCompartments, freeName, NAME_MAX_LENGTH, nextCompartmentName, sameName } from '../../app/lib/freezers'

describe('compartmentNames', () => {
  it('précise le haut et le bas', () => {
    expect(compartmentNames({ kind: 'Tiroir', count: 3 })).toEqual(['Tiroir 1 (haut)', 'Tiroir 2', 'Tiroir 3 (bas)'])
    expect(compartmentNames({ kind: 'Étagère', count: 2 })).toEqual(['Étagère 1 (haut)', 'Étagère 2 (bas)'])
  })

  it('ne numérote pas un emplacement seul', () => {
    expect(compartmentNames({ kind: 'Étagère', count: 1 })).toEqual(['Étagère'])
  })
})

describe('defaultLayout', () => {
  it('propose une étagère pour un freezer, trois tiroirs sinon', () => {
    expect(defaultLayout('Freezer du frigo')).toEqual({ kind: 'Étagère', count: 1 })
    expect(defaultLayout('Garage')).toEqual({ kind: 'Tiroir', count: 3 })
  })
})

describe('nextCompartmentName', () => {
  it.each([
    [['Tiroir 1 (haut)', 'Tiroir 2 (bas)'], 'Tiroir 3'],
    [['Étagère'], 'Étagère 2'],
    [['Tiroir 1', 'Tiroir 3'], 'Tiroir 4'],
    [['Bac à glaçons'], 'Tiroir 2'],
    [[], 'Tiroir 1'],
  ])('après %j, propose %s', (names, expected) => {
    expect(nextCompartmentName(names)).toBe(expected)
  })
})

describe('describeCompartments', () => {
  it('accorde le nombre', () => {
    expect(describeCompartments(['Tiroir'])).toBe('1 tiroir')
    expect(describeCompartments(['Étagère 1', 'Étagère 2'])).toBe('2 étagères')
  })
})

describe('freeName', () => {
  it.each([
    ['Cuisine', [], 'Cuisine'],
    [' Cuisine ', ['Garage'], 'Cuisine'],
    ['Cuisine', ['Cuisine'], 'Cuisine 2'],
    ['cuisine', ['Cuisine', 'Cuisine 2'], 'cuisine 3'],
    ['Cuisine 2', ['Cuisine 2'], 'Cuisine 3'],
    ['Cuisine', ['Cuisine 2'], 'Cuisine'],
  ])('%j avec %j déjà pris donne %s', (name, taken, expected) => {
    expect(freeName(name, taken)).toBe(expected)
  })

  it('reste dans la longueur permise', () => {
    const longest = 'a'.repeat(NAME_MAX_LENGTH)
    expect(freeName(longest, [longest])).toBe(`${'a'.repeat(NAME_MAX_LENGTH - 2)} 2`)
  })
})

describe('sameName', () => {
  it('ignore les espaces, la casse et les accents', () => {
    expect(sameName(' cellier ', 'Cellier')).toBe(true)
    expect(sameName('Cave', 'Cellier')).toBe(false)
  })
})
