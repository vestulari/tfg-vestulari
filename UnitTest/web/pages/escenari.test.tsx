// Tests de la pantalla de l'escenari d'una escena (apps/web/src/pages/EscenaActuacio.tsx): des del detall
// de l'actuació només es mira (i es veu el vestuari de cadascú, amb els comentaris de ComentarisFiguri); dins de l'esborrany (crear o editar
// l'actuació) s'hi posen persones, se'ls edita el vestuari (EditaVestuari) i Guardar ho passa a l'esborrany,
// que es desa amb el Guardar de l'actuació.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { COMENTARI_MAX, type ActuacioDetallDto, type ComentariDto, type EspectacleDetallDto, type PecaResumDto, type PerfilDetallDto } from '@tfg-vestulari/shared'
import { ApiError } from '@web/adapters/api/ApiClient'
import { actuacioApi } from '@web/adapters/api/ActuacioApi'
import { comentariApi } from '@web/adapters/api/ComentariApi'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { espectacleApi } from '@web/adapters/api/EspectacleApi'
import { perfilApi } from '@web/adapters/api/PerfilApi'
import { vestuariApi } from '@web/adapters/api/VestuariApi'
import { EsborranyActuacioLayout } from '@web/context/EsborranyActuacioContext'
import EditaActuacio from '@web/pages/EditaActuacio'
import EscenaActuacio from '@web/pages/EscenaActuacio'
import { estatNavegacio, muntaPagina, tornaALAplicacio, ubicacio } from './ajudes'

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
    { escenaId: 1, nom: 'Jota', posicions: [{ perfilId: 10, x: 200, y: 500, peces: [], descripcio: '', comentaris: 0 }] },
    { escenaId: 2, nom: 'Final', posicions: [] },
  ],
  persones: [{ perfilId: 10, nom: 'Lioba' }, { perfilId: 11, nom: 'Laia' }],
  ...a,
})
// jsdom no sap moure la pàgina (Editar vestuari la porta a dalt de tot)
beforeEach(() => {
  window.scrollTo = vi.fn()
})

const principal = () => within(screen.getByRole('main'))
const deLaLlista = (nom: string) => principal().getAllByRole('button', { name: nom }).find((b) => b.classList.contains('escenari__persona'))!

