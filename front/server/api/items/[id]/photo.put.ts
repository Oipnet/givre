/** Reçoit une image JPEG, à la place de la précédente. */
export default defineEventHandler(async (event) => {
  const content = await readPhoto(event)
  await symfony(event, `/api/items/${readRouteId(event)}/photo`, { method: 'POST', body: { content } })
  return sendNoContent(event)
})
