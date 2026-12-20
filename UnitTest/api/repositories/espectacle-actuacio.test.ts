// Tests dels repositoris d'espectacles i d'actuacions
// (apps/api/src/repositories/{espectacle,actuacio}Repository.ts).

import { describe, expect, it } from 'vitest'
import * as espectacleRepo from '@api/repositories/espectacleRepository'
import * as actuacioRepo from '@api/repositories/actuacioRepository'
import { sqlFals } from '../sqlFals'

describe('espectacleRepository', () => {
  const dades = { nom: 'Festa', descripcio: '', anyEstrena: 2026, mesEstrena: null, diaEstrena: null, escenes: [{ id: 11, nom: 'Inici' }, { id: null, nom: 'Final' }] }

  it('llista', async () => {
    expect(await espectacleRepo.llista(sqlFals([[{ id: 2, nom: 'Festa', any_estrena: 2026 }]]).sql, 1)).toEqual([{ id: 2, nom: 'Festa', anyEstrena: 2026 }])
  })

  it('detall amb les escenes i les actuacions, o null', async () => {
    const fila = { id: 2, nom: 'Festa', descripcio: null, any_estrena: 2026, mes_estrena: 3, dia_estrena: null }
    const { sql } = sqlFals([[fila], [{ id: 11, nom: 'Inici' }], [{ id: 5, nom: 'Estiu', data: '2026-07-01' }]])
    expect(await espectacleRepo.detall(sql, 1, 2)).toEqual({
      id: 2, nom: 'Festa', descripcio: null, anyEstrena: 2026, mesEstrena: 3, diaEstrena: null,
      escenes: [{ id: 11, nom: 'Inici' }], actuacions: [{ id: 5, nom: 'Estiu', data: '2026-07-01' }],
    })
    expect(await espectacleRepo.detall(sqlFals([[]]).sql, 1, 2)).toBeNull()
  })

  it('crea amb les escenes en ordre', async () => {
    const { sql, consultes } = sqlFals([[{ id: 2 }]])
    expect(await espectacleRepo.crea(sql, 1, dades)).toBe(2)
    expect(consultes[0].valors).toEqual([1, 'Festa', null, 2026, null, null])
    expect(consultes[1].valors).toEqual([2, 'Inici', 1])
    expect(consultes[2].valors).toEqual([2, 'Final', 2])
    await espectacleRepo.crea(sqlFals([[{ id: 2 }]]).sql, 1, { ...dades, descripcio: 'd' })
  })

  it('desa: false si no és de l\'entitat; si no, canvia, esborra i crea escenes', async () => {
    expect(await espectacleRepo.desa(sqlFals([[]]).sql, 1, 2, dades)).toBe(false)
    const { sql, consultes } = sqlFals([[{ 1: 1 }]])
    expect(await espectacleRepo.desa(sql, 1, 2, { ...dades, descripcio: 'd' })).toBe(true)
    expect(consultes[1].valors).toEqual(['Festa', 'd', 2026, null, null, 2])
    expect(consultes[2].valors).toEqual([2, [11]])
    expect(consultes[3].valors).toEqual(['Inici', 1, 11, 2])
    expect(consultes[4].valors).toEqual([2, 'Final', 2])
    await espectacleRepo.desa(sqlFals([[{ 1: 1 }]]).sql, 1, 2, dades)
  })

  it('elimina', async () => {
    expect(await espectacleRepo.elimina(sqlFals([[{ id: 2 }]]).sql, 1, 2)).toBe(true)
    expect(await espectacleRepo.elimina(sqlFals([[]]).sql, 1, 2)).toBe(false)
  })
})

describe('actuacioRepository', () => {
  const dades = {
    nom: 'Estiu',
    data: '2026-07-01',
    escenes: [{ escenaId: 11, posicions: [{ perfilId: 3, x: 500, y: 500 }] }],
    persones: [3],
    copiaDe: null,
  }

  it("detall: escenes amb l'escenari, persones, o null", async () => {
    const { sql } = sqlFals([
      [{ id: 5, nom: 'Estiu', data: '2026-07-01', espectacle_nom: 'Festa' }],
      [{ escena_id: 11, nom: 'Inici', posicions: [{ perfilId: 3, x: 450, y: 500 }] }],
      [{ perfil_id: 3, nom: 'Anna' }],
    ])
    expect(await actuacioRepo.detall(sql, 2, 5)).toEqual({
      id: 5, espectacleId: 2, espectacleNom: 'Festa', nom: 'Estiu', data: '2026-07-01',
      escenes: [{ escenaId: 11, nom: 'Inici', posicions: [{ perfilId: 3, x: 450, y: 500 }] }],
      persones: [{ perfilId: 3, nom: 'Anna' }],
    })
    expect(await actuacioRepo.detall(sqlFals([[]]).sql, 2, 5)).toBeNull()
  })

  it('esDeLEspectacle', async () => {
    expect(await actuacioRepo.esDeLEspectacle(sqlFals([[{ 1: 1 }]]).sql, 2, 5)).toBe(true)
    expect(await actuacioRepo.esDeLEspectacle(sqlFals([[]]).sql, 2, 5)).toBe(false)
  })

  it("crea amb les persones i les escenes, i l'escenari de cadascuna", async () => {
    const { sql, consultes } = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }]])
    expect(await actuacioRepo.crea(sql, 2, dades)).toBe(5)
    expect(consultes[0].valors).toEqual([2, 'Estiu', '2026-07-01'])
    // Persones (esborrar i crear), representacions (esborrar i crear) i escenari (treure i posar)
    expect(consultes).toHaveLength(7)
    expect(consultes[2].valors).toEqual([5, 3])
    expect(consultes[3].valors).toEqual([5, [11]])
    expect(consultes[4].valors).toEqual([5, 11])
    expect(consultes[5].valors).toEqual([20, [3]])
    expect(consultes[6].text).toMatch(/on conflict \(representacio_id, interpret_id\) do update/)
    expect(consultes[6].valors).toEqual([20, 3, 500, 500])
  })

  it("crea copiant els figurins (i les seves peces) de qui surt a la mateixa escena a l'origen", async () => {
    const parelles = [{ origen_id: 100, desti_id: 200 }, { origen_id: 101, desti_id: 201 }]
    // insert actuació, 6 consultes de persones, escenes i escenari, parelles, i per cada parella: figurí, (peces)
    const { sql, consultes } = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }], [], [], parelles, [{ id: 300 }], [], []])
    await actuacioRepo.crea(sql, 2, { ...dades, copiaDe: 4 })
    expect(consultes[7].valors).toEqual([5, 4])
    expect(consultes[8].valors).toEqual([200, 100])
    expect(consultes[9]).toMatchObject({ text: expect.stringContaining('insert into public.figuri_peces'), valors: [300, 100] })
    // La segona no té figurí: no es copien peces
    expect(consultes[10].valors).toEqual([201, 101])
    expect(consultes).toHaveLength(11)
  })

  it("desa: false si no és de l'espectacle, o desa persones, escenes i escenari", async () => {
    expect(await actuacioRepo.desa(sqlFals([[]]).sql, 2, 5, dades)).toBe(false)
    const { sql, consultes } = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }]])
    expect(await actuacioRepo.desa(sql, 2, 5, dades)).toBe(true)
    expect(consultes).toHaveLength(7)
  })

  it('elimina', async () => {
    expect(await actuacioRepo.elimina(sqlFals([[{ id: 5 }]]).sql, 2, 5)).toBe(true)
    expect(await actuacioRepo.elimina(sqlFals([[]]).sql, 2, 5)).toBe(false)
  })
})
