export default defineEventHandler(async event =>
  symfony<ReceivedInvitation>(event, '/api/invitations/accept', { method: 'POST', body: await readBody(event) }))
