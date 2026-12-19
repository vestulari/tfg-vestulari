// Tests del punt d'entrada de l'API (apps/api/src/index.ts): la ruta de salut, el CORS i el control d'errors.

import { describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import app from '@api/index'
import * as entitatRepo from '@api/repositories/entitatRepository'
import { ENV, crida } from './ajudes'

describe('index', () => {
  it('/health diu que l\'API està viva', async () => {
    const r = await crida('GET', '/health')
    expect(r).toMatchObject({ estat: 200, json: { ok: true } })
  })

  it.each([
    ['http://localhost:5173', true],
    ['https://vestulari.cat', true],
    ['https://tfg-vestulari.pages.dev', true],
    ['https://prova.tfg-vestulari.pages.dev', true],
    ['https://dolent.com', false],
  ])('CORS per a %s', async (origen, permes) => {
    const res = await app.request('/health', { headers: { Origin: origen } }, ENV)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(permes ? origen : null)
  })

  it('les rutes sense token responen 401', async () => {
    const res = await app.request('/me', {}, ENV)
    expect(res.status).toBe(401)
  })

  describe('control d\'errors', () => {
    const falla = (e: unknown) => vi.mocked(entitatRepo.llistaPerUsuari).mockRejectedValue(e)
    const error = (code: string) => Object.assign(new postgres.PostgresError('error' as never), { code })

    it('dades repetides a la BD: 409', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      falla(error('23505'))
      expect(await crida('GET', '/me/entitats')).toMatchObject({ estat: 409, json: { error: 'Aquestes dades ja existeixen.' } })
    })

    it.each(['23514', '23502', '22P02', '23503'])('dades no vàlides a la BD (%s): 400', async (code) => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      falla(error(code))
      expect(await crida('GET', '/me/entitats')).toMatchObject({ estat: 400, json: { error: 'Les dades no són vàlides.' } })
    })

    it('altres errors de la BD i errors qualsevol: 500', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      falla(error('99999'))
      expect((await crida('GET', '/me/entitats')).estat).toBe(500)
      falla(new Error('boom'))
      expect(await crida('GET', '/me/entitats')).toMatchObject({ estat: 500, json: { error: 'Error intern del servidor.' } })
    })

    it('les HTTPException responen la seva pròpia resposta', async () => {
      const { HTTPException } = await import('hono/http-exception')
      falla(new HTTPException(418, { message: 'tetera' }))
      const r = await crida('GET', '/me/entitats')
      expect(r.estat).toBe(418)
    })
  })
})
