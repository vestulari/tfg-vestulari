// Tests de la pantalla de l'escenari d'una escena (apps/web/src/pages/EscenaActuacio.tsx): des del detall
// de l'actuació només es mira; dins de l'esborrany (crear o editar l'actuació) s'hi posen persones i Guardar
// les passa a l'esborrany, que es desa amb el Guardar de l'actuació.

import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import type { ActuacioDetallDto, EspectacleDetallDto } from '@tfg-vestulari/shared'
import { ApiError } from '@web/adapters/api/ApiClient'
import { actuacioApi } from '@web/adapters/api/ActuacioApi'
import { espectacleApi } from '@web/adapters/api/EspectacleApi'
import { EsborranyActuacioLayout } from '@web/context/EsborranyActuacioContext'
import EditaActuacio from '@web/pages/EditaActuacio'
import EscenaActuacio from '@web/pages/EscenaActuacio'
import { estatNavegacio, muntaPagina, ubicacio } from './ajudes'

const espectacle: EspectacleDetallDto = {
  id: 3,
  nom: 'Rondalla',
  descripcio: null,
  anyEstrena: 2020,
  mesEstrena: null,
  diaEstrena: null,
  actuacions: [],
  escenes: [{ id: 1, nom: 'Jota' }, { id: 2, nom: 'Final' }],
}
const actuacio = (a: Partial<ActuacioDetallDto> = {}): ActuacioDetallDto => ({
  id: 7,
  espectacleId: 3,
  espectacleNom: 'Rondalla',
  nom: 'Festa Major',
  data: '2024-08-05',
  escenes: [
    { escenaId: 1, nom: 'Jota', posicions: [{ perfilId: 10, x: 200, y: 500 }] },
    { escenaId: 2, nom: 'Final', posicions: [] },
  ],
  persones: [{ perfilId: 10, nom: 'Lioba' }, { perfilId: 11, nom: 'Laia' }],
  ...a,
})
const principal = () => within(screen.getByRole('main'))
const deLaLlista = (nom: string) => principal().getAllByRole('button', { name: nom }).find((b) => b.classList.contains('escenari__persona'))!

