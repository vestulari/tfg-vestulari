// Tests dels repositoris petits: usuaris, plantilla de perfil i colors
// (apps/api/src/repositories/{usuari,plantilla,color}Repository.ts).

import { describe, expect, it } from 'vitest'
import * as usuariRepo from '@api/repositories/usuariRepository'
import * as plantillaRepo from '@api/repositories/plantillaRepository'
import * as colorRepo from '@api/repositories/colorRepository'
import { sqlFals } from '../sqlFals'

describe('usuariRepository', () => {
  it("troba l'usuari", async () => {
    const { sql, consultes } = sqlFals([[{ id: 'u1', nom: 'Marc', imatge_clau: null }]])
    expect(await usuariRepo.troba(sql, 'u1')).toEqual({ id: 'u1', nom: 'Marc', imatge_clau: null })
    expect(consultes[0].valors).toEqual(['u1'])
  })

  it('canviaImatge retorna la clau vella (o null)', async () => {
    let f = sqlFals([[{ imatge_clau: 'vella' }]])
    expect(await usuariRepo.canviaImatge(f.sql, 'u1', 'nova')).toBe('vella')
    expect(f.consultes[1]).toMatchObject({ text: expect.stringContaining('update public.usuaris'), valors: ['nova', 'u1'] })
    f = sqlFals([[]])
    expect(await usuariRepo.canviaImatge(f.sql, 'u1', null)).toBeNull()
  })

  it("canviaNom diu si l'usuari existia", async () => {
    expect(await usuariRepo.canviaNom(sqlFals([[{ id: 'u1' }]]).sql, 'u1', 'Nou')).toBe(true)
    expect(await usuariRepo.canviaNom(sqlFals([[]]).sql, 'u1', 'Nou')).toBe(false)
  })
})

describe('plantillaRepository', () => {
  it('llista els atributs de l\'entitat', async () => {
    const { sql, consultes } = sqlFals([[{ id: 1, nom: 'Talla', tipus: 'string' }]])
    expect(await plantillaRepo.llista(sql, 3)).toEqual([{ id: 1, nom: 'Talla', tipus: 'string' }])
    expect(consultes[0].valors).toEqual([3])
  })

  it('desa: esborra els que falten, posa noms temporals, canvia i crea', async () => {
    const { sql, consultes } = sqlFals()
    await plantillaRepo.desa(sql, 3, [
      { id: 1, nom: 'Talla', tipus: 'string' },
      { id: null, nom: 'Pes', tipus: 'integer' },
    ])
    expect(consultes.map((c) => c.text.split(' ')[0])).toEqual(['delete', 'update', 'update', 'insert'])
    expect(consultes[0].valors).toEqual([3, [1]])
    expect(consultes[2].valors).toEqual(['Talla', 1, 3])
    expect(consultes[3].valors).toEqual([3, 'Pes', 'integer'])
  })

  it('desa sense cap atribut que es quedi no posa noms temporals', async () => {
    const { sql, consultes } = sqlFals()
    await plantillaRepo.desa(sql, 3, [])
    expect(consultes).toHaveLength(1)
  })
})

describe('colorRepository', () => {
  it('llista la paleta', async () => {
    const colors = [{ id: 1, nom: 'Blanc', hex: '#FFFFFF' }]
    expect(await colorRepo.llista(sqlFals([colors]).sql, 3)).toEqual(colors)
  })

  it('afegeix retorna el color nou, o null si el nom ja hi era', async () => {
    const nou = { id: 2, nom: 'Verd', hex: '#00FF00' }
    const { sql, consultes } = sqlFals([[nou]])
    expect(await colorRepo.afegeix(sql, 3, { nom: 'Verd', hex: '#00FF00' })).toEqual(nou)
    expect(consultes[0].text).toContain('on conflict (entitat_id, nom) do nothing')
    expect(consultes[0].valors).toEqual([3, 'Verd', '#00FF00'])
    expect(await colorRepo.afegeix(sqlFals([[]]).sql, 3, { nom: 'Verd', hex: '#00FF00' })).toBeNull()
  })

  it('desa no fa res si es treu un color que fa servir alguna peça', async () => {
    const { sql, consultes } = sqlFals([[{ nom: 'Blanc' }]])
    expect(await colorRepo.desa(sql, 3, [])).toEqual({ ok: false, motiu: 'en_us', noms: ['Blanc'] })
    expect(consultes).toHaveLength(1)
  })

  it('desa: esborra, posa noms temporals, canvia i crea', async () => {
    const { sql, consultes } = sqlFals([[]])
    const r = await colorRepo.desa(sql, 3, [
      { id: 1, nom: 'Blanc', hex: '#FFFFFF' },
      { id: null, nom: 'Verd', hex: '#00FF00' },
    ])
    expect(r).toEqual({ ok: true })
    expect(consultes.map((c) => c.text.split(' ')[0])).toEqual(['select', 'delete', 'update', 'update', 'insert'])
    expect(consultes[3].valors).toEqual(['Blanc', '#FFFFFF', 1, 3])
    expect(consultes[4].valors).toEqual([3, 'Verd', '#00FF00'])
  })

  it('desa sense colors que es quedin no posa noms temporals', async () => {
    const { sql, consultes } = sqlFals([[]])
    await colorRepo.desa(sql, 3, [{ id: null, nom: 'Verd', hex: '#00FF00' }])
    expect(consultes.map((c) => c.text.split(' ')[0])).toEqual(['select', 'delete', 'insert'])
  })
})
