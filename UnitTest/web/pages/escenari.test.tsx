// Tests de la pantalla de l'escenari d'una escena (apps/web/src/pages/EscenaActuacio.tsx): des del detall
// de l'actuació només es mira (i es veu el vestuari de cadascú); dins de l'esborrany (crear o editar
// l'actuació) s'hi posen persones, se'ls edita el vestuari (EditaVestuari) i Guardar ho passa a l'esborrany,
// que es desa amb el Guardar de l'actuació.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import type { ActuacioDetallDto, EspectacleDetallDto, PecaResumDto, PerfilDetallDto } from '@tfg-vestulari/shared'
import { ApiError } from '@web/adapters/api/ApiClient'
import { actuacioApi } from '@web/adapters/api/ActuacioApi'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { espectacleApi } from '@web/adapters/api/EspectacleApi'
import { perfilApi } from '@web/adapters/api/PerfilApi'
import { vestuariApi } from '@web/adapters/api/VestuariApi'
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
    { escenaId: 1, nom: 'Jota', posicions: [{ perfilId: 10, x: 200, y: 500, peces: [], descripcio: '' }] },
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

  it("amb l'actuació que passa el detall: l'escenari sense poder-lo tocar, i la fletxa hi torna", async () => {
    munta({ actuacio: actuacio() })
    expect(await screen.findByRole('heading', { name: 'Jota' })).toBeInTheDocument()
    expect(screen.getByText('Festa Major')).toBeInTheDocument()
    expect(actuacioApi.detall).not.toHaveBeenCalled()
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
const ambVestuari = () =>
  actuacio({
    escenes: [
      {
        escenaId: 1,
        nom: 'Jota',
        posicions: [
          { perfilId: 10, x: 200, y: 500, peces: [20], descripcio: 'Amb el mocador lligat' },
          { perfilId: 11, x: 700, y: 500, peces: [21], descripcio: '' },
        ],
      },
      { escenaId: 2, nom: 'Final', posicions: [] },
    ],
  })
const aLEscenari = (nom: string) => principal().getAllByRole('button', { name: nom }).find((b) => b.classList.contains('escenari__fitxa'))!

describe('el vestuari, des del detall (només per mirar)', () => {
  const munta = () =>
    muntaPagina(<EscenaActuacio />, {
      patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId',
      ruta: '/entitat/1/espectacles/3/actuacions/7/escenes/1',
      estat: { actuacio: ambVestuari() },
    })

  it('clicant una persona es veu el seu vestuari (cada peça porta a la seva fitxa), sense poder-lo editar', async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    munta()
    await userEvent.click(await screen.findByRole('button', { name: 'Lioba' }))
    const panell = within(screen.getByRole('region', { name: 'Vestuari de Lioba' }))
    expect(await panell.findByRole('link', { name: 'Faldilla vermella' })).toHaveAttribute('href', '/entitat/1/vestuari/peces/20')
    expect(panell.getByText('Amb el mocador lligat')).toBeInTheDocument()
    expect(panell.queryByRole('button', { name: 'Editar vestuari' })).toBeNull()
    expect(vestuariApi.peces).toHaveBeenCalledWith(1)
    // Una altra persona, i la creu el tanca
    await userEvent.click(aLEscenari('Laia'))
    expect(screen.getByRole('region', { name: 'Vestuari de Laia' })).toHaveTextContent('Mocador')
    await userEvent.click(screen.getByRole('button', { name: 'Tanca el vestuari' }))
    expect(screen.queryByRole('region', { name: /Vestuari de/ })).toBeNull()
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

  it('vestuari utilitzat: treure peces i escriure la descripció; sortir sense guardar ho pregunta', async () => {
    vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
    await editaJota()
    await userEvent.click(await screen.findByRole('button', { name: 'Editar vestuari' }))
    await userEvent.click(screen.getByRole('button', { name: 'Vestuari utilitzat' }))
    expect(screen.getByText('Faldilla vermella', { selector: '.vestuari__nom' })).toBeInTheDocument()
    const descripcio = screen.getByRole('textbox', { name: 'Descripció del figurí' })
    expect(descripcio).toHaveValue('Amb el mocador lligat')
    await userEvent.clear(descripcio)
    await userEvent.type(descripcio, 'Amb barretina')
    await userEvent.click(screen.getByRole('button', { name: 'Treure Faldilla vermella' }))
    expect(screen.getByText('Lioba encara no porta cap peça en aquesta escena.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: "Torna a l'escenari" }))
    const panell = within(screen.getByRole('region', { name: 'Vestuari de Lioba' }))
    expect(panell.getByText('Encara no porta cap peça en aquesta escena.')).toBeInTheDocument()
    expect(panell.getByText('Amb barretina')).toBeInTheDocument()
    // Hi ha canvis: sortir pregunta
    await userEvent.click(screen.getByRole('button', { name: 'Torna enrere sense guardar' }))
    expect(screen.getByRole('dialog', { name: 'Vols sortir sense guardar?' })).toBeInTheDocument()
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
