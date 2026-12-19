// Tests de les rutes del vestuari (apps/api/src/routes/vestuari.ts): tipus de peça, peces i colors.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as imatges from '@api/lib/imatges'
import * as tipusPecaRepo from '@api/repositories/tipusPecaRepository'
import * as pecaRepo from '@api/repositories/pecaRepository'
import * as colorRepo from '@api/repositories/colorRepository'
import { crida, membre } from './ajudes'

const camisa = { id: 4, nom: 'Camisa', atributs: [{ id: 1, nom: 'Color', tipus: 'color' as const }] }
const colors = [{ id: 7, nom: 'Blanc', hex: '#FFFFFF' }]

beforeEach(() => {
  membre()
  vi.mocked(tipusPecaRepo.llista).mockResolvedValue([{ id: 4, nom: 'Camisa' }])
  vi.mocked(tipusPecaRepo.detall).mockResolvedValue(camisa)
  vi.mocked(colorRepo.llista).mockResolvedValue(colors)
})

describe('tipus de peça', () => {
  it('GET llista els tipus amb els atributs', async () => {
    vi.mocked(tipusPecaRepo.llistaAmbAtributs).mockResolvedValue([camisa])
    expect((await crida('GET', '/entitats/1/tipus-peca')).json).toEqual([camisa])
  })

  it('POST crea el tipus', async () => {
    vi.mocked(tipusPecaRepo.crea).mockResolvedValue(5)
    expect((await crida('POST', '/entitats/1/tipus-peca', { nom: 'Faldilla', atributs: [] })).estat).toBe(201)
    expect(tipusPecaRepo.crea).toHaveBeenCalledWith('connexio-falsa', 1, { nom: 'Faldilla', atributs: [] })
  })
  it('POST: errors i nom repetit', async () => {
    expect((await crida('POST', '/entitats/1/tipus-peca', '{x')).estat).toBe(400)
    expect((await crida('POST', '/entitats/1/tipus-peca', { nom: '', atributs: [] })).estat).toBe(400)
    expect(await crida('POST', '/entitats/1/tipus-peca', { nom: 'camisa', atributs: [] })).toMatchObject({
      estat: 409,
      json: { error: 'Ja hi ha un tipus de peça amb aquest nom.' },
    })
  })

  it('PUT desa el tipus (pot mantenir el seu propi nom)', async () => {
    vi.mocked(tipusPecaRepo.desa).mockResolvedValue(true)
    const cos = { nom: 'Camisa', atributs: [{ id: 1, nom: 'Color', tipus: 'color' }] }
    expect((await crida('PUT', '/entitats/1/tipus-peca/4', cos)).json).toEqual(camisa)
  })
  it('PUT: errors', async () => {
    const cos = { nom: 'Camisa', atributs: [] }
    expect((await crida('PUT', '/entitats/1/tipus-peca/x', cos)).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/tipus-peca/4', '{x')).estat).toBe(400)
    vi.mocked(tipusPecaRepo.detall).mockResolvedValueOnce(null)
    expect((await crida('PUT', '/entitats/1/tipus-peca/4', cos)).estat).toBe(404)
    expect((await crida('PUT', '/entitats/1/tipus-peca/4', { nom: 'Camisa', atributs: [{ id: 1, nom: 'Color', tipus: 'string' }] })).estat).toBe(400)
    vi.mocked(tipusPecaRepo.llista).mockResolvedValue([{ id: 4, nom: 'Camisa' }, { id: 5, nom: 'Faldilla' }])
    expect((await crida('PUT', '/entitats/1/tipus-peca/4', { nom: 'Faldilla', atributs: [] })).estat).toBe(409)
    vi.mocked(tipusPecaRepo.desa).mockResolvedValue(false)
    expect((await crida('PUT', '/entitats/1/tipus-peca/4', cos)).estat).toBe(404)
  })

  it.each([
    [{ ok: true }, 204],
    [{ ok: false, motiu: 'no_trobat' }, 404],
    [{ ok: false, motiu: 'te_peces' }, 409],
  ] as const)('DELETE %o: %i', async (resultat, estat) => {
    vi.mocked(tipusPecaRepo.elimina).mockResolvedValue(resultat)
    expect((await crida('DELETE', '/entitats/1/tipus-peca/4')).estat).toBe(estat)
  })
  it('DELETE: id no vàlid', async () => {
    expect((await crida('DELETE', '/entitats/1/tipus-peca/x')).estat).toBe(400)
  })
})

describe('peces de roba', () => {
  const peca = { id: 9, nom: 'Camisa blanca', descripcio: null, tipusId: 4, tipusNom: 'Camisa', imatgeClau: 'p/9', creadaPer: 'Jo', valors: [] }
  const cos = { nom: 'Camisa blanca', tipusId: 4, valors: [{ atributId: 1, valor: '7' }] }
  beforeEach(() => vi.mocked(pecaRepo.detall).mockResolvedValue(peca))

  it('GET llista les peces amb la URL de la foto', async () => {
    vi.mocked(pecaRepo.llista).mockResolvedValue([{ id: 9, nom: 'Camisa blanca', tipusId: 4, imatgeClau: null }])
    expect((await crida('GET', '/entitats/1/peces')).json).toEqual([{ id: 9, nom: 'Camisa blanca', tipusId: 4, imatgeUrl: null }])
  })

  it('POST crea la peça amb el perfil de qui la crea i aplica la foto', async () => {
    vi.mocked(pecaRepo.crea).mockResolvedValue(9)
    vi.mocked(pecaRepo.canviaImatge).mockResolvedValue({ ok: true, vella: 'p/vella' })
    expect(await crida('POST', '/entitats/1/peces', cos)).toMatchObject({ estat: 201, json: { id: 9, imatgeUrl: 'url:p/9' } })
    expect(pecaRepo.crea).toHaveBeenCalledWith('connexio-falsa', 1, 10, { nom: 'Camisa blanca', descripcio: '', tipusId: 4, valors: [{ atributId: 1, valor: '7' }] })
    const [, , carpeta, , guardaClau] = vi.mocked(imatges.aplicaCanvi).mock.calls[0]
    expect(carpeta).toBe('entitats/1/peces/9')
    expect(await guardaClau('nova')).toBe('p/vella')
    vi.mocked(pecaRepo.canviaImatge).mockResolvedValue({ ok: false })
    expect(await guardaClau('nova')).toBeNull()
  })
  it("POST retorna l'avís de la foto", async () => {
    vi.mocked(pecaRepo.crea).mockResolvedValue(9)
    vi.mocked(imatges.aplicaCanvi).mockResolvedValue('avís')
    expect((await crida('POST', '/entitats/1/peces', cos)).json.avis).toBe('avís')
  })
  it('POST: errors del cos, del tipus i dels valors', async () => {
    expect((await crida('POST', '/entitats/1/peces', '{x')).estat).toBe(400)
    expect((await crida('POST', '/entitats/1/peces', { ...cos, tipusId: 'x' })).json).toEqual({ error: 'Cal triar el tipus de peça.' })
    expect((await crida('POST', '/entitats/1/peces', null)).json).toEqual({ error: 'Cal triar el tipus de peça.' })
    vi.mocked(tipusPecaRepo.detall).mockResolvedValue(null)
    expect((await crida('POST', '/entitats/1/peces', cos)).json).toEqual({ error: 'Aquest tipus de peça no existeix.' })
    vi.mocked(tipusPecaRepo.detall).mockResolvedValue(camisa)
    expect((await crida('POST', '/entitats/1/peces', { ...cos, valors: [{ atributId: 1, valor: '99' }] })).estat).toBe(400)
  })

  it('GET /:pecaId retorna la peça, o 404, o 400', async () => {
    expect((await crida('GET', '/entitats/1/peces/9')).json).toMatchObject({ id: 9, imatgeUrl: 'url:p/9' })
    vi.mocked(pecaRepo.detall).mockResolvedValue(null)
    expect((await crida('GET', '/entitats/1/peces/9')).estat).toBe(404)
    expect((await crida('GET', '/entitats/1/peces/x')).estat).toBe(400)
  })

  it('PUT edita la peça i aplica la foto', async () => {
    vi.mocked(pecaRepo.edita).mockResolvedValue(true)
    vi.mocked(pecaRepo.canviaImatge).mockResolvedValue({ ok: true, vella: null })
    expect((await crida('PUT', '/entitats/1/peces/9', cos)).estat).toBe(200)
    await vi.mocked(imatges.aplicaCanvi).mock.calls[0][4](null)
    expect(pecaRepo.canviaImatge).toHaveBeenCalledWith('connexio-falsa', 1, 9, null)
  })
  it('PUT: errors', async () => {
    expect((await crida('PUT', '/entitats/1/peces/x', cos)).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/peces/9', '{x')).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/peces/9', { ...cos, tipusId: 5 })).json).toEqual({ error: "El tipus d'una peça no es pot canviar." })
    vi.mocked(pecaRepo.edita).mockResolvedValue(false)
    expect((await crida('PUT', '/entitats/1/peces/9', cos)).estat).toBe(404)
    vi.mocked(pecaRepo.detall).mockResolvedValue(null)
    expect((await crida('PUT', '/entitats/1/peces/9', cos)).estat).toBe(404)
  })

  it('DELETE elimina la peça i la foto', async () => {
    vi.mocked(pecaRepo.elimina).mockResolvedValue('p/9')
    expect((await crida('DELETE', '/entitats/1/peces/9')).estat).toBe(204)
    expect(imatges.esborra).toHaveBeenCalledWith(expect.anything(), 'p/9')
    vi.mocked(pecaRepo.elimina).mockResolvedValue(undefined)
    expect((await crida('DELETE', '/entitats/1/peces/9')).estat).toBe(404)
    expect((await crida('DELETE', '/entitats/1/peces/x')).estat).toBe(400)
  })

  it('GET /:pecaId/imatge/fitxer', async () => {
    vi.mocked(imatges.fitxer).mockResolvedValue(new Response('bytes'))
    expect((await crida('GET', '/entitats/1/peces/9/imatge/fitxer')).json).toBe('bytes')
    vi.mocked(imatges.fitxer).mockResolvedValue(null)
    expect(await crida('GET', '/entitats/1/peces/9/imatge/fitxer')).toMatchObject({ estat: 404, json: { error: 'Aquesta peça no té foto.' } })
    vi.mocked(pecaRepo.detall).mockResolvedValue(null)
    expect((await crida('GET', '/entitats/1/peces/9/imatge/fitxer')).estat).toBe(404)
    expect((await crida('GET', '/entitats/1/peces/x/imatge/fitxer')).estat).toBe(400)
  })
})

describe('colors', () => {
  it('GET retorna la paleta', async () => {
    expect((await crida('GET', '/entitats/1/colors')).json).toEqual(colors)
  })

  it('POST afegeix un color i retorna el color i la paleta', async () => {
    const nou = { id: 8, nom: 'Verd', hex: '#00FF00' }
    vi.mocked(colorRepo.afegeix).mockResolvedValue(nou)
    expect(await crida('POST', '/entitats/1/colors', { nom: 'Verd', hex: '#00ff00' })).toMatchObject({ estat: 201, json: { color: nou, colors } })
    expect(colorRepo.afegeix).toHaveBeenCalledWith('connexio-falsa', 1, { nom: 'Verd', hex: '#00FF00' })
  })
  it('POST: errors i nom repetit a la BD', async () => {
    expect((await crida('POST', '/entitats/1/colors', '{x')).estat).toBe(400)
    expect((await crida('POST', '/entitats/1/colors', { nom: 'Blanc', hex: '#000000' })).estat).toBe(400)
    vi.mocked(colorRepo.afegeix).mockResolvedValue(null)
    expect(await crida('POST', '/entitats/1/colors', { nom: 'Verd', hex: '#00FF00' })).toMatchObject({
      estat: 409,
      json: { error: 'Ja hi ha un color que es diu «Verd».' },
    })
  })
  it('POST només administradors', async () => {
    membre({ esAdministrador: false })
    expect((await crida('POST', '/entitats/1/colors', { nom: 'Verd', hex: '#00FF00' })).estat).toBe(403)
  })

  it('PUT desa la paleta sencera', async () => {
    vi.mocked(colorRepo.desa).mockResolvedValue({ ok: true })
    expect((await crida('PUT', '/entitats/1/colors', { colors: [{ id: 7, nom: 'Blanc', hex: '#ffffff' }] })).json).toEqual(colors)
  })
  it('PUT: errors i colors en ús', async () => {
    expect((await crida('PUT', '/entitats/1/colors', '{x')).estat).toBe(400)
    expect((await crida('PUT', '/entitats/1/colors', { colors: 'x' })).estat).toBe(400)
    vi.mocked(colorRepo.desa).mockResolvedValue({ ok: false, motiu: 'en_us', noms: ['Blanc'] })
    expect((await crida('PUT', '/entitats/1/colors', { colors: [] })).json).toEqual({
      error: 'No es pot treure el color «Blanc» perquè hi ha peces que els fan servir.',
    })
    vi.mocked(colorRepo.desa).mockResolvedValue({ ok: false, motiu: 'en_us', noms: ['Blanc', 'Negre'] })
    expect((await crida('PUT', '/entitats/1/colors', { colors: [] })).json.error).toContain('els colors «Blanc», «Negre»')
  })
})
