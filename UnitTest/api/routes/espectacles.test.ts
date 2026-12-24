// Tests de les rutes dels espectacles (apps/api/src/routes/espectacles.ts) i de les seves actuacions
// (apps/api/src/routes/actuacions.ts).

import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as espectacleRepo from '@api/repositories/espectacleRepository'
import * as actuacioRepo from '@api/repositories/actuacioRepository'
import * as perfilRepo from '@api/repositories/perfilRepository'
import * as pecaRepo from '@api/repositories/pecaRepository'
import { crida, membre } from './ajudes'

const espectacle = {
  id: 2,
  nom: 'Festa',
  descripcio: null,
  anyEstrena: 2026,
  mesEstrena: 3,
  diaEstrena: null,
  escenes: [{ id: 11, nom: 'Inici' }],
  actuacions: [],
}
const dadesEspectacle = { nom: 'Festa', anyEstrena: 2026, escenes: [{ id: 11, nom: 'Inici' }] }

beforeEach(() => {
  membre()
  vi.mocked(espectacleRepo.detall).mockResolvedValue(espectacle)
})

describe('espectacles', () => {
  it('GET llista', async () => {
    vi.mocked(espectacleRepo.llista).mockResolvedValue([{ id: 2, nom: 'Festa', anyEstrena: 2026 }])
    expect((await crida('GET', '/entitats/1/espectacles')).json).toEqual([{ id: 2, nom: 'Festa', anyEstrena: 2026 }])
  })

  it('POST crea (escenes sense id) i retorna el detall', async () => {
    vi.mocked(espectacleRepo.crea).mockResolvedValue(2)
    expect((await crida('POST', '/entitats/1/espectacles', { ...dadesEspectacle, escenes: [{ nom: 'Inici' }] })).estat).toBe(201)
  })
  it('POST: errors (cos, validació i escenes amb id que no existeixen)', async () => {
    expect((await crida('POST', '/entitats/1/espectacles', '{x')).estat).toBe(400)
    expect((await crida('POST', '/entitats/1/espectacles', dadesEspectacle)).json).toEqual({ error: 'Alguna escena no és vàlida.' })
    membre({ esAdministrador: false })
    expect((await crida('POST', '/entitats/1/espectacles', dadesEspectacle)).estat).toBe(403)
  })

  it('GET /:id retorna el detall, 404 o 400', async () => {
    expect((await crida('GET', '/entitats/1/espectacles/2')).json).toEqual(espectacle)
    vi.mocked(espectacleRepo.detall).mockResolvedValue(null)
    expect((await crida('GET', '/entitats/1/espectacles/2')).estat).toBe(404)
    expect((await crida('GET', '/entitats/1/espectacles/x')).estat).toBe(400)
  })

  it('PUT desa amb les escenes existents', async () => {
    vi.mocked(espectacleRepo.desa).mockResolvedValue(true)
    expect((await crida('PUT', '/entitats/1/espectacles/2', dadesEspectacle)).estat).toBe(200)
    expect(espectacleRepo.desa).toHaveBeenCalledWith('connexio-falsa', 1, 2, expect.objectContaining({ escenes: [{ id: 11, nom: 'Inici' }] }))
  })
  it('PUT: errors', async () => {
    expect((await crida('PUT', '/entitats/1/espectacles/x', dadesEspectacle)).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/espectacles/2', '{x')).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/espectacles/2', { ...dadesEspectacle, nom: '' })).estat).toBe(400)
    vi.mocked(espectacleRepo.desa).mockResolvedValue(false)
    expect((await crida('PUT', '/entitats/1/espectacles/2', dadesEspectacle)).estat).toBe(404)
    vi.mocked(espectacleRepo.detall).mockResolvedValue(null)
    expect((await crida('PUT', '/entitats/1/espectacles/2', dadesEspectacle)).estat).toBe(404)
  })

  it('DELETE', async () => {
    vi.mocked(espectacleRepo.elimina).mockResolvedValue(true)
    expect((await crida('DELETE', '/entitats/1/espectacles/2')).estat).toBe(204)
    vi.mocked(espectacleRepo.elimina).mockResolvedValue(false)
    expect((await crida('DELETE', '/entitats/1/espectacles/2')).estat).toBe(404)
    expect((await crida('DELETE', '/entitats/1/espectacles/x')).estat).toBe(400)
  })
})

