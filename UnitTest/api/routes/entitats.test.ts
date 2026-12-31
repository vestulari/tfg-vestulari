// Tests de les rutes de les entitats (apps/api/src/routes/entitats.ts) i dels middlewares membre i
// nomesAdmin tal com hi actuen.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as imatges from '@api/lib/imatges'
import * as entitatRepo from '@api/repositories/entitatRepository'
import * as plantillaRepo from '@api/repositories/plantillaRepository'
import { crida, entitat, membre } from './ajudes'

const novaEntitat = {
  nom: 'Esbart',
  anyCreacio: 1990,
  atributs: [],
  perfil: { nom: 'Jo', edat: 30, genere: 'altres', esInterpret: true, valors: [] },
}

beforeEach(() => membre())

describe('membre i nomesAdmin', () => {
  it('400 si l\'id de l\'entitat no és vàlid', async () => {
    expect(await crida('GET', '/entitats/abc')).toMatchObject({ estat: 400, json: { error: 'Identificador no vàlid' } })
  })
  it("404 si l'usuari no n'és membre", async () => {
    vi.mocked(entitatRepo.detallPerUsuari).mockResolvedValue(null)
    expect(await crida('GET', '/entitats/1')).toMatchObject({ estat: 404, json: { error: 'Aquesta entitat no existeix o no hi tens accés.' } })
  })
  it('403 si no és administrador', async () => {
    membre({ esAdministrador: false })
    expect(await crida('PATCH', '/entitats/1', { nom: 'X', anyCreacio: 1990 })).toMatchObject({
      estat: 403,
      json: { error: "Només els administradors de l'entitat poden fer això." },
    })
  })
})

describe('POST /entitats', () => {
  it("crea l'entitat amb la fàbrica i aplica la imatge", async () => {
    vi.mocked(entitatRepo.crea).mockResolvedValue(7)
    expect(await crida('POST', '/entitats', novaEntitat)).toMatchObject({ estat: 201, json: { id: 7 } })
    const [, usuari, nova] = vi.mocked(entitatRepo.crea).mock.calls[0]
    expect(usuari).toBe('u1')
    expect(nova.tipusPeca).toHaveLength(4)
    expect(nova.perfilCreador.esAdministrador).toBe(true)

    // La imatge es desa a la carpeta de l'entitat nova i amb la funció que en canvia la clau
    const guardaClau = vi.mocked(imatges.aplicaCanvi).mock.calls[0][4]
    expect(vi.mocked(imatges.aplicaCanvi).mock.calls[0][2]).toBe('entitats/7')
    await guardaClau('k')
    expect(entitatRepo.canviaImatge).toHaveBeenCalledWith('connexio-falsa', 7, 'k')
  })
  it("retorna l'avís si la imatge no s'ha pogut pujar", async () => {
    vi.mocked(entitatRepo.crea).mockResolvedValue(7)
    vi.mocked(imatges.aplicaCanvi).mockResolvedValue('avís')
    expect((await crida('POST', '/entitats', novaEntitat)).json).toEqual({ id: 7, avis: 'avís' })
  })
  it("accepta el dia d'avui encara que en UTC sigui el dia d'abans", async () => {
    // Les 00:30 de l'1 de gener aquí són les 23:30 del 31 de desembre en UTC (l'hora del servidor)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 31, 23, 30)))
    vi.mocked(entitatRepo.crea).mockResolvedValue(7)
    const avui = { anyCreacio: 2027, mesCreacio: 1, diaCreacio: 1 }
    expect((await crida('POST', '/entitats', { ...novaEntitat, ...avui })).estat).toBe(201)
    expect((await crida('PATCH', '/entitats/1', { nom: 'X', ...avui })).estat).not.toBe(400)
    // Demà sí que és futur
    expect(await crida('POST', '/entitats', { ...novaEntitat, ...avui, diaCreacio: 2 })).toMatchObject({ estat: 400, json: { error: 'La data no pot ser futura.' } })
    vi.useRealTimers()
  })
  it('errors del cos i de la validació', async () => {
    expect((await crida('POST', '/entitats', '{x')).estat).toBe(400)
    expect(await crida('POST', '/entitats', { ...novaEntitat, nom: '' })).toMatchObject({ estat: 400, json: { error: "El nom de l'entitat és obligatori." } })
  })
})

describe('GET /entitats/:id', () => {
  it("retorna l'entitat amb la URL de la imatge", async () => {
    const r = await crida('GET', '/entitats/1')
    expect(r.json).toMatchObject({ id: 1, imatgeUrl: 'url:entitats/1/foto', perfil: { id: 10 } })
    expect(r.json.imatgeClau).toBeUndefined()
  })
})