describe('EscenaActuacio, des del detall (només per mirar)', () => {
  const patro = '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId'
  const munta = (estat?: unknown, ruta = '/entitat/1/espectacles/3/actuacions/7/escenes/1') => muntaPagina(<EscenaActuacio />, { patro, ruta, estat })

  it("amb l'actuació que passa el detall: l'escenari sense poder-lo tocar, i la fletxa hi torna", async () => {
    munta({ actuacio: actuacio() })
    expect(await screen.findByRole('heading', { name: 'Jota' })).toBeInTheDocument()
    expect(screen.getByText('Festa Major')).toBeInTheDocument()
    expect(actuacioApi.detall).not.toHaveBeenCalled()
    expect(principal().getByRole('group', { name: /Escenari/ })).toHaveTextContent('Lioba')
    expect(principal().queryByRole('button')).toBeNull()
    // La Laia actua però no surt en aquesta escena: no es veu
    expect(screen.queryByText('Laia')).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Torna enrere' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/7')
    expect(estatNavegacio().actuacio.id).toBe(7)
  })

  it("si no l'han passada, la demana; una escena que no es fa, un 404 o un error", async () => {
    vi.mocked(actuacioApi.detall).mockResolvedValueOnce(actuacio())
    const primer = munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Jota' })).toBeInTheDocument()
    expect(actuacioApi.detall).toHaveBeenCalledWith(1, 3, 7)
    primer.unmount()

    const segon = munta({ actuacio: actuacio() }, '/entitat/1/espectacles/3/actuacions/7/escenes/9')
    expect(await screen.findByText('Aquesta escena no es fa en aquesta actuació.')).toBeInTheDocument()
    segon.unmount()

    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    const tercer = munta()
    expect(await screen.findByRole('alert')).toHaveTextContent('Aquesta escena no es fa en aquesta actuació.')
    tercer.unmount()

    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar l'escena.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(actuacioApi.detall).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = munta()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol(actuacio())
    vi.mocked(actuacioApi.detall).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

// Les rutes filles de l'esborrany, com a index.tsx: el formulari i l'escenari de cada escena
const fills = (
  <>
    <Route index element={<EditaActuacio />} />
    <Route path="escenes/:escenaId" element={<EscenaActuacio />} />
  </>
)
const edita = (ruta = '/entitat/1/espectacles/3/actuacions/7/editar/escenes/2') =>
  muntaPagina(<EsborranyActuacioLayout />, {
    patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/editar',
    ruta,
    estat: { actuacio: actuacio() },
    fills,
  })

describe("EscenaActuacio, dins de l'esborrany", () => {
  it("s'hi posa una persona, Guardar torna al formulari, i es desa amb l'actuació", async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    vi.mocked(actuacioApi.desa).mockResolvedValue(actuacio())
    edita()
    expect(await screen.findByRole('heading', { name: 'Final' })).toBeInTheDocument()
    expect(screen.getByText('Festa Major')).toBeInTheDocument()
    // Sense canvis, la fletxa torna directament al formulari
    expect(screen.getByRole('link', { name: 'Torna enrere sense guardar' })).toHaveAttribute('href', '/entitat/1/espectacles/3/actuacions/7/editar')

    await userEvent.click(deLaLlista('Laia'))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/7/editar')
    expect(actuacioApi.desa).not.toHaveBeenCalled()
    // Al formulari ja es veu, i Guardar ho desa tot
    expect(within(screen.getByRole('link', { name: 'Final' }).closest('li')!).getByText('Actua 1 persona')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(actuacioApi.desa).toHaveBeenCalledWith(1, 3, 7, expect.objectContaining({
      escenes: [
        { escenaId: 1, posicions: [{ perfilId: 10, x: 200, y: 500 }] },
        { escenaId: 2, posicions: [{ perfilId: 11, x: 450, y: 500 }] },
      ],
    }))
  })

  it('des del formulari, cada escena porta al seu escenari', async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    edita('/entitat/1/espectacles/3/actuacions/7/editar')
    await userEvent.click(await screen.findByRole('link', { name: 'Jota' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/7/editar/escenes/1')
    expect(principal().getByRole('group', { name: /Escenari/ })).toHaveTextContent('Lioba')
    expect(deLaLlista('Lioba')).toBeDisabled()
  })

  it('sortir amb canvis sense guardar pregunta abans, i no els passa a l\'esborrany', async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    edita()
    await userEvent.click(await screen.findByRole('button', { name: 'Laia' }))
    await userEvent.click(screen.getByRole('button', { name: 'Torna enrere sense guardar' }))
    const finestra = screen.getByRole('dialog', { name: 'Vols sortir sense guardar?' })
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(finestra).not.toHaveAttribute('open')
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/7/editar/escenes/2')
    await userEvent.click(screen.getByRole('button', { name: 'Torna enrere sense guardar' }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Sortir sense guardar' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/7/editar')
    expect(within(screen.getByRole('link', { name: 'Final' }).closest('li')!).getByText('Encara no actua ningú')).toBeInTheDocument()
  })

  it("en una actuació nova, una escena acabada d'afegir ja té escenari", async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    muntaPagina(<EsborranyActuacioLayout />, {
      patro: '/entitat/:id/espectacles/:espectacleId/actuacions/nova',
      ruta: '/entitat/1/espectacles/3/actuacions/nova',
      fills,
    })
    await userEvent.click(await screen.findByRole('button', { name: /Afegir escenes/ }))
    const tria = screen.getByRole('dialog', { name: 'Quines escenes vols afegir?' })
    await userEvent.click(within(tria).getByRole('checkbox', { name: 'Jota' }))
    await userEvent.click(within(tria).getByRole('button', { name: 'Afegir escenes' }))
    await userEvent.click(screen.getByRole('link', { name: 'Jota' }))
    expect(screen.getByRole('heading', { name: 'Jota' })).toBeInTheDocument()
    expect(screen.getByText('Actuació nova')).toBeInTheDocument()
    expect(screen.getByText(/Encara no actua ningú en aquesta actuació/)).toBeInTheDocument()
  })

  it("una escena que no és a l'esborrany", async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    edita('/entitat/1/espectacles/3/actuacions/7/editar/escenes/9')
    expect(await screen.findByText('Aquesta escena no es fa en aquesta actuació.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
  })
})
