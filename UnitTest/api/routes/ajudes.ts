// Ajudes comunes dels tests de les rutes: l'aplicació sencera, una petició amb token i una entitat
// de mostra amb els permisos que calgui.

import { vi } from 'vitest'
import app from '@api/index'
import * as entitatRepo from '@api/repositories/entitatRepository'
import type { EntitatMembre } from '@api/repositories/entitatRepository'

// Les variables del Worker (cap és real)
export const ENV = {
  SUPABASE_URL: 'https://supabase.test',
  DATABASE_URL: 'postgres://test',
  IMATGES: {},
  R2_ACCOUNT_ID: 'compte',
  R2_ACCESS_KEY: 'clau',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET: 'bucket',
}

// Fa una petició a l'API com l'usuari u1. Si hi ha cos, s'envia com a JSON.
export async function crida(metode: string, ruta: string, cos?: unknown, capcaleres: Record<string, string> = {}) {
  const res = await app.request(
    ruta,
    {
      method: metode,
      headers: { Authorization: 'Bearer token', ...(cos !== undefined ? { 'Content-Type': 'application/json' } : {}), ...capcaleres },
      body: cos === undefined ? undefined : typeof cos === 'string' ? cos : JSON.stringify(cos),
    },
    ENV
  )
  const text = await res.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = text
  }
  return { estat: res.status, json: json as any, res }
}

// L'entitat 1 tal com la veu l'usuari u1. Per defecte n'és administrador i intèrpret, però no el creador.
export function entitat(permisos: Partial<EntitatMembre['perfil']> = {}): EntitatMembre {
  return {
    id: 1,
    nom: 'Esbart',
    imatgeClau: 'entitats/1/foto',
    descripcio: null,
    anyCreacio: 1990,
    mesCreacio: null,
    diaCreacio: null,
    perfil: { id: 10, nom: 'Jo', esAdministrador: true, esInterpret: true, esCreador: false, ...permisos },
  }
}

// Fa que l'usuari sigui membre de l'entitat 1 amb aquests permisos
export function membre(permisos: Partial<EntitatMembre['perfil']> = {}) {
  vi.mocked(entitatRepo.detallPerUsuari).mockResolvedValue(entitat(permisos))
}
