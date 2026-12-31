// Preparació dels tests de les rutes de l'API (projecte api-rutes).
// Les rutes es proven de debò, però sense base de dades, sense Supabase i sense R2:
// - auth deixa passar qualsevol petició amb "Authorization: Bearer ..." com l'usuari u1
// - bd posa una connexió falsa (les rutes no la fan servir directament: la passen als repositoris)
// - tots els repositoris i lib/imatges són simulats (vi.fn), i cada test diu què retornen

import { beforeEach, vi } from 'vitest'
import * as imatges from '@api/lib/imatges'

vi.mock('@api/middleware/auth', async () => {
  const { createMiddleware } = await import('hono/factory')
  return {
    auth: createMiddleware(async (c, next) => {
      if (!c.req.header('Authorization')?.startsWith('Bearer ')) return c.json({ error: "Has d'iniciar sessió per fer això." }, 401)
      c.set('userId', 'u1')
      c.set('email', 'u1@exemple.cat')
      await next()
    }),
  }
})

vi.mock('@api/middleware/bd', async () => {
  const { createMiddleware } = await import('hono/factory')
  return {
    bd: createMiddleware(async (c, next) => {
      c.set('sql', 'connexio-falsa' as never)
      await next()
    }),
  }
})

vi.mock('@api/repositories/usuariRepository')
vi.mock('@api/repositories/entitatRepository')
vi.mock('@api/repositories/invitacioRepository')
vi.mock('@api/repositories/plantillaRepository')
vi.mock('@api/repositories/perfilRepository')
vi.mock('@api/repositories/tipusPecaRepository')
vi.mock('@api/repositories/pecaRepository')
vi.mock('@api/repositories/colorRepository')
vi.mock('@api/repositories/espectacleRepository')
vi.mock('@api/repositories/actuacioRepository')
vi.mock('@api/repositories/comentariRepository')
vi.mock('@api/lib/imatges')

// Abans de cada test, les imatges fan el més senzill: la URL és "url:" + la clau, el cos es llegeix
// com a JSON sense imatge, i els canvis d'imatge van bé
beforeEach(() => {
  const url = (clau: string | null) => (clau ? `url:${clau}` : null)
  vi.mocked(imatges.urlImatge).mockImplementation(async (_env, clau) => url(clau))
  vi.mocked(imatges.ambUrl).mockImplementation(async (_env, obj) => {
    const { imatgeClau, ...resta } = obj as { imatgeClau: string | null }
    return { ...resta, imatgeUrl: url(imatgeClau) } as never
  })
  vi.mocked(imatges.llegeixAmbImatge).mockImplementation(async (c) => {
    try {
      return { ok: true, dades: await c.req.json(), canvi: { fitxer: null, treu: false } }
    } catch {
      return { ok: false, resposta: c.json({ error: 'Cos de la petició no vàlid' }, 400) }
    }
  })
  vi.mocked(imatges.aplicaCanvi).mockResolvedValue(null)
})
