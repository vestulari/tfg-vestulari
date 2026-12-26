// Tests del repositori dels comentaris dels figurins (apps/api/src/repositories/comentariRepository.ts)

import { describe, expect, it } from 'vitest'
import * as comentariRepo from '@api/repositories/comentariRepository'
import { sqlFals } from '../sqlFals'

describe('comentariRepository', () => {
  it("actuaA: la fila de l'escenari de la persona (dins de l'entitat), o null", async () => {
    const { sql, consultes } = sqlFals([[{ id: 30 }]])
    expect(await comentariRepo.actuaA(sql, 1, 2, 3, 4, 5)).toBe(30)
    expect(consultes[0].text).toMatch(/where e\.entitat_id = \?/)
    expect(consultes[0].valors).toEqual([1, 2, 3, 4, 5])
    expect(await comentariRepo.actuaA(sqlFals([[]]).sql, 1, 2, 3, 4, 5)).toBeNull()
  })

  it('llista: del més antic al més nou, i qui els pot eliminar', async () => {
    const files = [
      { id: 1, perfil_id: 10, autor: 'Anna', cos: 'Hola', data: new Date('2026-12-20T10:00:00Z'), resposta_a: null },
      { id: 2, perfil_id: 11, autor: 'Pau', cos: 'Bon dia', data: '2026-12-20T11:00:00Z', resposta_a: 1 },
    ]
    const { sql, consultes } = sqlFals([files, files])
    expect(await comentariRepo.llista(sql, 30, { perfilId: 10, esAdministrador: false })).toEqual([
      { id: 1, perfilId: 10, autor: 'Anna', cos: 'Hola', data: '2026-12-20T10:00:00.000Z', respostaA: null, pucEliminar: true },
      { id: 2, perfilId: 11, autor: 'Pau', cos: 'Bon dia', data: '2026-12-20T11:00:00.000Z', respostaA: 1, pucEliminar: false },
    ])
    expect(consultes[0].text).toMatch(/order by c\.data, c\.id/)
    expect(consultes[0].valors).toEqual([30])
    // Un administrador pot eliminar-los tots
    const admin = await comentariRepo.llista(sql, 30, { perfilId: 99, esAdministrador: true })
    expect(admin.map((c) => c.pucEliminar)).toEqual([true, true])
  })

  it('crea: crea el figurí si no en té, i escriu el comentari', async () => {
    const { sql, consultes } = sqlFals([[{ id: 40 }], []])
    expect(await comentariRepo.crea(sql, 30, 10, { cos: 'Hola', respostaA: null })).toBe(true)
    expect(consultes[0].text).toMatch(/insert into public\.figuris \(actua_a_id\) values \(\?\) on conflict \(actua_a_id\) do update/)
    expect(consultes[0].valors).toEqual([30])
    expect(consultes[1]).toMatchObject({ text: expect.stringContaining('insert into public.comentaris'), valors: [40, 10, null, 'Hola'] })
    expect(consultes).toHaveLength(2)
  })

  it('crea una resposta: només a un comentari del mateix figurí (també pot ser una resposta)', async () => {
    const bona = sqlFals([[{ id: 40 }], [{ 1: 1 }], []])
    expect(await comentariRepo.crea(bona.sql, 30, 10, { cos: 'Gràcies', respostaA: 7 })).toBe(true)
    expect(bona.consultes[1].text).toBe('select 1 from public.comentaris where id = ? and figuri_id = ?')
    expect(bona.consultes[1].valors).toEqual([7, 40])
    expect(bona.consultes[2].valors).toEqual([40, 10, 7, 'Gràcies'])

    const dolenta = sqlFals([[{ id: 40 }], []])
    expect(await comentariRepo.crea(dolenta.sql, 30, 10, { cos: 'Gràcies', respostaA: 8 })).toBe(false)
    expect(dolenta.consultes).toHaveLength(2)
  })

  it("autor: de qui és un comentari del figurí, o null; i eliminar", async () => {
    const { sql, consultes } = sqlFals([[{ perfil_id: 10 }], []])
    expect(await comentariRepo.autor(sql, 30, 7)).toBe(10)
    expect(consultes[0].valors).toEqual([7, 30])
    expect(await comentariRepo.autor(sqlFals([[]]).sql, 30, 7)).toBeNull()
    await comentariRepo.elimina(sql, 7)
    expect(consultes[1]).toEqual({ text: 'delete from public.comentaris where id = ?', valors: [7] })
  })
})
