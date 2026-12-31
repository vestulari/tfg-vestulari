// Tests dels middlewares de l'API (apps/api/src/middleware/{auth,bd,entitat}.ts) i de lib/db.ts.
// Supabase (jose) i Postgres són simulats.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Hono } from 'hono'
import * as jose from 'jose'
import postgres from 'postgres'
import { auth } from '@api/middleware/auth'
import { bd } from '@api/middleware/bd'
import { membre, nomesAdmin } from '@api/middleware/entitat'
import { obreConnexio } from '@api/lib/db'
import * as entitatRepo from '@api/repositories/entitatRepository'

vi.mock('jose', () => ({ createRemoteJWKSet: vi.fn(() => 'claus'), jwtVerify: vi.fn() }))
vi.mock('postgres', () => ({ default: vi.fn(() => ({ end: vi.fn(async () => {}) })) }))
vi.mock('@api/repositories/entitatRepository')

const ENV = { SUPABASE_URL: 'https://supabase.test', DATABASE_URL: 'postgres://test' }

describe('auth', () => {
  const app = new Hono().use('*', auth).get('/', (c) => c.json({ userId: c.get('userId'), email: c.get('email') }))
  const crida = (header?: string) => app.request('/', { headers: header ? { Authorization: header } : {} }, ENV)

  it('401 si falta el token o no és Bearer', async () => {
    const res = await crida()
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: "Has d'iniciar sessió per fer això." })
    expect((await crida('Basic x')).status).toBe(401)
  })

  it("deixa passar un token vàlid amb l'id i el correu", async () => {
    vi.mocked(jose.jwtVerify).mockResolvedValue({ payload: { sub: 'u1', email: 'a@b.cat' } } as never)
    const res = await crida('Bearer abc')
    expect(await res.json()).toEqual({ userId: 'u1', email: 'a@b.cat' })
    expect(jose.jwtVerify).toHaveBeenCalledWith('abc', 'claus', { issuer: 'https://supabase.test/auth/v1', audience: 'authenticated', clockTolerance: 30 })
  })

  it('el correu és null si no és un text', async () => {
    vi.mocked(jose.jwtVerify).mockResolvedValue({ payload: { sub: 'u1' } } as never)
    expect(await (await crida('Bearer abc')).json()).toEqual({ userId: 'u1', email: null })
  })

  it('401 si el token no és vàlid o no té usuari', async () => {
    vi.mocked(jose.jwtVerify).mockRejectedValue(new Error('caducat'))
    const res = await crida('Bearer abc')
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'La sessió ha caducat. Torna a iniciar sessió.' })
    vi.mocked(jose.jwtVerify).mockResolvedValue({ payload: {} } as never)
    expect((await crida('Bearer abc')).status).toBe(401)
  })
})

describe('bd i obreConnexio', () => {
  beforeEach(() => vi.mocked(postgres).mockImplementation((() => ({ end: vi.fn(async () => {}) })) as never))

  it('obre una connexió sense prepared statements', () => {
    obreConnexio('postgres://x')
    expect(postgres).toHaveBeenCalledWith('postgres://x', { max: 1, prepare: false })
  })

  it('posa la connexió a la petició i la tanca en acabar, encara que falli', async () => {
    const waitUntil = vi.fn()
    const app = new Hono()
      .use('*', bd)
      .get('/', (c) => c.json({ teConnexio: !!c.get('sql') }))
      .onError((_e, c) => c.text('error', 500))
      .get('/falla', () => {
        throw new Error('boom')
      })
    const ctx = { waitUntil, passThroughOnException: vi.fn(), props: {} }
    expect(await (await app.request('/', {}, ENV, ctx as never)).json()).toEqual({ teConnexio: true })
    expect(waitUntil).toHaveBeenCalledTimes(1)
    expect((await app.request('/falla', {}, ENV, ctx as never)).status).toBe(500)
    expect(waitUntil).toHaveBeenCalledTimes(2)
  })
})

describe('membre i nomesAdmin', () => {
  const entitat = (esAdministrador: boolean) =>
    ({ id: 1, perfil: { id: 10, esAdministrador } }) as unknown as entitatRepo.EntitatMembre
  const app = new Hono()
    .use('*', async (c, next) => {
      c.set('userId', 'u1')
      c.set('sql', 'sql' as never)
      await next()
    })
    .use('/e/:id/*', membre)
    .get('/e/:id/res', (c) => c.json({ id: c.get('entitat').id }))
    .get('/e/:id/admin', nomesAdmin, (c) => c.json({ ok: true }))
    .use('/sense-id', membre)
    .get('/sense-id', (c) => c.json({}))

  it('400 si l\'id no és vàlid (o no hi és)', async () => {
    expect((await app.request('/e/abc/res')).status).toBe(400)
    expect((await app.request('/sense-id')).status).toBe(400)
  })
  it("404 si l'usuari no n'és membre", async () => {
    vi.mocked(entitatRepo.detallPerUsuari).mockResolvedValue(null)
    expect((await app.request('/e/1/res')).status).toBe(404)
  })
  it("deixa l'entitat a la petició", async () => {
    vi.mocked(entitatRepo.detallPerUsuari).mockResolvedValue(entitat(false))
    expect(await (await app.request('/e/1/res')).json()).toEqual({ id: 1 })
    expect(entitatRepo.detallPerUsuari).toHaveBeenCalledWith('sql', 'u1', 1)
  })
  it('nomesAdmin deixa passar només els administradors', async () => {
    vi.mocked(entitatRepo.detallPerUsuari).mockResolvedValue(entitat(false))
    expect((await app.request('/e/1/admin')).status).toBe(403)
    vi.mocked(entitatRepo.detallPerUsuari).mockResolvedValue(entitat(true))
    expect((await app.request('/e/1/admin')).status).toBe(200)
  })
})
