// Tests de les rutes dels comentaris dels figurins (apps/api/src/routes/comentaris.ts), que pengen de les
// actuacions: /entitats/:id/espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId/persones/:perfilId

import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as comentariRepo from '@api/repositories/comentariRepository'
import { crida, membre } from './ajudes'

const base = '/entitats/1/espectacles/2/actuacions/3/escenes/4/persones/5/comentaris'
const llista = [{ id: 7, perfilId: 10, autor: 'Jo', cos: 'Hola', data: '2026-12-20T10:00:00.000Z', respostaA: null, pucEliminar: true }]

beforeEach(() => {
  membre()
  vi.mocked(comentariRepo.actuaA).mockResolvedValue(30)
  vi.mocked(comentariRepo.llista).mockResolvedValue(llista)
})

describe('comentaris', () => {
  it('GET llista els comentaris, tal com els veu qui els demana', async () => {
    expect(await crida('GET', base)).toMatchObject({ estat: 200, json: llista })
    expect(comentariRepo.actuaA).toHaveBeenCalledWith('connexio-falsa', 1, 2, 3, 4, 5)
    expect(comentariRepo.llista).toHaveBeenCalledWith('connexio-falsa', 30, { perfilId: 10, esAdministrador: true })
  })

  it("GET: si la persona no surt a l'escena, o algun id no és vàlid, 404", async () => {
    vi.mocked(comentariRepo.actuaA).mockResolvedValue(null)
    expect((await crida('GET', base)).json).toEqual({ error: "Aquesta persona no surt a l'escenari d'aquesta escena." })
    vi.mocked(comentariRepo.actuaA).mockClear()
    expect((await crida('GET', base.replace('/escenes/4', '/escenes/x'))).estat).toBe(404)
    expect(comentariRepo.actuaA).not.toHaveBeenCalled()
  })

  it('POST escriu un comentari (també un intèrpret) i retorna la llista', async () => {
    membre({ esAdministrador: false })
    vi.mocked(comentariRepo.crea).mockResolvedValue(true)
    expect(await crida('POST', base, { cos: ' Hola ' })).toMatchObject({ estat: 201, json: llista })
    expect(comentariRepo.crea).toHaveBeenCalledWith('connexio-falsa', 30, 10, { cos: 'Hola', respostaA: null })
  })

  it('POST: errors (persona, cos, validació i resposta no vàlida)', async () => {
    expect((await crida('POST', base, '{x')).json).toEqual({ error: 'Cos de la petició no vàlid' })
    expect((await crida('POST', base, { cos: ' ' })).json).toEqual({ error: 'El comentari no pot estar buit.' })
    vi.mocked(comentariRepo.crea).mockResolvedValue(false)
    expect(await crida('POST', base, { cos: 'Hola', respostaA: 8 })).toMatchObject({
      estat: 400,
      json: { error: "Només es pot respondre un comentari d'aquest figurí." },
    })
    vi.mocked(comentariRepo.actuaA).mockResolvedValue(null)
    expect((await crida('POST', base, { cos: 'Hola' })).estat).toBe(404)
  })

  it("DELETE: l'autor o un administrador l'eliminen i retorna els que queden", async () => {
    vi.mocked(comentariRepo.autor).mockResolvedValue(10)
    membre({ esAdministrador: false })
    expect(await crida('DELETE', `${base}/7`)).toMatchObject({ estat: 200, json: llista })
    expect(comentariRepo.elimina).toHaveBeenCalledWith('connexio-falsa', 7)
    // Un administrador pot eliminar el d'una altra persona
    vi.mocked(comentariRepo.autor).mockResolvedValue(11)
    membre()
    expect((await crida('DELETE', `${base}/7`)).estat).toBe(200)
  })

  it('DELETE: errors (persona, id, comentari que no hi és i comentari d\'una altra persona)', async () => {
    expect((await crida('DELETE', `${base}/x`)).estat).toBe(400)
    vi.mocked(comentariRepo.autor).mockResolvedValue(null)
    expect((await crida('DELETE', `${base}/7`)).json).toEqual({ error: 'Aquest comentari no existeix.' })
    vi.mocked(comentariRepo.autor).mockResolvedValue(11)
    membre({ esAdministrador: false })
    vi.mocked(comentariRepo.elimina).mockClear()
    expect(await crida('DELETE', `${base}/7`)).toMatchObject({ estat: 403, json: { error: 'Només pots eliminar els teus comentaris.' } })
    expect(comentariRepo.elimina).not.toHaveBeenCalled()
    vi.mocked(comentariRepo.actuaA).mockResolvedValue(null)
    expect((await crida('DELETE', `${base}/7`)).estat).toBe(404)
  })
})
