export default defineEventHandler(async (event) => {
  await symfony(event, `/api/members/${readRouteId(event)}`, { method: 'DELETE' })
  return sendNoContent(event)
})
