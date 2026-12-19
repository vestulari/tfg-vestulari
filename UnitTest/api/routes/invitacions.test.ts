// Tests de les rutes de les invitacions de l'usuari (apps/api/src/routes/invitacions.ts).

import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as invitacioRepo from '@api/repositories/invitacioRepository'
import { crida } from './ajudes'

const resum = { id: 5, entitatId: 1, entitatNom: 'Esbart', entitatImatgeClau: 'e/1', oberta: false }

beforeEach(() => vi.mocked(invitacioRepo.comptaPendents).mockResolvedValue(1))

describe('invitacions', () => {
  it('GET llista les pendents amb la URL de la imatge de l\'entitat', async () => {
    vi.mocked(invitacioRepo.llistaPendents).mockResolvedValue([resum])
    expect((await crida('GET', '/me/invitacions')).json).toEqual([
      { id: 5, entitatId: 1, entitatNom: 'Esbart', entitatImatgeUrl: 'url:e/1', oberta: false },
    ])
  })

  it('GET /:id obre la invitació, o 404 si no hi és', async () => {
    vi.mocked(invitacioRepo.obre).mockResolvedValue({ ...resum, oberta: true, entitatDescripcio: null })
    expect((await crida('GET', '/me/invitacions/5')).json).toMatchObject({ id: 5, entitatImatgeUrl: 'url:e/1' })
    vi.mocked(invitacioRepo.obre).mockResolvedValue(null)
    expect(await crida('GET', '/me/invitacions/5')).toMatchObject({ estat: 404, json: { error: 'Aquesta invitació ja no està disponible.' } })
  })

  it.each(['GET /me/invitacions/x', 'POST /me/invitacions/0/accepta', 'POST /me/invitacions/-1/rebutja'])(
    '%s: identificador no vàlid',
    async (peticio) => {
      const [metode, ruta] = peticio.split(' ')
      expect(await crida(metode, ruta)).toMatchObject({ estat: 400, json: { error: 'Identificador no vàlid' } })
    }
  )

  it('acceptar retorna l\'entitat i les pendents que queden', async () => {
    vi.mocked(invitacioRepo.accepta).mockResolvedValue({ ok: true, entitatId: 1 })
    expect(await crida('POST', '/me/invitacions/5/accepta')).toMatchObject({ estat: 200, json: { entitatId: 1, invitacionsPendents: 1 } })
  })

  it.each([
    ['no_trobada', 404],
    ['ja_membre', 409],
    ['perfil_no_disponible', 409],
  ] as const)('acceptar falla amb %s', async (motiu, estat) => {
    vi.mocked(invitacioRepo.accepta).mockResolvedValue({ ok: false, motiu })
    expect((await crida('POST', '/me/invitacions/5/accepta')).estat).toBe(estat)
  })

  it('rebutjar retorna les pendents, o 404', async () => {
    vi.mocked(invitacioRepo.rebutja).mockResolvedValue(true)
    expect((await crida('POST', '/me/invitacions/5/rebutja')).json).toEqual({ invitacionsPendents: 1 })
    vi.mocked(invitacioRepo.rebutja).mockResolvedValue(false)
    expect((await crida('POST', '/me/invitacions/5/rebutja')).estat).toBe(404)
  })
})
