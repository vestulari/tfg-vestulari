// Tests dels repositoris de perfils i d'invitacions
// (apps/api/src/repositories/{perfil,invitacio}Repository.ts).

import { describe, expect, it } from 'vitest'
import * as perfilRepo from '@api/repositories/perfilRepository'
import * as invitacioRepo from '@api/repositories/invitacioRepository'
import { sqlFals } from '../sqlFals'

const dades = {
  nom: 'Anna', edat: 20, genere: 'femeni' as const, esAdministrador: true, esInterpret: false,
  valors: [{ atributId: 1, valor: 'M' }],
}

describe('perfilRepository', () => {
  it('llista', async () => {
    const { sql } = sqlFals([[{ id: 1, nom: 'Anna', es_administrador: true, es_interpret: false }]])
    expect(await perfilRepo.llista(sql, 1)).toEqual([{ id: 1, nom: 'Anna', esAdministrador: true, esInterpret: false }])
  })

  it('detall, amb els valors i la invitació pendent (o cap)', async () => {
    const fila = { id: 3, nom: 'Anna', edat: 20, genere: 'femeni', es_administrador: false, es_interpret: true, es_creador: false, es_meu: true, compartit_amb: 'a@b.cat' }
    let f = sqlFals([[fila], [{ definicio_id: 1, valor: 'M' }], [{ id: 9, email: 'x@y.cat' }]])
    expect(await perfilRepo.detall(f.sql, 'u1', 1, 3)).toEqual({
      id: 3, nom: 'Anna', edat: 20, genere: 'femeni', esAdministrador: false, esInterpret: true, esCreador: false, esMeu: true,
      valors: [{ atributId: 1, valor: 'M' }], compartitAmb: 'a@b.cat', invitacio: { id: 9, email: 'x@y.cat' },
    })
    f = sqlFals([[fila], [], []])
    expect((await perfilRepo.detall(f.sql, 'u1', 1, 3))?.invitacio).toBeNull()
    expect(await perfilRepo.detall(sqlFals([[]]).sql, 'u1', 1, 3)).toBeNull()
  })

  it('crea el perfil amb els permisos i els valors', async () => {
    const { sql, consultes } = sqlFals([[{ id: 3 }]])
    expect(await perfilRepo.crea(sql, 1, dades)).toBe(3)
    const accions = consultes.map((c) => c.text.slice(0, 30))
    expect(accions[1]).toContain('insert into public.administra')
    expect(accions[2]).toContain('delete from public.interprets')
    expect(consultes.at(-1)?.valors).toEqual([1, 3, 'M'])
  })

  it('edita: no trobat, creador sense admin, o bé', async () => {
    expect(await perfilRepo.edita(sqlFals([[]]).sql, 1, 3, dades)).toEqual({ ok: false, motiu: 'no_trobat' })
    expect(await perfilRepo.edita(sqlFals([[{ es_creador: true }]]).sql, 1, 3, { ...dades, esAdministrador: false })).toEqual({
      ok: false,
      motiu: 'creador_admin',
    })
    const { sql, consultes } = sqlFals([[{ es_creador: false }]])
    expect(await perfilRepo.edita(sql, 1, 3, { ...dades, esAdministrador: false, esInterpret: true })).toEqual({ ok: true })
    expect(consultes[2].text).toContain('delete from public.administradors')
    expect(consultes[3].text).toContain('insert into public.interprets')
  })

  describe('comparteix', () => {
    it('perfil no trobat, ja compartit o amb invitació pendent', async () => {
      expect(await perfilRepo.comparteix(sqlFals([[]]).sql, 1, 3, 'a@b.cat')).toEqual({ ok: false, motiu: 'no_trobat' })
      expect(await perfilRepo.comparteix(sqlFals([[{ usuari_id: 'u2' }]]).sql, 1, 3, 'a@b.cat')).toEqual({ ok: false, motiu: 'ja_compartit' })
      expect(await perfilRepo.comparteix(sqlFals([[{ usuari_id: null }], [{ 1: 1 }]]).sql, 1, 3, 'a@b.cat')).toEqual({
        ok: false,
        motiu: 'perfil_amb_invitacio',
      })
    })
    it('correu sense compte, ja membre o ja convidat', async () => {
      const lliure = [{ usuari_id: null }]
      expect(await perfilRepo.comparteix(sqlFals([lliure, [], []]).sql, 1, 3, 'a@b.cat')).toEqual({ ok: false, motiu: 'sense_compte' })
      expect(await perfilRepo.comparteix(sqlFals([lliure, [], [{ id: 'u2' }], [{ 1: 1 }]]).sql, 1, 3, 'a@b.cat')).toEqual({ ok: false, motiu: 'ja_membre' })
      expect(await perfilRepo.comparteix(sqlFals([lliure, [], [{ id: 'u2' }], [], [{ 1: 1 }]]).sql, 1, 3, 'a@b.cat')).toEqual({
        ok: false,
        motiu: 'ja_convidat',
      })
    })
    it('torna a enviar una invitació rebutjada, o en crea una de nova', async () => {
      const lliure = [{ usuari_id: null }]
      let f = sqlFals([lliure, [], [{ id: 'u2' }], [], [], [{ id: 9 }]])
      expect(await perfilRepo.comparteix(f.sql, 1, 3, 'a@b.cat')).toEqual({ ok: true })
      expect(f.consultes).toHaveLength(6)
      f = sqlFals([lliure, [], [{ id: 'u2' }], [], [], []])
      expect(await perfilRepo.comparteix(f.sql, 1, 3, 'a@b.cat')).toEqual({ ok: true })
      expect(f.consultes[6]).toMatchObject({ text: expect.stringContaining('insert into public.invitacions'), valors: [1, 3, 'u2'] })
    })
  })

  it('cancelaInvitacio', async () => {
    expect(await perfilRepo.cancelaInvitacio(sqlFals([[{ id: 9 }]]).sql, 1, 3)).toBe(true)
    expect(await perfilRepo.cancelaInvitacio(sqlFals([[]]).sql, 1, 3)).toBe(false)
  })

  it('descomparteix', async () => {
    expect(await perfilRepo.descomparteix(sqlFals([[]]).sql, 'u1', 1, 3)).toEqual({ ok: false, motiu: 'no_trobat' })
    expect(await perfilRepo.descomparteix(sqlFals([[{ usuari_id: null, creada_per: 'u1' }]]).sql, 'u1', 1, 3)).toEqual({ ok: false, motiu: 'no_trobat' })
    expect(await perfilRepo.descomparteix(sqlFals([[{ usuari_id: 'u1', creada_per: 'u9' }]]).sql, 'u1', 1, 3)).toEqual({ ok: false, motiu: 'es_meu' })
    expect(await perfilRepo.descomparteix(sqlFals([[{ usuari_id: 'u2', creada_per: 'u2' }]]).sql, 'u1', 1, 3)).toEqual({ ok: false, motiu: 'es_creador' })
    const { sql, consultes } = sqlFals([[{ usuari_id: 'u2', creada_per: 'u1' }]])
    expect(await perfilRepo.descomparteix(sql, 'u1', 1, 3)).toEqual({ ok: true })
    expect(consultes[2].valors).toEqual([3, 'u2'])
  })
})

