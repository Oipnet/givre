export default defineEventHandler(async event =>
  symfony<Freezer>(event, `/api/households/${readRouteId(event)}/freezers`, { method: 'POST', body: await readBody(event) }))