describe('actuacions', () => {
  const base = '/entitats/1/espectacles/2/actuacions'
  const detall = { id: 5, espectacleId: 2, espectacleNom: 'Festa', nom: 'Estiu', data: '2026-07-01', escenes: [], persones: [] }
  const posicio = { perfilId: 3, x: 500, y: 500, peces: [7], descripcio: 'Amb barretina' }
  const cos = { nom: 'Estiu', data: '2026-07-01', escenes: [{ escenaId: 11, posicions: [posicio] }], persones: [3] }

  beforeEach(() => {
    vi.mocked(perfilRepo.llista).mockResolvedValue([
      { id: 3, nom: 'Anna', esAdministrador: false, esInterpret: true },
      { id: 4, nom: 'Pere', esAdministrador: true, esInterpret: false },
    ])
    vi.mocked(pecaRepo.llista).mockResolvedValue([{ id: 7, nom: 'Faldilla', tipusId: 1, imatgeClau: null }])
    vi.mocked(actuacioRepo.detall).mockResolvedValue(detall)
  })

  it('POST crea amb les escenes i els intèrprets', async () => {
    vi.mocked(actuacioRepo.crea).mockResolvedValue(5)
    expect(await crida('POST', base, cos)).toMatchObject({ estat: 201, json: detall })
    expect(actuacioRepo.crea).toHaveBeenCalledWith('connexio-falsa', 2, { ...cos, copiaDe: null })
  })
  it('POST copiant una altra actuació del mateix espectacle', async () => {
    vi.mocked(actuacioRepo.crea).mockResolvedValue(5)
    vi.mocked(actuacioRepo.esDeLEspectacle).mockResolvedValue(true)
    expect((await crida('POST', base, { ...cos, copiaDe: 4 })).estat).toBe(201)
    vi.mocked(actuacioRepo.esDeLEspectacle).mockResolvedValue(false)
    expect((await crida('POST', base, { ...cos, copiaDe: 4 })).json).toEqual({ error: 'Només es pot copiar una actuació del mateix espectacle.' })
  })
  it('POST: errors (espectacle, cos i persones que no són intèrprets)', async () => {
    expect((await crida('POST', base, '{x')).json).toEqual({ error: 'Cos de la petició no vàlid' })
    expect((await crida('POST', base, { ...cos, persones: [4] })).json).toEqual({ error: "Alguna persona no és un intèrpret de l'entitat." })
    expect((await crida('POST', base, { ...cos, data: '2025-01-01' })).json).toEqual({ error: "No es pot fer una actuació abans de l'estrena." })
    expect((await crida('POST', base, { ...cos, escenes: [{ escenaId: 11, posicions: [{ ...posicio, x: 0 }] }] })).json).toEqual({
      error: "Anna queda fora de l'escenari a l'escena «Inici».",
    })
    // Les peces han de ser de l'inventari de l'entitat
    expect((await crida('POST', base, { ...cos, escenes: [{ escenaId: 11, posicions: [{ ...posicio, peces: [8] }] }] })).json).toEqual({
      error: "Alguna peça no és del vestuari de l'entitat.",
    })
    expect(pecaRepo.llista).toHaveBeenCalledWith('connexio-falsa', 1)
    vi.mocked(espectacleRepo.detall).mockResolvedValue(null)
    expect((await crida('POST', base, cos)).json).toEqual({ error: 'Aquest espectacle no existeix.' })
    expect((await crida('POST', '/entitats/1/espectacles/x/actuacions', cos)).estat).toBe(404)
  })

  it('GET /:id', async () => {
    expect((await crida('GET', `${base}/5`)).json).toEqual(detall)
    vi.mocked(actuacioRepo.detall).mockResolvedValue(null)
    expect((await crida('GET', `${base}/5`)).estat).toBe(404)
    expect((await crida('GET', `${base}/x`)).estat).toBe(400)
    vi.mocked(espectacleRepo.detall).mockResolvedValue(null)
    expect((await crida('GET', `${base}/5`)).estat).toBe(404)
  })

  it('PUT desa (mai copia)', async () => {
    vi.mocked(actuacioRepo.desa).mockResolvedValue(true)
    expect((await crida('PUT', `${base}/5`, { ...cos, copiaDe: 4 })).estat).toBe(200)
    expect(actuacioRepo.desa).toHaveBeenCalledWith('connexio-falsa', 2, 5, { ...cos, copiaDe: null })
  })
  it('PUT: errors', async () => {
    expect((await crida('PUT', `${base}/x`, cos)).estat).toBe(400)
    expect((await crida('PUT', `${base}/5`, { ...cos, nom: '' })).estat).toBe(400)
    vi.mocked(actuacioRepo.desa).mockResolvedValue(false)
    expect((await crida('PUT', `${base}/5`, cos)).estat).toBe(404)
    vi.mocked(espectacleRepo.detall).mockResolvedValue(null)
    expect((await crida('PUT', `${base}/5`, cos)).estat).toBe(404)
  })

  it('DELETE', async () => {
    vi.mocked(actuacioRepo.elimina).mockResolvedValue(true)
    expect((await crida('DELETE', `${base}/5`)).estat).toBe(204)
    vi.mocked(actuacioRepo.elimina).mockResolvedValue(false)
    expect((await crida('DELETE', `${base}/5`)).estat).toBe(404)
    expect((await crida('DELETE', `${base}/x`)).estat).toBe(400)
    vi.mocked(espectacleRepo.detall).mockResolvedValue(null)
    expect((await crida('DELETE', `${base}/5`)).estat).toBe(404)
  })
})
