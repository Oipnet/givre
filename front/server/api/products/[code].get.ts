/** Le nom, la catégorie et le poids d'un produit du commerce, d'après son code-barres. */
export default defineEventHandler(async (event): Promise<Product> => {
  const code = getRouterParam(event, 'code') ?? ''
  if (!BARCODE.test(code)) throw createError({ status: 404, message: 'Ce code-barres n’est pas valable.' })

  // Réservé aux personnes connectées : Open Food Facts limite le nombre de demandes de ce serveur.
  await symfony(event, '/api/me')

  const product = await findProduct(code).catch(() => {
    throw createError({ status: 503, message: 'Open Food Facts ne répond pas.' })
  })
  if (!product) throw createError({ status: 404, message: 'Ce produit est inconnu.' })
  return product
})
