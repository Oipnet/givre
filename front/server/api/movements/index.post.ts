/** Entrée, sortie ou correction : seul moyen de changer un stock. */
export default defineEventHandler(async (event) => {
  await symfony(event, '/api/movements', { method: 'POST', body: fromMovement(await readBody<NewMovement>(event)) })
  return sendNoContent(event)
})
