// Tests de les rutes dels perfils d'una entitat (apps/api/src/routes/perfils.ts).

import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as perfilRepo from '@api/repositories/perfilRepository'
import * as plantillaRepo from '@api/repositories/plantillaRepository'
import { crida, membre } from './ajudes'

const detall = {
  id: 3,
  nom: 'Anna',
  edat: 20,
  genere: 'femeni' as const,
  esAdministrador: false,
  esInterpret: true,
  esCreador: false,
  esMeu: false,
  valors: [],
  compartitAmb: null,
  invitacio: { id: 9, email: 'anna@exemple.cat' },
}
const dades = { nom: 'Anna', edat: 20, genere: 'femeni', esAdministrador: false, esInterpret: true, valors: [] }

beforeEach(() => {
  membre()
  vi.mocked(plantillaRepo.llista).mockResolvedValue([])
  vi.mocked(perfilRepo.detall).mockResolvedValue(detall)
})

describe('GET /perfils', () => {
  it('llista els perfils (només administradors)', async () => {
    vi.mocked(perfilRepo.llista).mockResolvedValue([{ id: 3, nom: 'Anna', esAdministrador: false, esInterpret: true }])
    expect((await crida('GET', '/entitats/1/perfils')).json).toHaveLength(1)
    membre({ esAdministrador: false })
    expect((await crida('GET', '/entitats/1/perfils')).estat).toBe(403)
  })
})

describe('POST /perfils', () => {
  it('crea el perfil i el retorna', async () => {
    vi.mocked(perfilRepo.crea).mockResolvedValue(3)
    expect(await crida('POST', '/entitats/1/perfils', dades)).toMatchObject({ estat: 201, json: { id: 3 } })
    expect(perfilRepo.crea).toHaveBeenCalledWith('connexio-falsa', 1, dades)
  })
  it('errors del cos i de la validació', async () => {
    expect((await crida('POST', '/entitats/1/perfils', '{x')).estat).toBe(400)
    expect((await crida('POST', '/entitats/1/perfils', { ...dades, nom: '' })).estat).toBe(400)
  })
})

describe('GET /perfils/:perfilId', () => {
  it('els administradors el veuen sencer', async () => {
    expect((await crida('GET', '/entitats/1/perfils/3')).json.invitacio).toEqual({ id: 9, email: 'anna@exemple.cat' })
  })
  it('la resta només veu el seu, i sense la invitació', async () => {
    membre({ esAdministrador: false, id: 3 })
    expect((await crida('GET', '/entitats/1/perfils/3')).json.invitacio).toBeNull()
    expect((await crida('GET', '/entitats/1/perfils/4')).estat).toBe(404)
  })
  it('400 si l\'id no és vàlid i 404 si no existeix', async () => {
    expect((await crida('GET', '/entitats/1/perfils/x')).estat).toBe(400)
    vi.mocked(perfilRepo.detall).mockResolvedValue(null)
    expect((await crida('GET', '/entitats/1/perfils/3')).estat).toBe(404)
  })
})

describe('PUT /perfils/:perfilId', () => {
  it('edita el perfil i el retorna', async () => {
    vi.mocked(perfilRepo.edita).mockResolvedValue({ ok: true })
    expect((await crida('PUT', '/entitats/1/perfils/3', dades)).json).toMatchObject({ id: 3 })
  })
  it('errors', async () => {
    expect((await crida('PUT', '/entitats/1/perfils/x', dades)).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/perfils/3', '{x')).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/perfils/3', { ...dades, edat: 500 })).estat).toBe(400)
    vi.mocked(perfilRepo.edita).mockResolvedValue({ ok: false, motiu: 'no_trobat' })
    expect((await crida('PUT', '/entitats/1/perfils/3', dades)).estat).toBe(404)
    vi.mocked(perfilRepo.edita).mockResolvedValue({ ok: false, motiu: 'creador_admin' })
    expect(await crida('PUT', '/entitats/1/perfils/3', dades)).toMatchObject({
      estat: 409,
      json: { error: "Al perfil del creador no se li pot treure el rol d'administrador." },
    })
  })
})

