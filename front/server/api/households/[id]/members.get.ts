export default defineEventHandler(event => symfony<Member[]>(event, `/api/households/${readRouteId(event)}/members`))
