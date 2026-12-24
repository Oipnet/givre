/** Renomme (`name`) ou déplace (`position`, comptée depuis 0). */
export default defineEventHandler(async event =>
  symfony<Compartment>(event, `/api/compartments/${readRouteId(event)}`, { method: 'PATCH', body: await readBody(event) }))
