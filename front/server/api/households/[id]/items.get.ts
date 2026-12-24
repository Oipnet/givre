/** Tous les articles du foyer, y compris ceux dont le stock est à zéro. */
export default defineEventHandler(async event =>
  (await symfony<SymfonyItem[]>(event, `/api/households/${readRouteId(event)}/items`)).map(toItem))
