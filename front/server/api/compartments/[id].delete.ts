export default defineEventHandler(async (event) => {
  await symfony(event, `/api/compartments/${readRouteId(event)}`, { method: 'DELETE' })
  return sendNoContent(event)
})
