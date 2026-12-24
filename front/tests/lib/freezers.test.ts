import { describe, expect, it } from 'vitest'
import { compartmentNames, defaultLayout, describeCompartments, nextCompartmentName, sameName } from '../../app/lib/freezers'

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

describe('sameName', () => {
  it('ignore les espaces, la casse et les accents', () => {
    expect(sameName(' cellier ', 'Cellier')).toBe(true)
    expect(sameName('Cave', 'Cellier')).toBe(false)
  })
})
