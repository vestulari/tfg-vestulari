// Tests dels adapters de l'API (apps/web/src/adapters/api): cada funció crida la ruta i el mètode
// que toquen, amb el cos que toca. api() i apiFitxer() són simulats.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, apiFitxer } from '@web/adapters/api/ApiClient'
import { actuacioApi } from '@web/adapters/api/ActuacioApi'
import { comentariApi } from '@web/adapters/api/ComentariApi'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { espectacleApi } from '@web/adapters/api/EspectacleApi'
import { invitacioApi } from '@web/adapters/api/InvitacioAPI'
import { perfilApi } from '@web/adapters/api/PerfilApi'
import { usuariApi } from '@web/adapters/api/UsuariApi'
import { vestuariApi } from '@web/adapters/api/VestuariApi'

vi.mock('@web/adapters/api/ApiClient', async (original) => ({
  ...(await original<typeof import('@web/adapters/api/ApiClient')>()),
  api: vi.fn(),
  apiFitxer: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(api).mockResolvedValue('resposta')
  vi.mocked(apiFitxer).mockResolvedValue(new Blob())
})

// [nom, crida, ruta, mètode, cos]: el cos és el text JSON esperat, o undefined
type Cas = [string, () => Promise<unknown>, string, string | undefined, string | undefined]

const dades = { nom: 'X' } as never
const figuri = { entitatId: 1, espectacleId: 2, actuacioId: 3, escenaId: 4, perfilId: 5 }
const comentaris = '/entitats/1/espectacles/2/actuacions/3/escenes/4/persones/5/comentaris'
const casos: Cas[] = [
  // Actuacions
  ['actuacio.detall', () => actuacioApi.detall(1, 2, 3), '/entitats/1/espectacles/2/actuacions/3', undefined, undefined],
  ['actuacio.crea', () => actuacioApi.crea(1, 2, dades), '/entitats/1/espectacles/2/actuacions', 'POST', '{"nom":"X"}'],
  ['actuacio.desa', () => actuacioApi.desa(1, 2, 3, dades), '/entitats/1/espectacles/2/actuacions/3', 'PUT', '{"nom":"X"}'],
  ['actuacio.elimina', () => actuacioApi.elimina(1, 2, 3), '/entitats/1/espectacles/2/actuacions/3', 'DELETE', undefined],
  // Comentaris dels figurins
  ['comentari.llista', () => comentariApi.llista(figuri), `${comentaris}`, undefined, undefined],
  ['comentari.crea', () => comentariApi.crea(figuri, dades), `${comentaris}`, 'POST', '{"nom":"X"}'],
  ['comentari.elimina', () => comentariApi.elimina(figuri, 9), `${comentaris}/9`, 'DELETE', undefined],
  // Entitats
  ['entitat.llistaMeves', () => entitatApi.llistaMeves(), '/me/entitats', undefined, undefined],
  ['entitat.detall', () => entitatApi.detall(1), '/entitats/1', undefined, undefined],
  ['entitat.crea', () => entitatApi.crea(dades, null), '/entitats', 'POST', '{"nom":"X"}'],
  ['entitat.edita', () => entitatApi.edita(1, dades, null), '/entitats/1', 'PATCH', '{"nom":"X"}'],
  ['entitat.elimina', () => entitatApi.elimina(1), '/entitats/1', 'DELETE', undefined],
  ['entitat.administradors', () => entitatApi.administradors(1), '/entitats/1/administradors', undefined, undefined],
  ['entitat.passaCreador', () => entitatApi.passaCreador(1, 5), '/entitats/1/creador', 'POST', '{"perfilId":5}'],
  ['entitat.surt', () => entitatApi.surt(1), '/entitats/1/sortir', 'POST', undefined],
  ['entitat.plantilla', () => entitatApi.plantilla(1), '/entitats/1/plantilla', undefined, undefined],
  ['entitat.desaPlantilla', () => entitatApi.desaPlantilla(1, []), '/entitats/1/plantilla', 'PUT', '{"atributs":[]}'],
  // Espectacles
  ['espectacle.llista', () => espectacleApi.llista(1), '/entitats/1/espectacles', undefined, undefined],
  ['espectacle.detall', () => espectacleApi.detall(1, 2), '/entitats/1/espectacles/2', undefined, undefined],
  ['espectacle.crea', () => espectacleApi.crea(1, dades), '/entitats/1/espectacles', 'POST', '{"nom":"X"}'],
  ['espectacle.desa', () => espectacleApi.desa(1, 2, dades), '/entitats/1/espectacles/2', 'PUT', '{"nom":"X"}'],
  ['espectacle.elimina', () => espectacleApi.elimina(1, 2), '/entitats/1/espectacles/2', 'DELETE', undefined],
  // Invitacions
  ['invitacio.llista', () => invitacioApi.llista(), '/me/invitacions', undefined, undefined],
  ['invitacio.obre', () => invitacioApi.obre(4), '/me/invitacions/4', undefined, undefined],
  ['invitacio.accepta', () => invitacioApi.accepta(4), '/me/invitacions/4/accepta', 'POST', undefined],
  ['invitacio.rebutja', () => invitacioApi.rebutja(4), '/me/invitacions/4/rebutja', 'POST', undefined],
  // Perfils
  ['perfil.llista', () => perfilApi.llista(1), '/entitats/1/perfils', undefined, undefined],
  ['perfil.detall', () => perfilApi.detall(1, 5), '/entitats/1/perfils/5', undefined, undefined],
  ['perfil.crea', () => perfilApi.crea(1, dades), '/entitats/1/perfils', 'POST', '{"nom":"X"}'],
  ['perfil.edita', () => perfilApi.edita(1, 5, dades), '/entitats/1/perfils/5', 'PUT', '{"nom":"X"}'],
  ['perfil.comparteix', () => perfilApi.comparteix(1, 5, 'a@b.cat'), '/entitats/1/perfils/5/invitacio', 'POST', '{"email":"a@b.cat"}'],
  ['perfil.cancelaInvitacio', () => perfilApi.cancelaInvitacio(1, 5), '/entitats/1/perfils/5/invitacio', 'DELETE', undefined],
  ['perfil.descomparteix', () => perfilApi.descomparteix(1, 5), '/entitats/1/perfils/5/usuari', 'DELETE', undefined],
  // Usuari
  ['usuari.getMe', () => usuariApi.getMe(), '/me', undefined, undefined],
  ['usuari.canviaNom', () => usuariApi.canviaNom('Marc'), '/me', 'PATCH', '{"nom":"Marc"}'],
  ['usuari.treuImatge', () => usuariApi.treuImatge(), '/me/imatge', 'DELETE', undefined],
  // Vestuari
  ['vestuari.tipus', () => vestuariApi.tipus(1), '/entitats/1/tipus-peca', undefined, undefined],
  ['vestuari.creaTipus', () => vestuariApi.creaTipus(1, dades), '/entitats/1/tipus-peca', 'POST', '{"nom":"X"}'],
  ['vestuari.desaTipus', () => vestuariApi.desaTipus(1, 3, dades), '/entitats/1/tipus-peca/3', 'PUT', '{"nom":"X"}'],
  ['vestuari.eliminaTipus', () => vestuariApi.eliminaTipus(1, 3), '/entitats/1/tipus-peca/3', 'DELETE', undefined],
  ['vestuari.peces', () => vestuariApi.peces(1), '/entitats/1/peces', undefined, undefined],
  ['vestuari.peca', () => vestuariApi.peca(1, 7), '/entitats/1/peces/7', undefined, undefined],
  ['vestuari.creaPeca', () => vestuariApi.creaPeca(1, dades, null), '/entitats/1/peces', 'POST', '{"nom":"X"}'],
  ['vestuari.editaPeca', () => vestuariApi.editaPeca(1, 7, dades, null), '/entitats/1/peces/7', 'PUT', '{"nom":"X"}'],
  ['vestuari.eliminaPeca', () => vestuariApi.eliminaPeca(1, 7), '/entitats/1/peces/7', 'DELETE', undefined],
  ['vestuari.colors', () => vestuariApi.colors(1), '/entitats/1/colors', undefined, undefined],
  ['vestuari.desaColors', () => vestuariApi.desaColors(1, []), '/entitats/1/colors', 'PUT', '{"colors":[]}'],
  ['vestuari.afegeixColor', () => vestuariApi.afegeixColor(1, { nom: 'Ocre', hex: '#CC7722' }), '/entitats/1/colors', 'POST', '{"nom":"Ocre","hex":"#CC7722"}'],
]

describe('adapters', () => {
  it.each(casos)('%s', async (_nom, crida, ruta, metode, cos) => {
    expect(await crida()).toBe('resposta')
    const [path, init] = vi.mocked(api).mock.calls[0]
    expect(path).toBe(ruta)
    expect(init?.method).toBe(metode)
    expect(init?.body).toBe(cos)
  })

  it('les imatges es pugen dins d\'un formulari', async () => {
    const fitxer = new File(['x'], 'f.webp')
    await usuariApi.canviaImatge(fitxer)
    const [path, init] = vi.mocked(api).mock.calls[0]
    expect(path).toBe('/me/imatge')
    expect(init?.method).toBe('PUT')
    expect(((init?.body as FormData).get('imatge') as File).name).toBe('f.webp')

    await entitatApi.edita(1, dades, 'treu')
    expect((vi.mocked(api).mock.calls[1][1]?.body as FormData).get('treuImatge')).toBe('1')
  })

  it('els fitxers d\'imatge es baixen amb apiFitxer', async () => {
    await entitatApi.fitxerImatge(1)
    await vestuariApi.fitxerImatgePeca(1, 7)
    expect(vi.mocked(apiFitxer).mock.calls).toEqual([['/entitats/1/imatge/fitxer'], ['/entitats/1/peces/7/imatge/fitxer']])
  })
})
