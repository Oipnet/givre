import type { AddressInfo } from 'node:net'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import { createApp, eventHandler, toNodeListener } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { symfony } from '../../server/utils/symfony'

type Reply = (request: { path: string, authorization?: string }) => { status: number, body?: unknown }

const tokens = { accessToken: 'nouveau', accessTokenLifetime: 900, refreshToken: 'long', refreshTokenLifetime: 15552000 }

let servers: Server[] = []
let calls: string[] = []

async function listen(server: Server) {
  servers.push(server)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

/** Appelle une route de Nuxt avec ces cookies, devant un faux Symfony. */
async function callRoute(cookie: string, reply: Reply) {
  const symfonyUrl = await listen(createServer((request, response) => {
    const path = request.url ?? ''
    calls.push(`${path} ${request.headers.authorization ?? 'sans jeton'}`)
    const { status, body } = reply({ path, authorization: request.headers.authorization })
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body ?? {}))
  }))
  vi.stubGlobal('useRuntimeConfig', () => ({ symfonyUrl }))

  const app = createApp().use('/', eventHandler(event => symfony(event, '/api/me')))
  const response = await fetch(await listen(createServer(toNodeListener(app))), { headers: { cookie } })
  return { status: response.status, cookies: response.headers.getSetCookie() }
}

/** Symfony qui n'accepte que le nouveau jeton. */
const renewing: Reply = ({ path, authorization }) => {
  if (path === '/api/auth/sessions/refresh') return { status: 200, body: tokens }
  return { status: authorization === 'Bearer nouveau' ? 200 : 401 }
}

beforeEach(() => {
  calls = []
})

afterEach(() => {
  servers.forEach(server => server.close())
  servers = []
  vi.unstubAllGlobals()
})

describe('symfony, au nom de la personne connectée', () => {
  it('joint le jeton d’accès, sans toucher aux cookies', async () => {
    const { status, cookies } = await callRoute('givre_access=valide; givre_refresh=long', () => ({ status: 200 }))

    expect(status).toBe(200)
    expect(calls).toEqual(['/api/me Bearer valide'])
    expect(cookies).toEqual([])
  })

  it.each([
    ['refusé', 'givre_access=ancien; givre_refresh=long', ['/api/me Bearer ancien']],
    ['disparu', 'givre_refresh=long', []],
  ])('renouvelle un jeton d’accès %s, puis fait l’appel', async (_, cookie, before) => {
    const { status, cookies } = await callRoute(cookie, renewing)

    expect(status).toBe(200)
    expect(calls).toEqual([...before, '/api/auth/sessions/refresh sans jeton', '/api/me Bearer nouveau'])
    expect(cookies).toHaveLength(2)
    for (const value of cookies) {
      expect(value).toMatch(/^givre_(access=nouveau|refresh=long); /)
      expect(value).toContain('HttpOnly')
      expect(value).toContain('Secure')
      expect(value).toContain('SameSite=Strict')
      expect(value).toMatch(/Max-Age=\d+/)
    }
  })

  it('efface la session quand Symfony refuse de la renouveler', async () => {
    const { status, cookies } = await callRoute('givre_access=ancien; givre_refresh=revoque', () => ({ status: 401 }))

    expect(status).toBe(401)
    expect(cookies).toHaveLength(2)
    for (const value of cookies) expect(value).toMatch(/=; Max-Age=0/)
  })

  it('garde la session quand Symfony est en panne', async () => {
    const { status, cookies } = await callRoute('givre_refresh=long', () => ({ status: 500 }))

    expect(status).toBe(503)
    expect(cookies).toEqual([])
  })

  it('répond 401 sans session', async () => {
    const { status } = await callRoute('', () => ({ status: 401 }))

    expect(status).toBe(401)
    expect(calls).toEqual(['/api/me sans jeton'])
  })
})
