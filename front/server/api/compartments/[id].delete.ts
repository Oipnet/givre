/** `moveTo` : emplacement où vont les articles. Sans lui, Symfony répond 409 s'il en reste. */
export default defineEventHandler(async (event) => {
  const { moveTo } = getQuery(event)
  await symfony(event, `/api/compartments/${readRouteId(event)}`, { method: 'DELETE', query: { moveTo: moveTo ? String(moveTo) : undefined } })
  return sendNoContent(event)
})
