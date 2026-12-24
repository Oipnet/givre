/** L'image elle-même. Son adresse porte `photoId`, qui change avec elle : l'appareil peut la garder. */
export default defineEventHandler(async (event) => {
  const { content } = await symfony<{ content: string }>(event, `/api/items/${readRouteId(event)}/photo`)
  setResponseHeaders(event, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable' })
  return Buffer.from(content, 'base64')
})
