// Tests de les pantalles d'entrada (apps/web/src/pages): la landing, l'inici amb les entitats,
// la ruta Entitat (que carrega l'entitat) i l'inici d'una entitat.

import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@web/adapters/api/ApiClient'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import Landing from '@web/pages/LandingPage'
import Inici from '@web/pages/Inici'
import EntradaEntitat from '@web/pages/EntradaEntitat'
import { entitatDe, muntaPagina, ubicacio } from './ajudes'

describe('Landing', () => {
  it("el botó porta a iniciar sessió", async () => {
    muntaPagina(<Landing />, { patro: '/', ruta: '/' })
    expect(screen.getByRole('heading', { name: 'Vestulari' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Inicia sessió' }))
    expect(ubicacio()).toBe('/login')
  })
})

describe('Inici', () => {
  it("llista les entitats de l'usuari, que porten a cadascuna", async () => {
    vi.mocked(entitatApi.llistaMeves).mockResolvedValue([
      { id: 1, nom: 'Esbart', imatgeUrl: null },
      { id: 2, nom: 'Colla', imatgeUrl: 'https://img/2' },
    ])
    muntaPagina(<Inici />, { patro: '/inici', ruta: '/inici' })
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /Esbart/ })).toHaveAttribute('href', '/entitat/1')
    expect(screen.getByRole('link', { name: /Colla/ })).toHaveAttribute('href', '/entitat/2')
    expect(screen.getByRole('link', { name: /Crea una nova entitat/ })).toHaveAttribute('href', '/entitats/nova')
  })

  it('sense entitats, o si falla, ho diu', async () => {
    vi.mocked(entitatApi.llistaMeves).mockResolvedValueOnce([])
    const { unmount } = muntaPagina(<Inici />, { patro: '/inici', ruta: '/inici' })
    expect(await screen.findByText('Encara no pertanys a cap entitat.')).toBeInTheDocument()
    unmount()

    vi.mocked(entitatApi.llistaMeves).mockRejectedValueOnce(new Error('xarxa'))
    muntaPagina(<Inici />, { patro: '/inici', ruta: '/inici' })
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut carregar les entitats.")
  })
})

describe('Entitat i EntradaEntitat', () => {
  const munta = (ruta = '/entitat/1') => muntaPagina(<EntradaEntitat />, { patro: '/entitat/:id/', ruta })

  it("carrega l'entitat i mostra les seccions d'un administrador", async () => {
    munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Intèrprets' })).toHaveAttribute('href', '/entitat/1/interprets')
    expect(entitatApi.detall).toHaveBeenCalledWith(1)
    expect(screen.getByRole('link', { name: 'Vestuari' })).toHaveAttribute('href', '/entitat/1/vestuari')
    expect(screen.getByRole('link', { name: 'Espectacles' })).toHaveAttribute('href', '/entitat/1/espectacles')
    expect(screen.getByRole('link', { name: 'Configuració' })).toHaveAttribute('href', '/entitat/1/configuracio')
    expect(screen.getByRole('link', { name: "Canviar d'entitat" })).toHaveAttribute('href', '/inici')
  })

  it('els que no són administradors veuen el seu perfil', async () => {
    vi.mocked(entitatApi.detall).mockResolvedValue(entitatDe({ esAdministrador: false }))
    munta()
    expect(await screen.findByRole('link', { name: 'El meu perfil' })).toHaveAttribute('href', '/entitat/1/perfils/10')
    expect(screen.queryByRole('link', { name: 'Intèrprets' })).toBeNull()
  })

  it("un id que no és vàlid, una entitat que no hi és, o un error", async () => {
    const { unmount } = munta('/entitat/abc')
    expect(await screen.findByText('Aquesta entitat no existeix o no hi tens accés.')).toBeInTheDocument()
    expect(entitatApi.detall).not.toHaveBeenCalled()
    unmount()

    vi.mocked(entitatApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    const segon = munta()
    expect(await screen.findByText('Aquesta entitat no existeix o no hi tens accés.')).toBeInTheDocument()
    segon.unmount()

    vi.mocked(entitatApi.detall).mockRejectedValueOnce(new Error('xarxa'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar l'entitat.")
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/inici')
  })

  it("si es marxa abans de carregar, no fa res més", async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(entitatApi.detall).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    munta().unmount()
    resol(entitatDe())
    vi.mocked(entitatApi.detall).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    munta().unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})
