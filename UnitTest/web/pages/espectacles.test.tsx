// Tests de les pantalles dels espectacles (apps/web/src/pages): la llista (Espectacles), el detall
// (EspectacleDetall, amb el menú, el toggle i la nova actuació) i el formulari (EditaEspectacle).

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EspectacleDetallDto } from '@tfg-vestulari/shared'
import { ApiError } from '@web/adapters/api/ApiClient'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { espectacleApi } from '@web/adapters/api/EspectacleApi'
import Espectacles from '@web/pages/Espectacles'
import EspectacleDetall from '@web/pages/EspectacleDetall'
import EditaEspectacle from '@web/pages/EditaEspectacle'
import { entitatDe, estatNavegacio, muntaPagina, provaRecarrega, ubicacio } from './ajudes'

const espectacle = (e: Partial<EspectacleDetallDto> = {}): EspectacleDetallDto => ({
  id: 3,
  nom: 'Rondalla',
  descripcio: 'Una dansa',
  anyEstrena: 2020,
  mesEstrena: 5,
  diaEstrena: 1,
  actuacions: [{ id: 7, nom: 'Festa Major', data: '2024-08-15' }],
  escenes: [{ id: 1, nom: 'Inici' }, { id: 2, nom: 'Final' }],
  ...e,
})
const noAdmin = () => vi.mocked(entitatApi.detall).mockResolvedValue(entitatDe({ esAdministrador: false }))

