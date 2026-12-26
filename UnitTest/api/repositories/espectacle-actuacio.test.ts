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
    escenes: [{ escenaId: 11, posicions: [{ perfilId: 3, x: 500, y: 500, peces: [] as number[], descripcio: '' }] }],
    persones: [3],
    copiaDe: null,
  }

  it("detall: escenes amb l'escenari (i el figurí de cadascú), persones, o null", async () => {
    const posicio = { perfilId: 3, x: 450, y: 500, peces: [7, 8], descripcio: 'Amb barretina' }
    const { sql, consultes } = sqlFals([
      [{ id: 5, nom: 'Estiu', data: '2026-07-01', espectacle_nom: 'Festa' }],
      [{ escena_id: 11, nom: 'Inici', posicions: [posicio] }],
      [{ perfil_id: 3, nom: 'Anna' }],
    ])
    expect(await actuacioRepo.detall(sql, 2, 5)).toEqual({
      id: 5, espectacleId: 2, espectacleNom: 'Festa', nom: 'Estiu', data: '2026-07-01',
      escenes: [{ escenaId: 11, nom: 'Inici', posicions: [posicio] }],
      persones: [{ perfilId: 3, nom: 'Anna' }],
    })
    expect(consultes[1].text).toMatch(/left join public\.figuris f on f\.actua_a_id = aa\.id/)
    expect(consultes[1].text).toMatch(/from public\.figuri_peces fp/)
    expect(consultes[1].text).toMatch(/'comentaris', \(select count\(\*\)::int from public\.comentaris c where c\.figuri_id = f\.id\)/)
    expect(await actuacioRepo.detall(sqlFals([[]]).sql, 2, 5)).toBeNull()
  })

  it('esDeLEspectacle', async () => {
    expect(await actuacioRepo.esDeLEspectacle(sqlFals([[{ 1: 1 }]]).sql, 2, 5)).toBe(true)
    expect(await actuacioRepo.esDeLEspectacle(sqlFals([[]]).sql, 2, 5)).toBe(false)
  })

  it("crea amb les persones i les escenes, i l'escenari de cadascuna", async () => {
    const { sql, consultes } = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }], [], [{ id: 30 }]])
    expect(await actuacioRepo.crea(sql, 2, dades)).toBe(5)
    expect(consultes[0].valors).toEqual([2, 'Estiu', '2026-07-01'])
    // Persones (esborrar i crear), representacions (esborrar i crear), escenari (treure i posar) i figurí
    expect(consultes).toHaveLength(9)
    expect(consultes[2].valors).toEqual([5, 3])
    expect(consultes[3].valors).toEqual([5, [11]])
    expect(consultes[4].valors).toEqual([5, 11])
    expect(consultes[5].valors).toEqual([20, [3]])
    expect(consultes[6].text).toMatch(/on conflict \(representacio_id, interpret_id\) do update/)
    expect(consultes[6].valors).toEqual([20, 3, 500, 500])
    expect(consultes[6].text).toMatch(/returning id/)
    // Sense peces ni descripció, el figurí s'esborra (si n'hi havia i no té comentaris); si no, es buida
    expect(consultes[7].text).toMatch(/delete from public\.figuris f where f\.actua_a_id = \? and not exists \(select 1 from public\.comentaris c/)
    expect(consultes[7].valors).toEqual([30])
    expect(consultes[8]).toEqual({ text: 'update public.figuris set descripcio = null where actua_a_id = ? returning id', valors: [30] })
  })

  it('un figurí buit amb comentaris no s\'esborra: se li treuen les peces i la descripció', async () => {
    const { sql, consultes } = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }], [], [{ id: 30 }], [], [{ id: 40 }]])
    await actuacioRepo.crea(sql, 2, dades)
    expect(consultes[9]).toEqual({ text: 'delete from public.figuri_peces where figuri_id = ?', valors: [40] })
    expect(consultes).toHaveLength(10)
  })

  it('crea copiant una altra actuació: el figurí ja ve a les dades, no es copia res més', async () => {
    const { sql, consultes } = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }], [], [{ id: 30 }]])
    await actuacioRepo.crea(sql, 2, { ...dades, copiaDe: 4 })
    expect(consultes).toHaveLength(9)
  })

  it('desa el figurí de cada persona: la descripció i les peces (treu les que ja no hi són)', async () => {
    const posicio = { perfilId: 3, x: 500, y: 500, peces: [7, 8], descripcio: 'Amb barretina' }
    const { sql, consultes } = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }], [], [{ id: 30 }], [{ id: 40 }]])
    await actuacioRepo.crea(sql, 2, { ...dades, escenes: [{ escenaId: 11, posicions: [posicio] }] })
    expect(consultes[7].text).toMatch(/insert into public\.figuris .* on conflict \(actua_a_id\) do update set descripcio = excluded\.descripcio returning id/)
    expect(consultes[7].valors).toEqual([30, 'Amb barretina'])
    expect(consultes[8]).toMatchObject({ text: expect.stringContaining('delete from public.figuri_peces'), valors: [40, [7, 8]] })
    expect(consultes[9]).toMatchObject({ text: expect.stringContaining('insert into public.figuri_peces'), valors: [40, 7] })
    expect(consultes[10].valors).toEqual([40, 8])
    expect(consultes).toHaveLength(11)

    // Només amb descripció (sense peces), també hi ha figurí; i sense descripció es desa null
    const nomesDescripcio = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }], [], [{ id: 30 }], [{ id: 40 }]])
    await actuacioRepo.crea(nomesDescripcio.sql, 2, {
      ...dades,
      escenes: [{ escenaId: 11, posicions: [{ ...posicio, peces: [] }] }],
    })
    expect(nomesDescripcio.consultes[7].valors).toEqual([30, 'Amb barretina'])
    expect(nomesDescripcio.consultes[8].valors).toEqual([40, []])
    expect(nomesDescripcio.consultes).toHaveLength(9)

    const nomesPeces = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }], [], [{ id: 30 }], [{ id: 40 }]])
    await actuacioRepo.crea(nomesPeces.sql, 2, {
      ...dades,
      escenes: [{ escenaId: 11, posicions: [{ ...posicio, peces: [7], descripcio: '' }] }],
    })
    expect(nomesPeces.consultes[7].valors).toEqual([30, null])
  })

  it("desa: false si no és de l'espectacle, o desa persones, escenes i escenari", async () => {
    expect(await actuacioRepo.desa(sqlFals([[]]).sql, 2, 5, dades)).toBe(false)
    const { sql, consultes } = sqlFals([[{ id: 5 }], [], [], [], [{ id: 20 }], [], [{ id: 30 }]])
    expect(await actuacioRepo.desa(sql, 2, 5, dades)).toBe(true)
    expect(consultes).toHaveLength(9)
  })

  it('elimina', async () => {
    expect(await actuacioRepo.elimina(sqlFals([[{ id: 5 }]]).sql, 2, 5)).toBe(true)
    expect(await actuacioRepo.elimina(sqlFals([[]]).sql, 2, 5)).toBe(false)
  })
})
