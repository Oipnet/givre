/** Entrée, sortie ou correction : seul moyen de changer un stock. */
export default defineEventHandler(async (event) => {
  const { itemId, ...movement } = await readBody<NewMovement>(event)
  await symfony(event, '/api/movements', { method: 'POST', body: { ...movement, item: `/api/items/${itemId}` } })
  return sendNoContent(event)
})
