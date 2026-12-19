// Tests dels repositoris del vestuari: tipus de peça i peces de roba
// (apps/api/src/repositories/{tipusPeca,peca}Repository.ts).

import { describe, expect, it } from 'vitest'
import * as tipusPecaRepo from '@api/repositories/tipusPecaRepository'
import * as pecaRepo from '@api/repositories/pecaRepository'
import { sqlFals } from '../sqlFals'

describe('tipusPecaRepository', () => {
  it('llista', async () => {
    expect(await tipusPecaRepo.llista(sqlFals([[{ id: 1, nom: 'Camisa' }]]).sql, 3)).toEqual([{ id: 1, nom: 'Camisa' }])
  })

  it('llistaAmbAtributs reparteix els atributs per tipus', async () => {
    const { sql } = sqlFals([
      [{ id: 1, nom: 'Camisa' }, { id: 2, nom: 'Faldilla' }],
      [{ id: 10, nom: 'Color', tipus: 'color', plantilla_id: 1 }, { id: 11, nom: 'Talla', tipus: 'string', plantilla_id: 2 }],
    ])
    expect(await tipusPecaRepo.llistaAmbAtributs(sql, 3)).toEqual([
      { id: 1, nom: 'Camisa', atributs: [{ id: 10, nom: 'Color', tipus: 'color' }] },
      { id: 2, nom: 'Faldilla', atributs: [{ id: 11, nom: 'Talla', tipus: 'string' }] },
    ])
  })

  it('detall, o null', async () => {
    const { sql } = sqlFals([[{ id: 1, nom: 'Camisa' }], [{ id: 10, nom: 'Color', tipus: 'color' }]])
    expect(await tipusPecaRepo.detall(sql, 3, 1)).toEqual({ id: 1, nom: 'Camisa', atributs: [{ id: 10, nom: 'Color', tipus: 'color' }] })
    expect(await tipusPecaRepo.detall(sqlFals([[]]).sql, 3, 1)).toBeNull()
  })

  it('crea el tipus i els atributs', async () => {
    const { sql, consultes } = sqlFals([[{ id: 5 }]])
    expect(await tipusPecaRepo.crea(sql, 3, { nom: 'Camisa', atributs: [{ id: null, nom: 'Color', tipus: 'color' }] })).toBe(5)
    expect(consultes[1].valors).toEqual([5, 'Color', 'color'])
  })

  it('desa: false si no és de l\'entitat', async () => {
    expect(await tipusPecaRepo.desa(sqlFals([[]]).sql, 3, 1, { nom: 'C', atributs: [] })).toBe(false)
  })
  it('desa: canvia el nom, esborra, posa noms temporals, canvia i crea', async () => {
    const { sql, consultes } = sqlFals([[{ id: 1 }]])
    const d = { nom: 'C', atributs: [{ id: 10, nom: 'Color', tipus: 'color' as const }, { id: null, nom: 'Talla', tipus: 'string' as const }] }
    expect(await tipusPecaRepo.desa(sql, 3, 1, d)).toBe(true)
    expect(consultes.map((c) => c.text.split(' ')[0])).toEqual(['update', 'delete', 'update', 'update', 'insert'])
  })
  it('desa sense atributs que es quedin', async () => {
    const { sql, consultes } = sqlFals([[{ id: 1 }]])
    await tipusPecaRepo.desa(sql, 3, 1, { nom: 'C', atributs: [] })
    expect(consultes).toHaveLength(2)
  })

  it('elimina: no trobat, té peces, o bé', async () => {
    expect(await tipusPecaRepo.elimina(sqlFals([[]]).sql, 3, 1)).toEqual({ ok: false, motiu: 'no_trobat' })
    expect(await tipusPecaRepo.elimina(sqlFals([[{ id: 1 }], [{ 1: 1 }]]).sql, 3, 1)).toEqual({ ok: false, motiu: 'te_peces' })
    const { sql, consultes } = sqlFals([[{ id: 1 }], []])
    expect(await tipusPecaRepo.elimina(sql, 3, 1)).toEqual({ ok: true })
    expect(consultes[2].text).toBe('delete from public.plantilles_roba where id = ?')
  })
})

describe('pecaRepository', () => {
  const dades = { nom: 'Camisa', descripcio: '', tipusId: 1, valors: [{ atributId: 10, valor: '7' }] }

  it('llista', async () => {
    const { sql } = sqlFals([[{ id: 9, nom: 'C', plantilla_id: 1, imatge_clau: null }]])
    expect(await pecaRepo.llista(sql, 3)).toEqual([{ id: 9, nom: 'C', tipusId: 1, imatgeClau: null }])
  })

  it('detall amb els valors, o null', async () => {
    const fila = { id: 9, nom: 'C', descripcio: null, plantilla_id: 1, tipus_nom: 'Camisa', imatge_clau: 'k', creada_per: 'Jo' }
    const { sql } = sqlFals([[fila], [{ atributId: 10, valor: '7' }]])
    expect(await pecaRepo.detall(sql, 3, 9)).toEqual({
      id: 9, nom: 'C', descripcio: null, tipusId: 1, tipusNom: 'Camisa', imatgeClau: 'k', creadaPer: 'Jo', valors: [{ atributId: 10, valor: '7' }],
    })
    expect(await pecaRepo.detall(sqlFals([[]]).sql, 3, 9)).toBeNull()
  })

  it('crea amb la descripció buida com a null', async () => {
    const { sql, consultes } = sqlFals([[{ id: 9 }]])
    expect(await pecaRepo.crea(sql, 3, 10, dades)).toBe(9)
    expect(consultes[0].valors).toEqual([3, 1, 'Camisa', null, 10])
    expect(consultes[1].valors).toEqual([10, 9, '7'])
    await pecaRepo.crea(sqlFals([[{ id: 9 }]]).sql, 3, 10, { ...dades, descripcio: 'd' })
  })

  it('edita: false si no és de l\'entitat, o torna a escriure els valors', async () => {
    expect(await pecaRepo.edita(sqlFals([[]]).sql, 3, 9, dades)).toBe(false)
    const { sql, consultes } = sqlFals([[{ id: 9 }]])
    expect(await pecaRepo.edita(sql, 3, 9, { ...dades, descripcio: 'd' })).toBe(true)
    expect(consultes[0].valors).toEqual(['Camisa', 'd', 9, 3])
    expect(consultes.map((c) => c.text.split(' ')[0])).toEqual(['update', 'delete', 'insert'])
    await pecaRepo.edita(sqlFals([[{ id: 9 }]]).sql, 3, 9, dades)
  })

  it('elimina retorna la clau de la foto, o undefined', async () => {
    expect(await pecaRepo.elimina(sqlFals([[{ imatge_clau: 'k' }]]).sql, 3, 9)).toBe('k')
    expect(await pecaRepo.elimina(sqlFals([[]]).sql, 3, 9)).toBeUndefined()
  })

  it('canviaImatge', async () => {
    expect(await pecaRepo.canviaImatge(sqlFals([[]]).sql, 3, 9, 'n')).toEqual({ ok: false })
    expect(await pecaRepo.canviaImatge(sqlFals([[{ imatge_clau: 'v' }]]).sql, 3, 9, 'n')).toEqual({ ok: true, vella: 'v' })
  })
})
