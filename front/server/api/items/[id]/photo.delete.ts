export default defineEventHandler(async (event) => {
  await symfony(event, `/api/items/${readRouteId(event)}/photo`, { method: 'DELETE' })
  return sendNoContent(event)
})