describe('PATCH /entitats/:id', () => {
  const cos = { nom: 'Nou nom', anyCreacio: 1990 }

  it("desa les dades i la imatge, i retorna l'entitat", async () => {
    expect((await crida('PATCH', '/entitats/1', cos)).json).toMatchObject({ id: 1, imatgeUrl: 'url:entitats/1/foto' })
    expect(entitatRepo.edita).toHaveBeenCalledWith('connexio-falsa', 1, { nom: 'Nou nom', descripcio: '', anyCreacio: 1990, mesCreacio: null, diaCreacio: null })
    await vi.mocked(imatges.aplicaCanvi).mock.calls[0][4](null)
    expect(entitatRepo.canviaImatge).toHaveBeenCalledWith('connexio-falsa', 1, null)
  })
  it("afegeix l'avís de la imatge", async () => {
    vi.mocked(imatges.aplicaCanvi).mockResolvedValue('avís')
    expect((await crida('PATCH', '/entitats/1', cos)).json).toMatchObject({ id: 1, avis: 'avís' })
  })
  it("retorna null si l'entitat ja no hi és en tornar-la a llegir", async () => {
    vi.mocked(entitatRepo.detallPerUsuari).mockResolvedValueOnce(entitat()).mockResolvedValueOnce(null)
    expect((await crida('PATCH', '/entitats/1', cos)).json).toBeNull()
  })
  it('errors del cos i de la validació', async () => {
    expect((await crida('PATCH', '/entitats/1', '{x')).estat).toBe(400)
    expect((await crida('PATCH', '/entitats/1', { nom: '', anyCreacio: 1990 })).estat).toBe(400)
  })
})

describe('GET /entitats/:id/imatge/fitxer', () => {
  it('retorna els bytes de la imatge, o 404', async () => {
    vi.mocked(imatges.fitxer).mockResolvedValue(new Response('bytes'))
    const r = await crida('GET', '/entitats/1/imatge/fitxer')
    expect(r.json).toBe('bytes')
    vi.mocked(imatges.fitxer).mockResolvedValue(null)
    expect((await crida('GET', '/entitats/1/imatge/fitxer')).estat).toBe(404)
  })
})

describe('DELETE /entitats/:id', () => {
  it("només el creador l'elimina, amb les imatges", async () => {
    expect((await crida('DELETE', '/entitats/1')).estat).toBe(403)
    membre({ esCreador: true })
    expect((await crida('DELETE', '/entitats/1')).estat).toBe(204)
    expect(entitatRepo.elimina).toHaveBeenCalledWith('connexio-falsa', 1)
    expect(imatges.esborraCarpeta).toHaveBeenCalledWith(expect.anything(), 'entitats/1')
  })
})

describe('creador', () => {
  it('GET administradors: només el creador', async () => {
    expect((await crida('GET', '/entitats/1/administradors')).estat).toBe(403)
    membre({ esCreador: true })
    vi.mocked(entitatRepo.altresAdministradors).mockResolvedValue([{ perfilId: 2, perfilNom: 'A', usuariNom: 'B' }])
    expect((await crida('GET', '/entitats/1/administradors')).json).toEqual([{ perfilId: 2, perfilNom: 'A', usuariNom: 'B' }])
  })

  it('POST creador passa el rol', async () => {
    vi.mocked(entitatRepo.passaCreador).mockResolvedValue({ ok: true })
    expect((await crida('POST', '/entitats/1/creador', { perfilId: 2 })).estat).toBe(204)
    expect(entitatRepo.passaCreador).toHaveBeenCalledWith('connexio-falsa', 'u1', 1, 2)
  })
  it('POST creador: errors', async () => {
    expect((await crida('POST', '/entitats/1/creador', { perfilId: 'x' })).json).toEqual({ error: 'Cal triar a qui vols passar el rol.' })
    expect((await crida('POST', '/entitats/1/creador', '{x')).estat).toBe(400)
    vi.mocked(entitatRepo.passaCreador).mockResolvedValue({ ok: false, motiu: 'no_creador' })
    expect((await crida('POST', '/entitats/1/creador', { perfilId: 2 })).estat).toBe(403)
    vi.mocked(entitatRepo.passaCreador).mockResolvedValue({ ok: false, motiu: 'no_administrador' })
    expect((await crida('POST', '/entitats/1/creador', { perfilId: 2 })).estat).toBe(400)
  })
})

describe('POST /entitats/:id/sortir', () => {
  it.each([
    [{ ok: true }, 204],
    [{ ok: false, motiu: 'es_creador' }, 409],
    [{ ok: false, motiu: 'no_membre' }, 404],
  ] as const)('%o: %i', async (resultat, estat) => {
    vi.mocked(entitatRepo.surt).mockResolvedValue(resultat)
    expect((await crida('POST', '/entitats/1/sortir')).estat).toBe(estat)
  })
})

describe('plantilla', () => {
  const atributs = [{ id: 1, nom: 'Talla', tipus: 'string' as const }]

  it('GET la poden veure tots els membres', async () => {
    membre({ esAdministrador: false })
    vi.mocked(plantillaRepo.llista).mockResolvedValue(atributs)
    expect((await crida('GET', '/entitats/1/plantilla')).json).toEqual(atributs)
  })
  it('PUT la desa i la torna', async () => {
    vi.mocked(plantillaRepo.llista).mockResolvedValue(atributs)
    const cos = { atributs: [{ id: 1, nom: 'Talla gran', tipus: 'string' }] }
    expect((await crida('PUT', '/entitats/1/plantilla', cos)).estat).toBe(200)
    expect(plantillaRepo.desa).toHaveBeenCalledWith('connexio-falsa', 1, [{ id: 1, nom: 'Talla gran', tipus: 'string' }])
  })
  it('PUT: errors', async () => {
    vi.mocked(plantillaRepo.llista).mockResolvedValue(atributs)
    expect((await crida('PUT', '/entitats/1/plantilla', '{x')).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/plantilla', { atributs: 'x' })).json).toEqual({ error: 'Els atributs no són vàlids.' })
  })
})
