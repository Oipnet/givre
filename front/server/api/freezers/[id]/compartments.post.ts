export default defineEventHandler(async event =>
  symfony<Compartment>(event, `/api/freezers/${readRouteId(event)}/compartments`, { method: 'POST', body: await readBody(event) }))
