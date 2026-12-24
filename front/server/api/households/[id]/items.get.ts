export default defineEventHandler(async (event) => {
  const items = await symfony<SymfonyItem[]>(event, `/api/households/${readRouteId(event)}/items`)
  return items.map(toItem)
})
