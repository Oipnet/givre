export default defineEventHandler(async (event) => {
  await symfony(event, `/api/freezers/${readRouteId(event)}`, { method: 'DELETE' })
  return sendNoContent(event)
})