describe('EscenaActuacio, des del detall (només per mirar)', () => {
  const patro = '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId'
  const munta = (estat?: unknown, ruta = '/entitat/1/espectacles/3/actuacions/7/escenes/1') => muntaPagina(<EscenaActuacio />, { patro, ruta, estat })

  it("torna a demanar l'actuació en tornar a l'aplicació; si falla, es continua veient", async () => {
    vi.mocked(actuacioApi.detall).mockResolvedValueOnce(actuacio({ nom: 'Festa Major 2025' }))
    munta({ actuacio: actuacio() })
    expect(await screen.findByText('Festa Major 2025')).toBeInTheDocument()
    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new Error('xarxa'))
    tornaALAplicacio()
    await waitFor(() => expect(actuacioApi.detall).toHaveBeenCalledTimes(2))
    await act(async () => {})
    expect(screen.getByRole('heading', { name: 'Jota' })).toBeInTheDocument()
    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    tornaALAplicacio()
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Jota' })).toBeNull()
  })

  it("amb l'actuació que passa el detall: l'escenari sense poder-lo tocar, i la fletxa hi torna", async () => {
    munta({ actuacio: actuacio() })
    expect(await screen.findByRole('heading', { name: 'Jota' })).toBeInTheDocument()
    expect(screen.getByText('Festa Major')).toBeInTheDocument()
    expect(actuacioApi.detall).toHaveBeenCalledWith(1, 3, 7)
    expect(principal().getByRole('group', { name: /Escenari/ })).toHaveTextContent('Lioba')
    // L'única cosa que es pot clicar és la Lioba (per veure el seu vestuari)
    expect(principal().getAllByRole('button').map((b) => b.textContent)).toEqual(['Lioba'])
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
        { escenaId: 1, posicions: [{ perfilId: 10, x: 200, y: 500, peces: [], descripcio: '' }] },
        { escenaId: 2, posicions: [{ perfilId: 11, x: 450, y: 500, peces: [], descripcio: '' }] },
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

// ---------- El vestuari de cada persona (figurí) ----------
const inventari: PecaResumDto[] = [
  { id: 20, nom: 'Faldilla vermella', tipusId: 1, imatgeUrl: 'https://r2/f.webp' },
  { id: 21, nom: 'Mocador', tipusId: 2, imatgeUrl: null },
  { id: 22, nom: 'Faldilla blava', tipusId: 1, imatgeUrl: null },
  { id: 23, nom: 'Gipó', tipusId: 2, imatgeUrl: null },
]
// A la Jota, la Lioba porta la faldilla vermella i la Laia el mocador
const ambVestuari = (a: Partial<ActuacioDetallDto> = {}) =>
  actuacio({
    escenes: [
      {
        escenaId: 1,
        nom: 'Jota',
        posicions: [
          { perfilId: 10, x: 200, y: 500, peces: [20], descripcio: 'Amb el mocador lligat', comentaris: 2 },
          { perfilId: 11, x: 700, y: 500, peces: [21], descripcio: '', comentaris: 0 },
        ],
      },
      { escenaId: 2, nom: 'Final', posicions: [] },
    ],
    ...a,
  })
const aLEscenari = (nom: string) => principal().getAllByRole('button', { name: nom }).find((b) => b.classList.contains('escenari__fitxa'))!

describe('el vestuari, des del detall (només per mirar)', () => {
  const munta = () =>
    muntaPagina(<EscenaActuacio />, {
      patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId',
      ruta: '/entitat/1/espectacles/3/actuacions/7/escenes/1',
      estat: { actuacio: ambVestuari() },
    })

  it('clicant una persona: les peces al costat (amb enllaç a la fitxa) i, a sota, la descripció i els comentaris', async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    munta()
    await screen.findByRole('heading', { name: 'Jota' })
    // Sense ningú triat, no hi ha ni columna del costat ni informació addicional
    expect(screen.queryByRole('button', { name: /panell del costat/ })).toBeNull()
    expect(screen.queryByRole('region', { name: /Informació addicional/ })).toBeNull()

    await userEvent.click(aLEscenari('Lioba'))
    const panell = within(screen.getByRole('region', { name: 'Vestuari de Lioba' }))
    expect(await panell.findByRole('link', { name: 'Faldilla vermella' })).toHaveAttribute('href', '/entitat/1/vestuari/peces/20')
    expect(panell.queryByRole('button', { name: 'Editar vestuari' })).toBeNull()
    expect(vestuariApi.peces).toHaveBeenCalledWith(1)
    // A sota: comença a la descripció (només per llegir), i hi ha els comentaris amb quants n'hi ha
    const info = within(screen.getByRole('region', { name: 'Informació addicional · Lioba' }))
    expect(info.getByRole('button', { name: 'Descripció' })).toHaveAttribute('aria-pressed', 'true')
    expect(info.getByText('Amb el mocador lligat')).toBeInTheDocument()
    expect(info.queryByRole('textbox')).toBeNull()
    expect(info.getByRole('button', { name: 'Comentaris (2)' })).toBeInTheDocument()

    // Una altra persona torna a començar a la descripció; sense descripció, ho diu
    await userEvent.click(info.getByRole('button', { name: 'Comentaris (2)' }))
    await userEvent.click(aLEscenari('Laia'))
    expect(screen.getByRole('region', { name: 'Vestuari de Laia' })).toHaveTextContent('Mocador')
    const laia = within(screen.getByRole('region', { name: 'Informació addicional · Laia' }))
    expect(laia.getByRole('button', { name: 'Descripció' })).toHaveAttribute('aria-pressed', 'true')
    expect(laia.getByText('Encara no hi ha cap descripció.')).toBeInTheDocument()
    expect(laia.getByRole('button', { name: 'Comentaris (0)' })).toBeInTheDocument()

    // La fletxa plega la columna del costat (en queda la fletxa) i la torna a mostrar
    await userEvent.click(screen.getByRole('button', { name: 'Amaga el panell del costat' }))
    expect(screen.queryByRole('region', { name: 'Vestuari de Laia' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Mostra el panell del costat' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('region', { name: 'Informació addicional · Laia' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mostra el panell del costat' }))
    // La creu ho tanca tot
    await userEvent.click(screen.getByRole('button', { name: 'Tanca el vestuari' }))
    expect(screen.queryByRole('region', { name: /Vestuari de/ })).toBeNull()
    expect(screen.queryByRole('region', { name: /Informació addicional/ })).toBeNull()
  })

  it("cada peça recorda l'escena (amb la persona triada) per tornar-hi des de la fitxa", async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    munta()
    await screen.findByRole('heading', { name: 'Jota' })
    await userEvent.click(aLEscenari('Lioba'))
    await userEvent.click(await screen.findByRole('link', { name: 'Faldilla vermella' }))
    expect(ubicacio()).toBe('/entitat/1/vestuari/peces/20')
    const { from } = estatNavegacio()
    expect(from.pathname).toBe('/entitat/1/espectacles/3/actuacions/7/escenes/1')
    expect(from.state.seleccionat).toBe(10)
    expect(from.state.actuacio.id).toBe(7)
  })

  it('en tornar de la fitxa, la persona que estava triada ho continua estant', async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    muntaPagina(<EscenaActuacio />, {
      patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId',
      ruta: '/entitat/1/espectacles/3/actuacions/7/escenes/1',
      estat: { actuacio: ambVestuari(), seleccionat: 10 },
    })
    expect(await screen.findByRole('region', { name: 'Vestuari de Lioba' })).toBeInTheDocument()
    expect(aLEscenari('Lioba')).toHaveAttribute('aria-pressed', 'true')
  })

  it("mentre es carrega l'inventari, o si falla", async () => {
    let falla: (e: unknown) => void = () => {}
    vi.mocked(vestuariApi.peces).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    munta()
    await userEvent.click(await screen.findByRole('button', { name: 'Lioba' }))
    expect(within(screen.getByRole('region', { name: 'Vestuari de Lioba' })).getByText('Carregant…')).toBeInTheDocument()
    falla(new Error('x'))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el vestuari.")
  })

  it('si es marxa abans de carregar l\'inventari, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    vi.mocked(vestuariApi.peces).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = munta()
    await screen.findByRole('heading', { name: 'Jota' })
    primer.unmount()
    resol(inventari)
    let falla: (e: unknown) => void = () => {}
    vi.mocked(vestuariApi.peces).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByRole('heading', { name: 'Jota' })
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe("el vestuari, dins de l'esborrany (Editar vestuari)", () => {
  const editaJota = async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    vi.mocked(actuacioApi.desa).mockResolvedValue(ambVestuari())
    muntaPagina(<EsborranyActuacioLayout />, {
      patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/editar',
      ruta: '/entitat/1/espectacles/3/actuacions/7/editar/escenes/1',
      estat: { actuacio: ambVestuari() },
      fills,
    })
    await screen.findByRole('heading', { name: 'Jota' })
    await userEvent.click(aLEscenari('Lioba'))
  }

  it("seleccionar una persona mostra el seu vestuari en lloc de la llista; Editar vestuari obre les peces lliures", async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    await editaJota()
    const panell = within(screen.getByRole('region', { name: 'Vestuari de Lioba' }))
    expect(await panell.findByText('Faldilla vermella')).toBeInTheDocument()
    // Editant, les peces no són enllaços
    expect(panell.queryByRole('link')).toBeNull()
    expect(screen.queryByText('Persones que hi participen')).toBeNull()

    await userEvent.click(panell.getByRole('button', { name: 'Editar vestuari' }))
    expect(screen.getByText(/Vestuari per Jota/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vestuari disponible' })).toHaveAttribute('aria-pressed', 'true')
    // Ni la que ja porta ni la que porta la Laia en aquesta escena
    expect(screen.getAllByRole('checkbox').map((c) => c.closest('label')!.textContent)).toEqual(['Faldilla blava', 'Gipó'])
    expect(screen.getByRole('button', { name: 'Afegir peces' })).toBeDisabled()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Faldilla blava' }))
    expect(screen.getByRole('button', { name: 'Afegir 1 peça' })).toBeEnabled()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Gipó' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Faldilla blava' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Faldilla blava' }))
    await userEvent.click(screen.getByRole('button', { name: 'Afegir 2 peces' }))

    // Torna a l'escenari amb la Lioba seleccionada
    const despres = within(screen.getByRole('region', { name: 'Vestuari de Lioba' }))
    expect(despres.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Faldilla vermella', 'Gipó', 'Faldilla blava'])
    expect(aLEscenari('Lioba')).toHaveAttribute('aria-pressed', 'true')
    // La creu el tanca i torna la llista de persones
    await userEvent.click(screen.getByRole('button', { name: 'Tanca el vestuari' }))
    expect(screen.getByText('Persones que hi participen')).toBeInTheDocument()

    // Guardar ho passa a l'esborrany, i el Guardar de l'actuació ho desa
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(actuacioApi.desa).toHaveBeenCalledWith(1, 3, 7, expect.objectContaining({
      escenes: [
        {
          escenaId: 1,
          posicions: [
            { perfilId: 10, x: 200, y: 500, peces: [20, 23, 22], descripcio: 'Amb el mocador lligat' },
            { perfilId: 11, x: 700, y: 500, peces: [21], descripcio: '' },
          ],
        },
        { escenaId: 2, posicions: [] },
      ],
    }))
  })

  it('el vestuari disponible es cerca i es filtra per tipus', async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    vi.mocked(vestuariApi.tipus).mockResolvedValue([
      { id: 1, nom: 'Faldilla', atributs: [] },
      { id: 2, nom: 'Gipó', atributs: [] },
    ])
    await editaJota()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar vestuari' }))
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Gipó' }))
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Tots els tipus' }))
    await userEvent.type(screen.getByRole('searchbox'), 'blava')
    expect(screen.getAllByRole('checkbox').map((c) => c.closest('label')!.textContent)).toEqual(['Faldilla blava'])
    await userEvent.type(screen.getByRole('searchbox'), 'xxx')
    expect(screen.getByText('Cap peça coincideix amb la cerca.')).toBeInTheDocument()
  })

  it('si no queda cap peça lliure, ho diu; i la fletxa torna a l\'escenari sense afegir res', async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari.slice(0, 2))
    await editaJota()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar vestuari' }))
    expect(screen.getByText('No queda cap peça lliure: totes les porta algú en aquesta escena.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: "Torna a l'escenari" }))
    expect(screen.getByRole('region', { name: 'Vestuari de Lioba' })).toBeInTheDocument()
    // Sense canvis, la fletxa de l'escenari no pregunta res
    expect(screen.getByRole('link', { name: 'Torna enrere sense guardar' })).toBeInTheDocument()
  })

  it('vestuari utilitzat: treure peces; sortir sense guardar ho pregunta', async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    await editaJota()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar vestuari' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vestuari utilitzat' }))
    expect(screen.getByText('Faldilla vermella', { selector: '.vestuari__nom' })).toBeInTheDocument()
    // La descripció ja no s'escriu aquí
    expect(screen.queryByRole('textbox')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Treure Faldilla vermella' }))
    expect(screen.getByText('Lioba encara no porta cap peça en aquesta escena.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: "Torna a l'escenari" }))
    const panell = within(screen.getByRole('region', { name: 'Vestuari de Lioba' }))
    expect(panell.getByText('Encara no porta cap peça en aquesta escena.')).toBeInTheDocument()
    // Hi ha canvis: sortir pregunta
    await userEvent.click(screen.getByRole('button', { name: 'Torna enrere sense guardar' }))
    expect(screen.getByRole('dialog', { name: 'Vols sortir sense guardar?' })).toBeInTheDocument()
  })

  it("la descripció s'escriu a sota de l'escenari i es desa amb l'actuació; la columna del costat es plega", async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    await editaJota()
    const info = within(screen.getByRole('region', { name: 'Informació addicional · Lioba' }))
    const descripcio = info.getByRole('textbox', { name: 'Descripció del figurí' })
    expect(descripcio).toHaveValue('Amb el mocador lligat')
    await userEvent.clear(descripcio)
    await userEvent.type(descripcio, 'Amb barretina')

    // Plegar la columna amaga el vestuari (i la llista de persones), però no la informació de sota
    await userEvent.click(screen.getByRole('button', { name: 'Amaga el panell del costat' }))
    expect(screen.queryByRole('region', { name: 'Vestuari de Lioba' })).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Descripció del figurí' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mostra el panell del costat' }))

    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(actuacioApi.desa).toHaveBeenCalledWith(1, 3, 7, expect.objectContaining({
      escenes: [
        {
          escenaId: 1,
          posicions: [
            { perfilId: 10, x: 200, y: 500, peces: [20], descripcio: 'Amb barretina' },
            { perfilId: 11, x: 700, y: 500, peces: [21], descripcio: '' },
          ],
        },
        { escenaId: 2, posicions: [] },
      ],
    }))
  })

  it("editant, es pot comentar qui ja era a l'escenari guardat; qui s'hi acaba de posar, encara no", async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    vi.mocked(comentariApi.llista).mockResolvedValue([
      { id: 1, perfilId: 20, autor: 'Anna', cos: 'Ben lligat', data: '2026-12-20T10:00:00.000Z', respostaA: null, pucEliminar: false },
    ])
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    muntaPagina(<EsborranyActuacioLayout />, {
      patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/editar',
      ruta: '/entitat/1/espectacles/3/actuacions/7/editar/escenes/2',
      estat: { actuacio: ambVestuari({ escenes: [ambVestuari().escenes[0], { escenaId: 2, nom: 'Final', posicions: [{ perfilId: 10, x: 200, y: 500, peces: [], descripcio: '', comentaris: 1 }] }] }) },
      fills,
    })
    await screen.findByRole('heading', { name: 'Final' })
    await userEvent.click(aLEscenari('Lioba'))
    const info = within(screen.getByRole('region', { name: 'Informació addicional · Lioba' }))
    await userEvent.click(info.getByRole('button', { name: 'Comentaris (1)' }))
    expect(await info.findByText('Ben lligat')).toBeInTheDocument()
    expect(comentariApi.llista).toHaveBeenCalledWith({ entitatId: 1, espectacleId: 3, actuacioId: 7, escenaId: 2, perfilId: 10 })

    // La Laia s'hi acaba de posar: encara no té figurí guardat
    await userEvent.click(screen.getByRole('button', { name: 'Tanca el vestuari' }))
    await userEvent.click(deLaLlista('Laia'))
    await userEvent.click(aLEscenari('Laia'))
    const laia = within(screen.getByRole('region', { name: 'Informació addicional · Laia' }))
    await userEvent.click(laia.getByRole('button', { name: 'Comentaris' }))
    expect(laia.getByText("Podràs comentar quan hagis guardat l'actuació.")).toBeInTheDocument()
  })

  it("la informació de la persona: edat, gènere i la plantilla de l'entitat (o un guió si no en té)", async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    vi.mocked(entitatApi.plantilla).mockResolvedValue([
      { id: 1, nom: 'Talla', tipus: 'string' },
      { id: 2, nom: 'Alçada', tipus: 'number' },
    ] as never)
    const perfil: PerfilDetallDto = {
      id: 10,
      nom: 'Lioba',
      esAdministrador: false,
      esInterpret: true,
      edat: 23,
      genere: 'femeni',
      esCreador: false,
      esMeu: false,
      valors: [{ atributId: 1, valor: 'M' }],
      compartitAmb: null,
      invitacio: null,
    }
    vi.mocked(perfilApi.detall).mockResolvedValueOnce(perfil)
    await editaJota()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar vestuari' }))
    await userEvent.click(screen.getByRole('button', { name: 'Informació Lioba' }))
    const camp = (etiqueta: string) => screen.getByText(etiqueta).nextElementSibling!.textContent
    expect(await screen.findByText('Edat')).toBeInTheDocument()
    expect(perfilApi.detall).toHaveBeenCalledWith(1, 10)
    expect(camp('Edat')).toBe('23')
    expect(camp('Gènere')).toBe('Femení')
    expect(camp('Talla')).toBe('M')
    expect(camp('Alçada')).toBe('—')

    // Un perfil sense edat ni gènere, i un error
    vi.mocked(perfilApi.detall).mockResolvedValueOnce({ ...perfil, edat: null, genere: null, valors: [] })
    await userEvent.click(screen.getByRole('button', { name: 'Vestuari disponible' }))
    await userEvent.click(screen.getByRole('button', { name: 'Informació Lioba' }))
    expect(await screen.findByText('Edat')).toBeInTheDocument()
    expect(camp('Edat')).toBe('—')
    expect(camp('Gènere')).toBe('—')

    vi.mocked(perfilApi.detall).mockRejectedValueOnce(new Error('x'))
    await userEvent.click(screen.getByRole('button', { name: 'Vestuari disponible' }))
    await userEvent.click(screen.getByRole('button', { name: 'Informació Lioba' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el perfil.")
  })

  it("si l'inventari no es pot carregar, ho diu també a l'editar; i canviar de pestanya abans de carregar no fa res", async () => {
    vi.mocked(vestuariApi.peces).mockRejectedValue(new Error('x'))
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(perfilApi.detall)
      .mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
      .mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    await editaJota()
    await userEvent.click(screen.getByRole('button', { name: 'Editar vestuari' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el vestuari.")
    expect(screen.queryByRole('checkbox')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Informació Lioba' }))
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Vestuari utilitzat' }))
    resol({})
    await userEvent.click(screen.getByRole('button', { name: 'Informació Lioba' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vestuari disponible' }))
    falla(new Error('tard'))
    await Promise.resolve()
  })

  it("mentre es carrega l'inventari, ho diu", async () => {
    vi.mocked(vestuariApi.peces).mockReturnValue(new Promise(() => {}) as never)
    await editaJota()
    await userEvent.click(screen.getByRole('button', { name: 'Editar vestuari' }))
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
  })
})

// ---------- Els comentaris del figurí (des del detall) ----------
describe('els comentaris del figurí', () => {
  const comentari = (c: Partial<ComentariDto>): ComentariDto => ({
    id: 1,
    perfilId: 20,
    autor: 'Anna',
    cos: 'La faixa va per sobre del gipó',
    data: new Date(2026, 11, 20, 18, 5).toISOString(),
    respostaA: null,
    pucEliminar: false,
    ...c,
  })
  const inicials = [
    comentari({}),
    comentari({ id: 2, perfilId: 10, autor: 'Lioba', cos: 'Gràcies!', respostaA: 1, pucEliminar: true }),
    comentari({ id: 3, perfilId: 10, autor: 'Lioba', cos: 'I el mocador?', pucEliminar: true }),
  ]
  const figuri = { entitatId: 1, espectacleId: 3, actuacioId: 7, escenaId: 1, perfilId: 10 }
  const obre = async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    muntaPagina(<EscenaActuacio />, {
      patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId',
      ruta: '/entitat/1/espectacles/3/actuacions/7/escenes/1',
      estat: { actuacio: ambVestuari() },
    })
    await screen.findByRole('heading', { name: 'Jota' })
    await userEvent.click(aLEscenari('Lioba'))
    await userEvent.click(screen.getByRole('button', { name: 'Comentaris (2)' }))
  }
  const deComentari = (autor: string, n = 0) => within(screen.getAllByRole('article', { name: `Comentari de ${autor}` })[n])

  it("es llegeixen amb les respostes; el número s'actualitza i torna al detall", async () => {
    vi.mocked(comentariApi.llista).mockResolvedValue(inicials)
    await obre()
    expect(comentariApi.llista).toHaveBeenCalledWith(figuri)
    expect(await screen.findByText('La faixa va per sobre del gipó')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Comentaris (3)' })).toHaveAttribute('aria-pressed', 'true')
    expect(deComentari('Anna').getByText('20/12/2026 18:05')).toBeInTheDocument()
    // La resposta va dins del comentari que respon, amb "@nom" de qui respon; tots es poden respondre
    const anna = screen.getByRole('article', { name: 'Comentari de Anna' }).closest('li')!
    expect(within(anna).getByText('Gràcies!')).toBeInTheDocument()
    expect(deComentari('Lioba').getByText('@Anna')).toBeInTheDocument()
    expect(deComentari('Anna').getByRole('button', { name: 'Respondre' })).toBeInTheDocument()
    expect(deComentari('Anna').queryByRole('button', { name: 'Eliminar' })).toBeNull()
    expect(deComentari('Lioba').getByRole('button', { name: 'Respondre' })).toBeInTheDocument()
    expect(deComentari('Lioba').getByRole('button', { name: 'Eliminar' })).toBeInTheDocument()
    expect(deComentari('Lioba', 1).queryByText(/^@/)).toBeNull()

    await userEvent.click(screen.getByRole('link', { name: 'Torna enrere' }))
    expect(estatNavegacio().actuacio.escenes[0].posicions.map((p: { comentaris: number }) => p.comentaris)).toEqual([3, 0])
  })

  it("es tornen a demanar cada 30 segons (si l'aplicació es veu) i en tornar-hi; si llavors falla, es continuen veient", async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    vi.mocked(comentariApi.llista).mockResolvedValueOnce([inicials[0]])
    await obre()
    expect(await screen.findByText('La faixa va per sobre del gipó')).toBeInTheDocument()

    // Als 30 segons, surt el que ha escrit algú altre mentrestant
    vi.mocked(comentariApi.llista).mockResolvedValueOnce(inicials)
    act(() => vi.advanceTimersByTime(30_000))
    expect(await screen.findByText('I el mocador?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Comentaris (3)' })).toBeInTheDocument()

    // Amb l'aplicació amagada no es demana res
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    act(() => vi.advanceTimersByTime(30_000))
    expect(comentariApi.llista).toHaveBeenCalledTimes(2)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })

    // En tornar-hi es demanen; si falla, es continua veient la llista
    vi.mocked(comentariApi.llista).mockRejectedValueOnce(new Error('xarxa'))
    tornaALAplicacio()
    await waitFor(() => expect(comentariApi.llista).toHaveBeenCalledTimes(3))
    await act(async () => {})
    expect(screen.getByText('I el mocador?')).toBeInTheDocument()
    expect(screen.queryByText("No s'han pogut carregar els comentaris.")).toBeNull()
    vi.useRealTimers()
  })

  it('sense comentaris, ho diu; escriure-ne un el publica i buida el camp', async () => {
    vi.mocked(comentariApi.crea).mockResolvedValue([comentari({ perfilId: 10, autor: 'Lioba', cos: 'Em va petita', pucEliminar: true })])
    await obre()
    expect(await screen.findByText('Encara no hi ha cap comentari.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Comentaris (0)' })).toBeInTheDocument()
    const camp = screen.getByRole('textbox', { name: 'Escriu un comentari' })
    expect(camp).toHaveAttribute('maxLength', String(COMENTARI_MAX))
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
    await userEvent.type(camp, '   ')
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
    await userEvent.type(camp, ' Em va petita ')
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(comentariApi.crea).toHaveBeenCalledWith(figuri, { cos: 'Em va petita', respostaA: null })
    expect(screen.getByText('Em va petita')).toBeInTheDocument()
    expect(camp).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Comentaris (1)' })).toBeInTheDocument()
  })

  it("respondre un comentari (i deixar-ho córrer); si no es pot publicar, diu per què", async () => {
    vi.mocked(comentariApi.llista).mockResolvedValue(inicials)
    await obre()
    await screen.findByText('La faixa va per sobre del gipó')
    await userEvent.click(deComentari('Anna').getByRole('button', { name: 'Respondre' }))
    expect(screen.getByText('Responent a Anna')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'La teva resposta' })).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel·lar' }))
    expect(screen.queryByText(/Responent a/)).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Escriu un comentari' })).toBeInTheDocument()

    await userEvent.click(deComentari('Anna').getByRole('button', { name: 'Respondre' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'La teva resposta' }), 'Entesos')
    vi.mocked(comentariApi.crea).mockRejectedValueOnce(new ApiError(400, "Només es pot respondre un comentari d'aquest figurí que no sigui una resposta."))
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(screen.getByRole('alert')).toHaveTextContent("Només es pot respondre un comentari d'aquest figurí")
    // En tornar a escriure, l'error se'n va; un error de xarxa té el seu missatge
    await userEvent.type(screen.getByRole('textbox', { name: 'La teva resposta' }), '!')
    expect(screen.queryByRole('alert')).toBeNull()
    vi.mocked(comentariApi.crea).mockRejectedValueOnce(new Error('xarxa'))
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(screen.getByRole('alert')).toHaveTextContent("No s'ha pogut publicar el comentari.")

    vi.mocked(comentariApi.crea).mockResolvedValueOnce([...inicials, comentari({ id: 4, autor: 'Lioba', cos: 'Entesos!', respostaA: 1 })])
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(comentariApi.crea).toHaveBeenLastCalledWith(figuri, { cos: 'Entesos!', respostaA: 1 })
    expect(screen.getByText('Entesos!')).toBeInTheDocument()
    expect(screen.queryByText(/Responent a/)).toBeNull()
  })

  it("respondre una resposta: va a la mateixa llista, amb @nom de qui es respon", async () => {
    vi.mocked(comentariApi.llista).mockResolvedValue(inicials)
    await obre()
    await screen.findByText('Gràcies!')
    await userEvent.click(deComentari('Lioba').getByRole('button', { name: 'Respondre' }))
    expect(screen.getByText('Responent a Lioba')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'La teva resposta' }), 'De res')
    vi.mocked(comentariApi.crea).mockResolvedValueOnce([
      ...inicials,
      comentari({ id: 4, cos: 'De res', respostaA: 2, pucEliminar: true }),
    ])
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(comentariApi.crea).toHaveBeenCalledWith(figuri, { cos: 'De res', respostaA: 2 })
    // Penja del comentari de l'Anna (el principal), al costat de la resposta de la Lioba
    const respostes = within(screen.getAllByRole('article', { name: 'Comentari de Anna' })[0].closest('li')!.querySelector('ul')!)
    expect(respostes.getAllByRole('article').map((a) => a.textContent)).toEqual([
      expect.stringContaining('@Anna Gràcies!'),
      expect.stringContaining('@Lioba De res'),
    ])
    // Eliminar la resposta de la Lioba avisa que també s'eliminarà la que se li ha fet
    await userEvent.click(respostes.getAllByRole('button', { name: 'Eliminar' })[0])
    expect(screen.getByRole('dialog', { name: 'Vols eliminar el comentari?' })).toHaveTextContent("També se n'eliminaran les respostes que se li han fet.")
  })

  it('un text massa llarg no es publica', async () => {
    await obre()
    const camp = await screen.findByRole('textbox', { name: 'Escriu un comentari' })
    fireEvent.change(camp, { target: { value: 'x'.repeat(COMENTARI_MAX + 1) } })
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    expect(screen.getByRole('alert')).toHaveTextContent(`El comentari no pot tenir més de ${COMENTARI_MAX} caràcters.`)
    expect(comentariApi.crea).not.toHaveBeenCalled()
  })

  it('eliminar demana confirmació (i avisa de les respostes); si es responia, ja no', async () => {
    vi.mocked(comentariApi.llista).mockResolvedValue(inicials.map((c) => ({ ...c, pucEliminar: true })))
    await obre()
    await screen.findByText('La faixa va per sobre del gipó')
    // Es respon el de l'Anna, i s'elimina (amb la resposta de la Lioba)
    await userEvent.click(deComentari('Anna').getByRole('button', { name: 'Respondre' }))
    await userEvent.click(deComentari('Anna').getByRole('button', { name: 'Eliminar' }))
    const finestra = screen.getByRole('dialog', { name: 'Vols eliminar el comentari?' })
    expect(finestra).toHaveTextContent("També se n'eliminaran les respostes que se li han fet.")
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(comentariApi.elimina).not.toHaveBeenCalled()

    await userEvent.click(deComentari('Anna').getByRole('button', { name: 'Eliminar' }))
    vi.mocked(comentariApi.elimina).mockRejectedValueOnce(new ApiError(403, 'Només pots eliminar els teus comentaris.'))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(within(finestra).getByText('Només pots eliminar els teus comentaris.')).toBeInTheDocument()
    vi.mocked(comentariApi.elimina).mockRejectedValueOnce(new Error('xarxa'))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(within(finestra).getByText("No s'ha pogut eliminar el comentari.")).toBeInTheDocument()

    vi.mocked(comentariApi.elimina).mockResolvedValueOnce([inicials[2]])
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(comentariApi.elimina).toHaveBeenLastCalledWith(figuri, 1)
    expect(finestra).not.toHaveAttribute('open')
    expect(screen.queryByText('La faixa va per sobre del gipó')).toBeNull()
    expect(screen.queryByText(/Responent a/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Comentaris (1)' })).toBeInTheDocument()

    // Un comentari sense respostes avisa sense parlar-ne; eliminar-ne un altre no treu la resposta pendent
    vi.mocked(comentariApi.elimina).mockResolvedValueOnce([])
    await userEvent.click(deComentari('Lioba').getByRole('button', { name: 'Respondre' }))
    await userEvent.click(deComentari('Lioba').getByRole('button', { name: 'Eliminar' }))
    expect(finestra).toHaveTextContent('Aquesta acció no es pot desfer.')
    expect(finestra).not.toHaveTextContent('respostes')
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(screen.getByText('Encara no hi ha cap comentari.')).toBeInTheDocument()
  })

  it('eliminar una resposta', async () => {
    vi.mocked(comentariApi.llista).mockResolvedValue(inicials)
    vi.mocked(comentariApi.elimina).mockResolvedValueOnce([inicials[0], inicials[2]])
    await obre()
    await screen.findByText('Gràcies!')
    await userEvent.click(deComentari('Lioba').getByRole('button', { name: 'Eliminar' }))
    const finestra = screen.getByRole('dialog', { name: 'Vols eliminar el comentari?' })
    expect(finestra).not.toHaveTextContent('respostes')
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(comentariApi.elimina).toHaveBeenCalledWith(figuri, 2)
    expect(screen.queryByText('Gràcies!')).toBeNull()
  })

  it('mentre es carreguen, si fallen, i si es tanca abans que arribin', async () => {
    let resol: (v: unknown) => void = () => {}
    vi.mocked(comentariApi.llista).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    await obre()
    expect(within(screen.getByRole('region', { name: 'Informació addicional · Lioba' })).getByText('Carregant…')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Descripció' }))
    resol(inicials)
    expect(screen.getByRole('button', { name: 'Comentaris (2)' })).toBeInTheDocument()

    let falla: (e: unknown) => void = () => {}
    vi.mocked(comentariApi.llista).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    await userEvent.click(screen.getByRole('button', { name: 'Comentaris (2)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Descripció' }))
    falla(new Error('tard'))

    vi.mocked(comentariApi.llista).mockRejectedValueOnce(new Error('x'))
    await userEvent.click(screen.getByRole('button', { name: 'Comentaris (2)' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut carregar els comentaris.")
  })
})
