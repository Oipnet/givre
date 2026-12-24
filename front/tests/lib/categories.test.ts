import { describe, expect, it } from 'vitest'
import { guessCategory } from '../../app/lib/categories'

describe('guessCategory', () => {
  it.each([
    ['Steaks hachés', 'meat'],
    ['Bœuf haché', 'meat'],
    ['Blancs de poulet', 'poultry'],
    ['Escalopes de dinde', 'poultry'],
    ['Pavés de saumon', 'fish'],
    ['Petits pois 750 g', 'vegetables'],
    ['Framboises', 'fruits'],
    ['Lasagnes', 'homemade'],
    ['PAIN DE MIE', 'bread'],
    ['Glace vanille', 'desserts'],
    ['Basilic ciselé', 'herbs'],
    ['Glaçons', 'other'],
    ['', 'other'],
  ])('range « %s » dans %s', (name, category) => {
    expect(guessCategory(name)).toBe(category)
  })

  it.each([
    ['Soupe de poulet', 'homemade'],
    ['Tarte aux pommes', 'desserts'],
    ['Glace à la fraise', 'desserts'],
    ['Poulet aux champignons', 'poultry'],
  ])('retient le premier mot reconnu de « %s »', (name, category) => {
    expect(guessCategory(name)).toBe(category)
  })

  it.each([
    ['Pommes de terre', 'vegetables'],
    ['Fruits de mer', 'fish'],
    ['Pain de viande', 'homemade'],
    ['Bœuf bourguignon', 'homemade'],
  ])('préfère l’expression la plus longue pour « %s »', (name, category) => {
    expect(guessCategory(name)).toBe(category)
  })
})
