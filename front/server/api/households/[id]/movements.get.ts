/**
 * Les derniers mouvements du foyer, le plus récent en premier.
 * `limit` : leur nombre. `item`, répétable : seulement ceux de ces articles.
 */
export default defineEventHandler(async (event) => {
  const { limit, item = [] } = getQuery(event)
  const query = new URLSearchParams({ itemsPerPage: String(Number(limit) || 50) })
  for (const id of [item].flat()) {
    if (typeof id !== 'string' || !UUID.test(id)) throw createError({ status: 400, message: 'Cet article n’existe pas.' })
    query.append('item[]', `/api/items/${id}`)
  }
  return (await symfony<SymfonyMovement[]>(event, `/api/households/${readRouteId(event)}/movements?${query}`)).map(toMovement)
})
