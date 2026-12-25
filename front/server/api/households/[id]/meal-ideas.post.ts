/**
 * Propose des repas à partir du stock donné par l'appareil, sans rien enregistrer. Symfony appelle Claude, et garde la clé.
 * 429 : trop de demandes. 503 : Claude ne répond pas, ou aucune clé n'est configurée.
 */
export default defineEventHandler(async (event): Promise<MealIdeas> => {
  const { products, people, wish, avoid } = await readBody<MealRequest>(event)
  return symfony<MealIdeas>(event, `/api/households/${readRouteId(event)}/meal-ideas`, { method: 'POST', body: { products, people, wish, avoid } })
})
