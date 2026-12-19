// Tests de les rutes de l'usuari autenticat (apps/api/src/routes/me.ts).

import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as imatges from '@api/lib/imatges'
import * as usuariRepo from '@api/repositories/usuariRepository'
import * as entitatRepo from '@api/repositories/entitatRepository'
import * as invitacioRepo from '@api/repositories/invitacioRepository'
import { crida } from './ajudes'

const usuari = { id: 'u1', nom: 'Marc', imatge_clau: 'usuaris/u1/foto' }
const esperat = { id: 'u1', nom: 'Marc', imatgeUrl: 'url:usuaris/u1/foto', email: 'u1@exemple.cat', invitacionsPendents: 2 }

beforeEach(() => {
  vi.mocked(usuariRepo.troba).mockResolvedValue(usuari)
  vi.mocked(invitacioRepo.comptaPendents).mockResolvedValue(2)
})

describe('GET /me', () => {
  it("retorna l'usuari amb la URL de la foto i les invitacions pendents", async () => {
    expect(await crida('GET', '/me')).toMatchObject({ estat: 200, json: esperat })
  })
  it("404 si l'usuari no existeix", async () => {
    vi.mocked(usuariRepo.troba).mockResolvedValue(undefined)
    expect((await crida('GET', '/me')).estat).toBe(404)
  })
})

describe('PATCH /me', () => {
  it('canvia el nom i retorna l\'usuari', async () => {
    vi.mocked(usuariRepo.canviaNom).mockResolvedValue(true)
    expect(await crida('PATCH', '/me', { nom: 'Marc' })).toMatchObject({ estat: 200, json: esperat })
    expect(usuariRepo.canviaNom).toHaveBeenCalledWith('connexio-falsa', 'u1', 'Marc')
  })
  it('rebutja cossos no vàlids', async () => {
    expect((await crida('PATCH', '/me', '{no json')).json).toEqual({ error: 'Cos de la petició no vàlid' })
    expect((await crida('PATCH', '/me', { nom: 3 })).json).toEqual({ error: 'Falta el nom' })
    expect((await crida('PATCH', '/me', null)).json).toEqual({ error: 'Falta el nom' })
    expect(await crida('PATCH', '/me', { nom: '' })).toMatchObject({ estat: 400, json: { error: "El nom d'usuari és obligatori." } })
  })
  it("404 si l'usuari no existeix (en canviar-lo o en tornar-lo a llegir)", async () => {
    vi.mocked(usuariRepo.canviaNom).mockResolvedValue(false)
    expect((await crida('PATCH', '/me', { nom: 'Marc' })).estat).toBe(404)
    vi.mocked(usuariRepo.canviaNom).mockResolvedValue(true)
    vi.mocked(usuariRepo.troba).mockResolvedValue(undefined)
    expect((await crida('PATCH', '/me', { nom: 'Marc' })).estat).toBe(404)
  })
})

describe('PUT /me/imatge', () => {
  const fitxer = new File(['x'], 'foto.webp')
  beforeEach(() => vi.mocked(imatges.llegeix).mockResolvedValue({ ok: true, fitxer }))

  it('puja la foto, la guarda i esborra la vella', async () => {
    vi.mocked(imatges.desa).mockResolvedValue({ ok: true, clau: 'usuaris/u1/nova' })
    vi.mocked(usuariRepo.canviaImatge).mockResolvedValue('usuaris/u1/vella')
    expect((await crida('PUT', '/me/imatge')).estat).toBe(200)
    expect(imatges.desa).toHaveBeenCalledWith(expect.anything(), 'usuari', 'usuaris/u1', fitxer)
    expect(imatges.esborra).toHaveBeenCalledWith(expect.anything(), 'usuaris/u1/vella')
  })
  it('retorna la resposta de llegeix si el cos no és vàlid', async () => {
    vi.mocked(imatges.llegeix).mockResolvedValue({ ok: false, resposta: new Response('{}', { status: 413 }) })
    expect((await crida('PUT', '/me/imatge')).estat).toBe(413)
  })
  it('400 si la imatge no és vàlida', async () => {
    vi.mocked(imatges.desa).mockResolvedValue({ ok: false, error: 'La imatge està buida.' })
    expect(await crida('PUT', '/me/imatge')).toMatchObject({ estat: 400, json: { error: 'La imatge està buida.' } })
  })
  it("si la BD falla, esborra la foto que s'acaba de pujar", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(imatges.desa).mockResolvedValue({ ok: true, clau: 'usuaris/u1/nova' })
    vi.mocked(usuariRepo.canviaImatge).mockRejectedValue(new Error('bd'))
    expect((await crida('PUT', '/me/imatge')).estat).toBe(500)
    expect(imatges.esborra).toHaveBeenCalledWith(expect.anything(), 'usuaris/u1/nova')
  })
  it("404 si l'usuari no existeix", async () => {
    vi.mocked(imatges.desa).mockResolvedValue({ ok: true, clau: 'c' })
    vi.mocked(usuariRepo.troba).mockResolvedValue(undefined)
    expect((await crida('PUT', '/me/imatge')).estat).toBe(404)
  })
})

describe('DELETE /me/imatge', () => {
  it('treu la foto i esborra la vella', async () => {
    vi.mocked(usuariRepo.canviaImatge).mockResolvedValue('usuaris/u1/vella')
    expect((await crida('DELETE', '/me/imatge')).estat).toBe(200)
    expect(usuariRepo.canviaImatge).toHaveBeenCalledWith('connexio-falsa', 'u1', null)
    expect(imatges.esborra).toHaveBeenCalledWith(expect.anything(), 'usuaris/u1/vella')
  })
  it("404 si l'usuari no existeix", async () => {
    vi.mocked(usuariRepo.troba).mockResolvedValue(undefined)
    expect((await crida('DELETE', '/me/imatge')).estat).toBe(404)
  })
})

describe('GET /me/entitats', () => {
  it('retorna les entitats amb la URL de la imatge', async () => {
    vi.mocked(entitatRepo.llistaPerUsuari).mockResolvedValue([{ id: 1, nom: 'Esbart', imatgeClau: null }])
    expect((await crida('GET', '/me/entitats')).json).toEqual([{ id: 1, nom: 'Esbart', imatgeUrl: null }])
  })
})
