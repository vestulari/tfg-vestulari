// Middelwares de autenticació i autorització.
// Es dediquen sobretot a mirar que el token JWT sigui vàlid, afegint-ho a la request

import { createMiddleware } from 'hono/factory'
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose'
import type { Env } from '../types'

// Claus públiques de Supabase per validar els tokens. Es demanen el primer cop i es reaprofiten.
let jwks: ReturnType<typeof createRemoteJWKSet> | undefined

// Els missatges quan no hi ha sessió o ha caducat (el frontend primer prova de renovar-la)
export const SENSE_SESSIO = "Has d'iniciar sessió per fer això."
export const SESSIO_CADUCADA = 'La sessió ha caducat. Torna a iniciar sessió.'

// Comprova el token i desa l'id i el correu de l'usuari a la request.
// Si falta o no és vàlid, respon 401 i no deixa passar. Hi ha uns segons de marge per si el rellotge
// d'aquest servidor i el de Supabase no van ben bé igual.
export const auth = createMiddleware<Env>(async (c, next) => {
  const header = c.req.header('Authorization')
  if (!header?.startsWith('Bearer ')) {
    return c.json({ error: SENSE_SESSIO }, 401)
  }

  jwks ??= createRemoteJWKSet(
    new URL(`${c.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`)
  )

  let payload: JWTPayload
  try {
    const result = await jwtVerify(header.slice(7), jwks, {
      issuer: `${c.env.SUPABASE_URL}/auth/v1`,
      audience: 'authenticated',
      clockTolerance: 30,
    })
    payload = result.payload
  } catch {
    return c.json({ error: SESSIO_CADUCADA }, 401)
  }

  if (!payload.sub) return c.json({ error: SESSIO_CADUCADA }, 401)

  c.set('userId', payload.sub)
  c.set('email', typeof payload.email === 'string' ? payload.email : null)
  await next()
})
