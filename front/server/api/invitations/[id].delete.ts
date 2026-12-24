export default defineEventHandler(async (event) => {
  await symfony(event, `/api/invitations/${readRouteId(event)}`, { method: 'DELETE' })
  return sendNoContent(event)
})
