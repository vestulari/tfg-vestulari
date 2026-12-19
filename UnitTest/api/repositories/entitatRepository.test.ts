// Tests del repositori de les entitats (apps/api/src/repositories/entitatRepository.ts).

import { describe, expect, it } from 'vitest'
import * as entitatRepo from '@api/repositories/entitatRepository'
import type { EntitatNova } from '@api/factories/entitatFactory'
import { sqlFals } from '../sqlFals'

describe('entitatRepository', () => {
  it("llistaPerUsuari passa la clau de la imatge al format de l'API", async () => {
    const { sql, consultes } = sqlFals([[{ id: 1, nom: 'Esbart', imatge_clau: 'k' }]])
    expect(await entitatRepo.llistaPerUsuari(sql, 'u1')).toEqual([{ id: 1, nom: 'Esbart', imatgeClau: 'k' }])
    expect(consultes[0].valors).toEqual(['u1'])
  })

  it("detallPerUsuari retorna l'entitat amb el perfil, o null", async () => {
    const fila = {
      id: 1, nom: 'Esbart', imatge_clau: null, descripcio: 'd', any_creacio: 1990, mes_creacio: 2, dia_creacio: null,
      es_creador: true, perfil_id: 10, perfil_nom: 'Jo', es_administrador: true, es_interpret: false,
    }
    expect(await entitatRepo.detallPerUsuari(sqlFals([[fila]]).sql, 'u1', 1)).toEqual({
      id: 1, nom: 'Esbart', imatgeClau: null, descripcio: 'd', anyCreacio: 1990, mesCreacio: 2, diaCreacio: null,
      perfil: { id: 10, nom: 'Jo', esAdministrador: true, esInterpret: false, esCreador: true },
    })
    expect(await entitatRepo.detallPerUsuari(sqlFals([[]]).sql, 'u1', 1)).toBeNull()
  })

  it("crea guarda tot el que porta l'entitat nova", async () => {
    const nova: EntitatNova = {
      entitat: { nom: 'Esbart', descripcio: null, anyCreacio: 1990, mesCreacio: null, diaCreacio: null },
      atributsPerfil: [{ nom: 'Talla', tipus: 'string' }],
      perfilCreador: {
        nom: 'Jo', edat: 30, genere: 'altres', esAdministrador: true, esInterpret: true,
        valors: [{ atribut: 'Talla', valor: 'M' }, { atribut: 'Desconegut', valor: 'x' }],
      },
      tipusPeca: [{ nom: 'Camisa', atributs: [{ nom: 'Color', tipus: 'color' }] }],
      colors: [{ nom: 'Blanc', hex: '#FFFFFF' }],
    }
    // entitat, atribut, perfil, (admin, intèrpret, valor), tipus de peça, (atribut del tipus, color)
    const { sql, consultes } = sqlFals([[{ id: 7 }], [{ id: 20 }], [{ id: 30 }], [], [], [], [{ id: 40 }]])
    expect(await entitatRepo.crea(sql, 'u1', nova)).toBe(7)

    const taules = consultes.map((c) => /insert into public\.(\w+)/.exec(c.text)?.[1])
    expect(taules).toEqual([
      'entitats', 'definicions_atribut_perfil', 'perfils', 'administradors', 'interprets',
      'valors_atribut_perfil', 'plantilles_roba', 'definicions_atribut_roba', 'colors_vestuari',
    ])
    expect(consultes[5].valors).toEqual([20, 30, 'M'])
    expect(consultes[8].valors).toEqual([7, 'Blanc', '#FFFFFF'])
  })

  it('crea sense permisos ni valors no en guarda', async () => {
    const nova = {
      entitat: { nom: 'E', descripcio: null, anyCreacio: 1990, mesCreacio: null, diaCreacio: null },
      atributsPerfil: [],
      perfilCreador: { nom: 'Jo', edat: 30, genere: 'altres', esAdministrador: false, esInterpret: false, valors: [] },
      tipusPeca: [],
      colors: [],
    } as unknown as EntitatNova
    const { sql, consultes } = sqlFals([[{ id: 7 }], [{ id: 30 }]])
    await entitatRepo.crea(sql, 'u1', nova)
    expect(consultes).toHaveLength(2)
  })

  it('edita posa la descripció buida com a null', async () => {
    const { sql, consultes } = sqlFals()
    await entitatRepo.edita(sql, 1, { nom: 'E', descripcio: '', anyCreacio: 1990, mesCreacio: null, diaCreacio: null })
    expect(consultes[0].valors).toEqual(['E', null, 1990, null, null, 1])
    await entitatRepo.edita(sql, 1, { nom: 'E', descripcio: 'd', anyCreacio: 1990, mesCreacio: 1, diaCreacio: 2 })
    expect(consultes[1].valors).toEqual(['E', 'd', 1990, 1, 2, 1])
  })

  it('canviaImatge retorna la clau vella', async () => {
    expect(await entitatRepo.canviaImatge(sqlFals([[{ imatge_clau: 'v' }]]).sql, 1, 'n')).toBe('v')
    expect(await entitatRepo.canviaImatge(sqlFals([[]]).sql, 1, null)).toBeNull()
  })

  it("elimina esborra l'entitat", async () => {
    const { sql, consultes } = sqlFals()
    await entitatRepo.elimina(sql, 1)
    expect(consultes[0]).toEqual({ text: 'delete from public.entitats where id = ?', valors: [1] })
  })

  it('altresAdministradors', async () => {
    const { sql } = sqlFals([[{ perfil_id: 2, perfil_nom: 'A', usuari_nom: 'B' }]])
    expect(await entitatRepo.altresAdministradors(sql, 'u1', 1)).toEqual([{ perfilId: 2, perfilNom: 'A', usuariNom: 'B' }])
  })

  describe('passaCreador', () => {
    it('només el creador', async () => {
      expect(await entitatRepo.passaCreador(sqlFals([[]]).sql, 'u1', 1, 2)).toEqual({ ok: false, motiu: 'no_creador' })
      expect(await entitatRepo.passaCreador(sqlFals([[{ creada_per: 'u2' }]]).sql, 'u1', 1, 2)).toEqual({ ok: false, motiu: 'no_creador' })
    })
    it('a un altre administrador amb usuari', async () => {
      expect(await entitatRepo.passaCreador(sqlFals([[{ creada_per: 'u1' }], []]).sql, 'u1', 1, 2)).toEqual({ ok: false, motiu: 'no_administrador' })
      const { sql, consultes } = sqlFals([[{ creada_per: 'u1' }], [{ usuari_id: 'u2' }]])
      expect(await entitatRepo.passaCreador(sql, 'u1', 1, 2)).toEqual({ ok: true })
      expect(consultes[2].valors).toEqual(['u2', 1])
    })
  })

  describe('surt', () => {
    it("no es pot sortir d'una entitat que no existeix, ni sent el creador, ni sense perfil", async () => {
      expect(await entitatRepo.surt(sqlFals([[]]).sql, 'u1', 1)).toEqual({ ok: false, motiu: 'no_membre' })
      expect(await entitatRepo.surt(sqlFals([[{ creada_per: 'u1' }]]).sql, 'u1', 1)).toEqual({ ok: false, motiu: 'es_creador' })
      expect(await entitatRepo.surt(sqlFals([[{ creada_per: 'u2' }], []]).sql, 'u1', 1)).toEqual({ ok: false, motiu: 'no_membre' })
    })
    it('deixa el perfil lliure i rebutja la invitació acceptada', async () => {
      const { sql, consultes } = sqlFals([[{ creada_per: 'u2' }], [{ id: 10 }]])
      expect(await entitatRepo.surt(sql, 'u1', 1)).toEqual({ ok: true })
      expect(consultes[2].text).toContain("set estat = 'rebutjada'")
      expect(consultes[2].valors).toEqual([1, 10, 'u1'])
    })
  })
})
