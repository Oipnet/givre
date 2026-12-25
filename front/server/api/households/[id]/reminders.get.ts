export default defineEventHandler(event => symfony<Reminder[]>(event, `/api/households/${readRouteId(event)}/reminders`))