describe('Espectacles', () => {
  const munta = () => muntaPagina(<Espectacles />, { patro: '/entitat/:id/espectacles', ruta: '/entitat/1/espectacles' })

  it('mostra la llista, cerca, i els administradors en poden crear', async () => {
    vi.mocked(espectacleApi.llista).mockResolvedValue([
      { id: 3, nom: 'Rondalla', anyEstrena: 2020 },
      { id: 4, nom: 'Ball pla', anyEstrena: 2010 },
    ])
    munta()
    expect(await screen.findByRole('link', { name: /Rondalla/ })).toHaveAttribute('href', '/entitat/1/espectacles/3')
    expect(screen.getByText("Estrenat l'any 2010")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Crear nou espectacle/ })).toHaveAttribute('href', '/entitat/1/espectacles/nou')
    await userEvent.type(screen.getByRole('searchbox'), 'ball')
    expect(screen.queryByRole('link', { name: /Rondalla/ })).toBeNull()
    await userEvent.type(screen.getByRole('searchbox'), 'xyz')
    expect(screen.getByText('Cap espectacle coincideix amb la cerca.')).toBeInTheDocument()
    // També per l'any d'estrena
    await userEvent.clear(screen.getByRole('searchbox'))
    await userEvent.type(screen.getByRole('searchbox'), '2020')
    expect(screen.getByRole('link', { name: /Rondalla/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Ball pla/ })).toBeNull()
  })

  it('buida i sense ser administrador; o si falla', async () => {
    noAdmin()
    vi.mocked(espectacleApi.llista).mockResolvedValueOnce([])
    const { unmount } = munta()
    expect(await screen.findByText('Encara no hi ha cap espectacle.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Crear nou/ })).toBeNull()
    unmount()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(espectacleApi.llista).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut carregar els espectacles.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(espectacleApi.llista).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = munta()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol([])
    vi.mocked(espectacleApi.llista).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe('EspectacleDetall', () => {
  const munta = (ruta = '/entitat/1/espectacles/3', estat?: unknown) =>
    muntaPagina(<EspectacleDetall />, { patro: '/entitat/:id/espectacles/:espectacleId', ruta, estat })

  it('mostra les dades, les actuacions i, amb el toggle, les escenes', async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle())
    munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Rondalla' })).toBeInTheDocument()
    expect(screen.getByText('Estrenat l\'1 de maig de 2020')).toBeInTheDocument()
    expect(screen.getByText('Una dansa')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Festa Major/ })).toHaveAttribute('href', '/entitat/1/espectacles/3/actuacions/7')
    expect(within(screen.getByRole('main')).getByText('15/08/2024')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Escenes' }))
    expect(screen.getByRole('button', { name: 'Escenes' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Inici', 'Final'])
    await userEvent.click(screen.getByRole('button', { name: 'Actuacions' }))
    expect(screen.getByRole('link', { name: /Festa Major/ })).toBeInTheDocument()
  })

  it("sempre torna a demanar l'espectacle, també en tornar a l'aplicació", async () => {
    await provaRecarrega({
      detall: vi.mocked(espectacleApi.detall),
      munta: () => munta('/entitat/1/espectacles/3', { espectacle: espectacle() }),
      passat: 'Rondalla',
      fresc: { dada: espectacle({ nom: 'Rondalla nova' }), titol: 'Rondalla nova' },
      noHiEs: 'Aquest espectacle no existeix.',
    })
  })

  it('sense descripció, ni actuacions ni escenes', async () => {
    munta('/entitat/1/espectacles/3', { espectacle: espectacle({ descripcio: null, actuacions: [], escenes: [] }) })
    expect(await screen.findByText('Aquest espectacle encara no té descripció.')).toBeInTheDocument()
    expect(espectacleApi.detall).toHaveBeenCalledWith(1, 3)
    expect(within(screen.getByRole('main')).getByText('Aquest espectacle encara no té cap actuació.')).toBeInTheDocument()
    // Sense actuacions no hi ha cercador
    expect(screen.queryByRole('searchbox')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Escenes' }))
    expect(screen.getByText(/encara no té cap escena\. Les pots afegir editant-lo\./)).toBeInTheDocument()
  })

  it('cerca les actuacions pel nom o per la data, sense accents ni majúscules', async () => {
    munta('/entitat/1/espectacles/3', {
      espectacle: espectacle({
        actuacions: [
          { id: 7, nom: 'Festa Major', data: '2024-08-15' },
          { id: 8, nom: 'Aplec de Núria', data: '2025-05-01' },
          { id: 9, nom: 'Festa del Roser', data: '2025-10-07' },
        ],
      }),
    })
    const cerca = await screen.findByRole('searchbox', { name: 'Cerca actuacions per nom o data' })
    const noms = () =>
      within(screen.getByRole('main'))
        .queryAllByRole('link')
        .filter((l) => l.getAttribute('href')?.includes('/actuacions/'))
        .map((l) => l.textContent)
    expect(noms()).toHaveLength(3)
    await userEvent.type(cerca, 'FESTA')
    expect(noms()).toEqual(['Festa Major15/08/2024', 'Festa del Roser07/10/2025'])
    await userEvent.clear(cerca)
    await userEvent.type(cerca, 'nuria')
    expect(noms()).toEqual(['Aplec de Núria01/05/2025'])
    // Per la data, tal com es veu
    await userEvent.clear(cerca)
    await userEvent.type(cerca, '2025')
    expect(noms()).toHaveLength(2)
    await userEvent.clear(cerca)
    await userEvent.type(cerca, '15/08')
    expect(noms()).toEqual(['Festa Major15/08/2024'])
    await userEvent.type(cerca, 'xyz')
    expect(screen.getByText('Cap actuació coincideix amb la cerca.')).toBeInTheDocument()
    // Les escenes no tenen cercador
    await userEvent.click(screen.getByRole('button', { name: 'Escenes' }))
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('els que no són administradors no tenen menú ni nova actuació', async () => {
    noAdmin()
    munta('/entitat/1/espectacles/3', { espectacle: espectacle({ escenes: [] }) })
    await screen.findByRole('heading', { name: 'Rondalla' })
    expect(screen.queryByRole('button', { name: 'Més accions' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Nova actuació/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Escenes' }))
    expect(screen.getByText('Aquest espectacle encara no té cap escena.')).toBeInTheDocument()
  })

  it('el menú ⋯: s\'obre, es tanca clicant fora o amb Escape, i porta a editar', async () => {
    munta('/entitat/1/espectacles/3', { espectacle: espectacle() })
    const punts = await screen.findByRole('button', { name: 'Més accions' })
    await userEvent.click(punts)
    expect(punts).toHaveAttribute('aria-expanded', 'true')
    // Un clic dins del menú no el tanca
    fireEvent.mouseDown(screen.getByRole('menu'))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
    await userEvent.click(punts)
    fireEvent.keyDown(document, { key: 'a' })
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    await userEvent.click(punts)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar espectacle' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/editar')
    expect(estatNavegacio().espectacle.nom).toBe('Rondalla')
  })

  it('eliminar, amb confirmació i errors', async () => {
    vi.mocked(espectacleApi.elimina)
      .mockRejectedValueOnce(new ApiError(409, 'No es pot'))
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce(undefined)
    munta('/entitat/1/espectacles/3', { espectacle: espectacle() })
    await userEvent.click(await screen.findByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar espectacle' }))
    const finestra = screen.getByRole('dialog', { name: 'Vols eliminar «Rondalla»?' })
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(finestra).not.toHaveAttribute('open')
    await userEvent.click(screen.getByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar espectacle' }))
    await userEvent.click(within(finestra).getByRole('button', { name: "Eliminar l'espectacle" }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent('No es pot')
    await userEvent.click(within(finestra).getByRole('button', { name: "Eliminar l'espectacle" }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent("No s'ha pogut eliminar l'espectacle.")
    await userEvent.click(within(finestra).getByRole('button', { name: "Eliminar l'espectacle" }))
    await vi.waitFor(() => expect(ubicacio()).toBe('/entitat/1/espectacles'))
    expect(espectacleApi.elimina).toHaveBeenCalledWith(1, 3)
  })

  it('nova actuació: de zero, o a partir d\'una existent', async () => {
    const primer = munta('/entitat/1/espectacles/3', { espectacle: espectacle() })
    const nova = await screen.findByRole('button', { name: /Nova actuació/ })
    await userEvent.click(nova)
    expect(nova).toHaveAttribute('aria-expanded', 'true')
    fireEvent.mouseDown(screen.getByRole('menu'))
    fireEvent.keyDown(document, { key: 'a' })
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
    await userEvent.click(nova)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()

    await userEvent.click(nova)
    await userEvent.click(screen.getByRole('menuitem', { name: "Crear a partir d'una actuació existent" }))
    const tria = screen.getByRole('dialog', { name: 'A partir de quina actuació?' })
    await userEvent.click(within(tria).getByRole('button', { name: 'Cancel·lar' }))
    expect(tria).not.toHaveAttribute('open')
    await userEvent.click(nova)
    await userEvent.click(screen.getByRole('menuitem', { name: "Crear a partir d'una actuació existent" }))
    await userEvent.click(within(tria).getByRole('button', { name: /Festa Major/ }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/nova?de=7')
    primer.unmount()

    munta('/entitat/1/espectacles/3', { espectacle: espectacle({ actuacions: [] }) })
    await userEvent.click(await screen.findByRole('button', { name: /Nova actuació/ }))
    expect(screen.getByRole('menuitem', { name: "Crear a partir d'una actuació existent" })).toBeDisabled()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Crear de zero' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/nova')
  })

  it('un id dolent, un espectacle que no hi és, o un error', async () => {
    const primer = munta('/entitat/1/espectacles/x')
    expect(await screen.findByText('Aquest espectacle no existeix.')).toBeInTheDocument()
    primer.unmount()
    vi.mocked(espectacleApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    const segon = munta()
    expect(await screen.findByText('Aquest espectacle no existeix.')).toBeInTheDocument()
    segon.unmount()
    vi.mocked(espectacleApi.detall).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar l'espectacle.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(espectacleApi.detall).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = munta()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol(espectacle())
    vi.mocked(espectacleApi.detall).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe('EditaEspectacle', () => {
  const nou = () => muntaPagina(<EditaEspectacle />, { patro: '/entitat/:id/espectacles/nou', ruta: '/entitat/1/espectacles/nou' })
  const edita = (ruta = '/entitat/1/espectacles/3/editar', estat?: unknown) =>
    muntaPagina(<EditaEspectacle />, { patro: '/entitat/:id/espectacles/:espectacleId/editar', ruta, estat })
  const guarda = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

  it('crea un espectacle nou i va al detall', async () => {
    vi.mocked(espectacleApi.crea).mockResolvedValue(espectacle({ id: 9 }))
    nou()
    const nom = await screen.findByLabelText("Nom de l'espectacle")
    expect(screen.getByRole('heading', { name: "Dades de l'espectacle" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/espectacles')
    // Sense nom no es pot guardar
    await guarda()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.type(nom, 'Nou')
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.type(screen.getByLabelText('Dia'), '2a')
    await userEvent.type(screen.getByLabelText('Mes'), '3')
    await userEvent.type(screen.getByLabelText('Any (obligatori)'), '2024')
    await userEvent.type(screen.getByLabelText('Descripció'), '  Text  ')
    await userEvent.click(screen.getByRole('button', { name: /Crear nova escena/ }))
    await userEvent.type(screen.getByLabelText("Nom de l'escena 1"), 'Primera')
    await guarda()
    expect(ubicacio()).toBe('/entitat/1/espectacles/9')
    expect(estatNavegacio().espectacle.id).toBe(9)
    expect(espectacleApi.crea).toHaveBeenCalledWith(1, {
      nom: 'Nou',
      descripcio: 'Text',
      anyEstrena: 2024,
      mesEstrena: 3,
      diaEstrena: 2,
      escenes: [{ id: null, nom: 'Primera' }],
    })
  })

  it('edita el que passa el detall i, si es treuen escenes, pregunta abans', async () => {
    vi.mocked(espectacleApi.desa).mockResolvedValue(espectacle())
    edita('/entitat/1/espectacles/3/editar', { espectacle: espectacle({ mesEstrena: null, diaEstrena: null, descripcio: null }) })
    expect(await screen.findByLabelText("Nom de l'espectacle")).toHaveValue('Rondalla')
    expect(screen.getByLabelText('Mes')).toHaveValue('')
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/espectacles/3')
    await userEvent.click(screen.getByRole('button', { name: "Esborra l'escena Inici" }))
    await userEvent.click(screen.getByRole('button', { name: "Esborrar l'escena" }))
    await guarda()
    const finestra = screen.getByRole('dialog', { name: 'Segur que vols guardar?' })
    expect(within(finestra).getByText(/l'escena «Inici»/)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(espectacleApi.desa).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: "Esborra l'escena Final" }))
    await userEvent.click(screen.getByRole('button', { name: "Esborrar l'escena" }))
    await guarda()
    expect(within(finestra).getByText(/les escenes «Inici», «Final»/)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Guardar i esborrar' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3')
    expect(espectacleApi.desa).toHaveBeenCalledWith(1, 3, expect.objectContaining({ escenes: [], mesEstrena: null }))
  })

  it("demana l'espectacle si no l'han passat, i els errors en guardar", async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle())
    vi.mocked(espectacleApi.desa).mockRejectedValueOnce(new ApiError(400, 'Nom repetit')).mockRejectedValueOnce(new Error('x'))
    edita()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByLabelText("Nom de l'espectacle")).toHaveValue('Rondalla')
    expect(screen.getByLabelText('Dia')).toHaveValue('1')
    await guarda()
    expect(await screen.findByRole('alert')).toHaveTextContent('Nom repetit')
    await guarda()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut guardar l'espectacle.")
  })

  it('un id dolent o un error en carregar', async () => {
    const primer = edita('/entitat/1/espectacles/x/editar')
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar l'espectacle.")
    primer.unmount()
    vi.mocked(espectacleApi.detall).mockRejectedValueOnce(new Error('x'))
    edita()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar l'espectacle.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(espectacleApi.detall).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = edita()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol(espectacle())
    vi.mocked(espectacleApi.detall).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = edita()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})
