export const categories = [
  'meat',
  'poultry',
  'fish',
  'vegetables',
  'fruits',
  'homemade',
  'bread',
  'desserts',
  'herbs',
  'other',
] as const

export type Category = typeof categories[number]
