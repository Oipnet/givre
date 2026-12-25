export default defineEventHandler(async event =>
  symfony<Reminder>(event, `/api/reminders/${readRouteId(event)}`, { method: 'PATCH', body: await readBody(event) }))