describe('POST /perfils/:perfilId/invitacio', () => {
  it("envia la invitació i retorna el perfil", async () => {
    vi.mocked(perfilRepo.comparteix).mockResolvedValue({ ok: true })
    const r = await crida('POST', '/entitats/1/perfils/3/invitacio', { email: ' anna@exemple.cat ' })
    expect(r).toMatchObject({ estat: 201, json: { enviada: true, missatge: "S'ha enviat la invitació a anna@exemple.cat.", perfil: { id: 3 } } })
    expect(perfilRepo.comparteix).toHaveBeenCalledWith('connexio-falsa', 1, 3, 'anna@exemple.cat')
  })
  it('si el perfil ja no hi és en tornar-lo a llegir, no el retorna', async () => {
    vi.mocked(perfilRepo.comparteix).mockResolvedValue({ ok: true })
    vi.mocked(perfilRepo.detall).mockResolvedValue(null)
    expect((await crida('POST', '/entitats/1/perfils/3/invitacio', { email: 'a@b.cat' })).json.perfil).toBeUndefined()
  })
  it('si el correu no té compte, no envia res', async () => {
    vi.mocked(perfilRepo.comparteix).mockResolvedValue({ ok: false, motiu: 'sense_compte' })
    expect(await crida('POST', '/entitats/1/perfils/3/invitacio', { email: 'a@b.cat' })).toMatchObject({ estat: 200, json: { enviada: false } })
  })
  it('errors', async () => {
    expect((await crida('POST', '/entitats/1/perfils/x/invitacio', { email: 'a@b.cat' })).estat).toBe(400)
    expect((await crida('POST', '/entitats/1/perfils/3/invitacio', {})).json).toEqual({ error: 'Cal escriure un correu.' })
    expect((await crida('POST', '/entitats/1/perfils/3/invitacio', '{x')).json).toEqual({ error: 'Cal escriure un correu.' })
    expect((await crida('POST', '/entitats/1/perfils/3/invitacio', { email: 'dolent' })).json).toEqual({ error: 'El correu no és vàlid.' })
    vi.mocked(perfilRepo.comparteix).mockResolvedValue({ ok: false, motiu: 'no_trobat' })
    expect((await crida('POST', '/entitats/1/perfils/3/invitacio', { email: 'a@b.cat' })).estat).toBe(404)
    vi.mocked(perfilRepo.comparteix).mockResolvedValue({ ok: false, motiu: 'ja_membre' })
    expect((await crida('POST', '/entitats/1/perfils/3/invitacio', { email: 'a@b.cat' })).estat).toBe(409)
  })
})

describe('DELETE /perfils/:perfilId/invitacio', () => {
  it('cancel·la la invitació i retorna el perfil, o 404', async () => {
    vi.mocked(perfilRepo.cancelaInvitacio).mockResolvedValue(true)
    expect((await crida('DELETE', '/entitats/1/perfils/3/invitacio')).estat).toBe(200)
    vi.mocked(perfilRepo.cancelaInvitacio).mockResolvedValue(false)
    expect((await crida('DELETE', '/entitats/1/perfils/3/invitacio')).estat).toBe(404)
    expect((await crida('DELETE', '/entitats/1/perfils/x/invitacio')).estat).toBe(400)
  })
})

describe('DELETE /perfils/:perfilId/usuari', () => {
  it.each([
    [{ ok: true }, 200],
    [{ ok: false, motiu: 'no_trobat' }, 404],
    [{ ok: false, motiu: 'es_meu' }, 409],
    [{ ok: false, motiu: 'es_creador' }, 409],
  ] as const)('%o: %i', async (resultat, estat) => {
    vi.mocked(perfilRepo.descomparteix).mockResolvedValue(resultat)
    expect((await crida('DELETE', '/entitats/1/perfils/3/usuari')).estat).toBe(estat)
  })
  it('400 si l\'id no és vàlid', async () => {
    expect((await crida('DELETE', '/entitats/1/perfils/0/usuari')).estat).toBe(400)
  })
})
