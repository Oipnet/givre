export default defineEventHandler(async (event) => {
  await symfony(event, '/api/push/subscribe', { method: 'POST', body: await readBody(event) })
  return sendNoContent(event)
})
