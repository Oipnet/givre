/** Renomme (`name`) ou déplace (`position`, comptée depuis 0). */
export default defineEventHandler(async event =>
  symfony<Freezer>(event, `/api/freezers/${readRouteId(event)}`, { method: 'PATCH', body: await readBody(event) }))
