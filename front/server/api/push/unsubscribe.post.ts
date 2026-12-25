export default defineEventHandler(async (event) => {
  await symfony(event, '/api/push/unsubscribe', { method: 'POST', body: await readBody(event) })
  return sendNoContent(event)
})
