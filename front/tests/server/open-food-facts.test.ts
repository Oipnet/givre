import { describe, expect, it } from 'vitest'
import { BARCODE, toProduct } from '../../server/utils/open-food-facts'

describe('toProduct', () => {
  it('préfère le nom français, et lit la catégorie et le poids', () => {
    expect(toProduct({ status: 1, product: {
      product_name: 'Garden peas',
      product_name_fr: ' Petits pois ',
      categories_tags: ['en:plant-based-foods-and-beverages', 'en:frozen-foods', 'en:vegetables'],
      product_quantity: '750',
      product_quantity_unit: 'g',
    } })).toEqual({ name: 'Petits pois', category: 'vegetables', weight: 750 })
  })

  it('range une pizza au poulet dans les plats', () => {
    expect(toProduct({ status: 1, product: { product_name: 'Pizza poulet', categories_tags: ['en:chickens', 'en:meals', 'en:pizzas'] } }))
      .toMatchObject({ category: 'homemade' })
  })

  it('se passe de tout sauf du nom', () => {
    expect(toProduct({ status: 1, product: { product_name: 'Mystère', product_name_fr: '', product_quantity: 1000, product_quantity_unit: 'ml' } }))
      .toEqual({ name: 'Mystère', category: null, weight: null })
    expect(toProduct({ status: 1, product: { categories_tags: ['en:pizzas'] } })).toBeUndefined()
    expect(toProduct({ status: 0 })).toBeUndefined()
  })
})

it('n’accepte qu’un code EAN dans l’adresse', () => {
  expect(['3017620422003', '96385074'].every(code => BARCODE.test(code))).toBe(true)
  expect(['301762042200', '../user', '3017620422003\n', ''].some(code => BARCODE.test(code))).toBe(false)
})