describe('invitacioRepository', () => {
  it('comptaPendents (0 si no hi ha fila)', async () => {
    expect(await invitacioRepo.comptaPendents(sqlFals([[{ n: 3 }]]).sql, 'u1')).toBe(3)
    expect(await invitacioRepo.comptaPendents(sqlFals([[]]).sql, 'u1')).toBe(0)
  })

  it('llistaPendents', async () => {
    const { sql } = sqlFals([[{ id: 1, entitat_id: 2, entitat_nom: 'E', entitat_imatge_clau: null, oberta: true }]])
    expect(await invitacioRepo.llistaPendents(sql, 'u1')).toEqual([{ id: 1, entitatId: 2, entitatNom: 'E', entitatImatgeClau: null, oberta: true }])
  })

  it('obre retorna el detall marcat com a obert, o null', async () => {
    const { sql } = sqlFals([[{ id: 1, entitat_id: 2, entitat_nom: 'E', entitat_imatge_clau: 'k', entitat_descripcio: 'd' }]])
    expect(await invitacioRepo.obre(sql, 'u1', 1)).toEqual({
      id: 1, entitatId: 2, entitatNom: 'E', entitatImatgeClau: 'k', oberta: true, entitatDescripcio: 'd',
    })
    expect(await invitacioRepo.obre(sqlFals([[]]).sql, 'u1', 1)).toBeNull()
  })

  it('accepta', async () => {
    const inv = [{ entitat_id: 2, perfil_id: 3 }]
    expect(await invitacioRepo.accepta(sqlFals([[]]).sql, 'u1', 1)).toEqual({ ok: false, motiu: 'no_trobada' })
    expect(await invitacioRepo.accepta(sqlFals([inv, [{ 1: 1 }]]).sql, 'u1', 1)).toEqual({ ok: false, motiu: 'ja_membre' })
    expect(await invitacioRepo.accepta(sqlFals([inv, [], []]).sql, 'u1', 1)).toEqual({ ok: false, motiu: 'perfil_no_disponible' })
    const { sql, consultes } = sqlFals([inv, [], [{ id: 3 }]])
    expect(await invitacioRepo.accepta(sql, 'u1', 1)).toEqual({ ok: true, entitatId: 2 })
    expect(consultes[3].text).toContain("set estat = 'acceptada'")
  })

  it('rebutja', async () => {
    expect(await invitacioRepo.rebutja(sqlFals([[{ id: 1 }]]).sql, 'u1', 1)).toBe(true)
    expect(await invitacioRepo.rebutja(sqlFals([[]]).sql, 'u1', 1)).toBe(false)
  })
})
