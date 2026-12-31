// Tests de les pantalles de les actuacions (apps/web/src/pages): el detall (ActuacioDetall), el formulari
// (EditaActuacio) i les persones que actuen (PersonesActuacio), tant per mirar com dins de l'esborrany.

import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import type { ActuacioDetallDto, EspectacleDetallDto } from '@tfg-vestulari/shared'
import { ApiError } from '@web/adapters/api/ApiClient'
import { actuacioApi } from '@web/adapters/api/ActuacioApi'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { espectacleApi } from '@web/adapters/api/EspectacleApi'
import { perfilApi } from '@web/adapters/api/PerfilApi'
import { descarregaActuacio } from '@web/lib/fitxaActuacio'
import { EsborranyActuacioLayout } from '@web/context/EsborranyActuacioContext'
import ActuacioDetall from '@web/pages/ActuacioDetall'
import EditaActuacio from '@web/pages/EditaActuacio'
import PersonesActuacio from '@web/pages/PersonesActuacio'
import { entitatDe, estatNavegacio, muntaPagina, provaRecarrega, tornaALAplicacio, ubicacio } from './ajudes'

const espectacle: EspectacleDetallDto = {
  id: 3,
  nom: 'Rondalla',
  descripcio: null,
  anyEstrena: 2020,
  mesEstrena: null,
  diaEstrena: null,
  actuacions: [],
  escenes: [{ id: 1, nom: 'Inici' }, { id: 2, nom: 'Mig' }, { id: 3, nom: 'Final' }],
}
const actuacio = (a: Partial<ActuacioDetallDto> = {}): ActuacioDetallDto => ({
  id: 7,
  espectacleId: 3,
  espectacleNom: 'Rondalla',
  nom: 'Festa Major',
  data: '2024-08-05',
  escenes: [
    { escenaId: 1, nom: 'Inici', posicions: [{ perfilId: 10, x: 450, y: 500 }, { perfilId: 11, x: 550, y: 500 }] },
    { escenaId: 3, nom: 'Final', posicions: [{ perfilId: 10, x: 450, y: 500 }] },
  ],
  persones: [{ perfilId: 10, nom: 'Marc' }, { perfilId: 11, nom: 'Anna' }],
  ...a,
})
const principal = () => within(screen.getByRole('main'))
const guarda = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

describe('ActuacioDetall', () => {
  const munta = (ruta = '/entitat/1/espectacles/3/actuacions/7', estat?: unknown) =>
    muntaPagina(<ActuacioDetall />, { patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId', ruta, estat })

  it('mostra la data, les persones i les escenes, i porta a editar-la', async () => {
    vi.mocked(actuacioApi.detall).mockResolvedValue(actuacio())
    munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Festa Major' })).toBeInTheDocument()
    expect(actuacioApi.detall).toHaveBeenCalledWith(1, 3, 7)
    expect(screen.getByRole('group', { name: "Data de l'actuació" })).toHaveTextContent('05082024')
    expect(screen.getByRole('link', { name: 'Persones que actuen (2)' })).toHaveAttribute('href', '/entitat/1/espectacles/3/actuacions/7/persones')
    expect(screen.getByText('Actuen 2 persones')).toBeInTheDocument()
    expect(screen.getByText('Actua 1 persona')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/espectacles/3')
    expect(screen.getByRole('link', { name: /Final/ })).toHaveAttribute('href', '/entitat/1/espectacles/3/actuacions/7/escenes/3')

    const punts = screen.getByRole('button', { name: 'Més accions' })
    await userEvent.click(punts)
    fireEvent.mouseDown(screen.getByRole('menu'))
    fireEvent.keyDown(document, { key: 'a' })
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
    await userEvent.click(punts)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    await userEvent.click(punts)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar actuació' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/7/editar')
    expect(estatNavegacio().actuacio.id).toBe(7)
  })

  it("sempre torna a demanar l'actuació, també en tornar a l'aplicació", async () => {
    await provaRecarrega({
      detall: vi.mocked(actuacioApi.detall),
      munta: () => munta(undefined, { actuacio: actuacio() }),
      passat: 'Festa Major',
      fresc: { dada: actuacio({ nom: 'Festa Major 2025' }), titol: 'Festa Major 2025' },
      noHiEs: 'Aquesta actuació no existeix.',
    })
  })

  it('sense escenes i sense ser administrador: al menú només hi ha descarregar el PDF', async () => {
    vi.mocked(entitatApi.detall).mockResolvedValue(entitatDe({ esAdministrador: false }))
    munta('/entitat/1/espectacles/3/actuacions/7', { actuacio: actuacio({ escenes: [] }) })
    expect(await screen.findByText('Aquesta actuació encara no té cap escena.')).toBeInTheDocument()
    expect(actuacioApi.detall).toHaveBeenCalledWith(1, 3, 7)
    await userEvent.click(screen.getByRole('button', { name: 'Més accions' }))
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Descarregar PDF'])
  })

  it('descarregar el PDF: es tria si porta vestuari; si falla, ho diu', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(descarregaActuacio).mockRejectedValueOnce(new Error('jsPDF')).mockResolvedValue(undefined)
    munta('/entitat/1/espectacles/3/actuacions/7', { actuacio: actuacio() })
    await userEvent.click(await screen.findByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Descarregar PDF' }))
    const finestra = screen.getByRole('dialog', { name: "Descarregar el PDF de l'actuació" })
    // Per defecte, sense vestuari
    expect(within(finestra).getByRole('radio', { name: /Sense vestuari/ })).toBeChecked()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(finestra).not.toHaveAttribute('open')
    expect(descarregaActuacio).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Descarregar PDF' }))
    await userEvent.click(within(finestra).getByRole('radio', { name: /Amb vestuari/ }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Descarregar' }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent("No s'ha pogut generar el PDF. Torna-ho a provar.")
    expect(consola).toHaveBeenCalled()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Descarregar' }))
    await vi.waitFor(() => expect(finestra).not.toHaveAttribute('open'))
    expect(descarregaActuacio).toHaveBeenLastCalledWith({ entitat: expect.objectContaining({ id: 1 }), actuacio: actuacio(), ambVestuari: true })

    // Tornar-hi a entrar no arrossega l'error; es pot tornar a triar sense vestuari
    await userEvent.click(screen.getByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Descarregar PDF' }))
    expect(within(finestra).queryByRole('alert')).toBeNull()
    await userEvent.click(within(finestra).getByRole('radio', { name: /Sense vestuari/ }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Descarregar' }))
    await vi.waitFor(() => expect(descarregaActuacio).toHaveBeenLastCalledWith(expect.objectContaining({ ambVestuari: false })))
  })

  it('eliminar, amb confirmació i errors', async () => {
    vi.mocked(actuacioApi.elimina)
      .mockRejectedValueOnce(new ApiError(409, 'No es pot'))
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce(undefined)
    munta('/entitat/1/espectacles/3/actuacions/7', { actuacio: actuacio() })
    await userEvent.click(await screen.findByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar actuació' }))
    const finestra = screen.getByRole('dialog', { name: 'Vols eliminar «Festa Major»?' })
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(finestra).not.toHaveAttribute('open')
    await userEvent.click(screen.getByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar actuació' }))
    await userEvent.click(within(finestra).getByRole('button', { name: "Eliminar l'actuació" }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent('No es pot')
    await userEvent.click(within(finestra).getByRole('button', { name: "Eliminar l'actuació" }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent("No s'ha pogut eliminar l'actuació.")
    await userEvent.click(within(finestra).getByRole('button', { name: "Eliminar l'actuació" }))
    await vi.waitFor(() => expect(ubicacio()).toBe('/entitat/1/espectacles/3'))
    expect(actuacioApi.elimina).toHaveBeenCalledWith(1, 3, 7)
  })

  it('un id dolent, una actuació que no hi és, o un error', async () => {
    const primer = munta('/entitat/1/espectacles/3/actuacions/x')
    expect(await screen.findByText('Aquesta actuació no existeix.')).toBeInTheDocument()
    primer.unmount()
    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    const segon = munta()
    expect(await screen.findByText('Aquesta actuació no existeix.')).toBeInTheDocument()
    segon.unmount()
    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar l'actuació.")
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

// Les rutes filles de l'esborrany, com a index.tsx: el formulari i les persones
const fills = (
  <>
    <Route index element={<EditaActuacio />} />
    <Route path="persones" element={<PersonesActuacio />} />
  </>
)
const nova = (ruta = '/entitat/1/espectacles/3/actuacions/nova') =>
  muntaPagina(<EsborranyActuacioLayout />, { patro: '/entitat/:id/espectacles/:espectacleId/actuacions/nova', ruta, fills })
const edita = (estat?: unknown, ruta = '/entitat/1/espectacles/3/actuacions/7/editar') =>
  muntaPagina(<EsborranyActuacioLayout />, {
    patro: '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/editar',
    ruta,
    estat,
    fills,
  })

describe('EditaActuacio', () => {
  it('crea una actuació de zero: valida, afegeix escenes en ordre i en treu', async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    vi.mocked(actuacioApi.crea).mockResolvedValue(actuacio({ id: 9 }))
    nova()
    const nom = await screen.findByLabelText("Nom de l'actuació")
    expect(screen.getByRole('heading', { name: "Dades de l'actuació" })).toBeInTheDocument()
    expect(screen.getByText(/Encara no hi ha cap escena/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/espectacles/3')
    expect(screen.getByRole('link', { name: 'Persones que actuen (0)' })).toHaveAttribute(
      'href',
      '/entitat/1/espectacles/3/actuacions/nova/persones'
    )
    await guarda()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.type(nom, 'Aplec')
    expect(screen.queryByRole('alert')).toBeNull()
    await guarda()
    expect(screen.getByRole('alert')).toHaveTextContent('És obligatori tenir una data.')
    await userEvent.type(screen.getByLabelText('Dia'), '1')
    await userEvent.type(screen.getByLabelText('Mes'), '6')
    await userEvent.type(screen.getByLabelText('Any'), '2019')
    await guarda()
    expect(screen.getByRole('alert')).toHaveTextContent("No es pot fer una actuació abans de l'estrena.")
    await userEvent.clear(screen.getByLabelText('Any'))
    await userEvent.type(screen.getByLabelText('Any'), '2025')

    // Afegeix Final i després Inici: queden en l'ordre de l'espectacle
    await userEvent.click(screen.getByRole('button', { name: /Afegir escenes/ }))
    const tria = screen.getByRole('dialog', { name: 'Quines escenes vols afegir?' })
    await userEvent.click(within(tria).getByRole('button', { name: 'Cancel·lar' }))
    expect(tria).not.toHaveAttribute('open')
    await userEvent.click(screen.getByRole('button', { name: /Afegir escenes/ }))
    await userEvent.click(within(tria).getByRole('checkbox', { name: 'Final' }))
    await userEvent.click(within(tria).getByRole('button', { name: 'Afegir escenes' }))
    await userEvent.click(screen.getByRole('button', { name: /Afegir escenes/ }))
    await userEvent.click(within(tria).getByRole('checkbox', { name: 'Inici' }))
    await userEvent.click(within(tria).getByRole('checkbox', { name: 'Mig' }))
    await userEvent.click(within(tria).getByRole('button', { name: 'Afegir escenes' }))
    // Totes ja hi són
    await userEvent.click(screen.getByRole('button', { name: /Afegir escenes/ }))
    expect(within(tria).getByText(/Ja hi ha totes les escenes/)).toBeInTheDocument()
    await userEvent.click(within(tria).getByRole('button', { name: 'Cancel·lar' }))
    // Una escena nova es treu sense preguntar
    await userEvent.click(screen.getByRole('button', { name: "Treu l'escena Mig" }))
    expect(screen.getAllByText('Encara no actua ningú')).toHaveLength(2)

    await guarda()
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/9')
    expect(estatNavegacio().actuacio.id).toBe(9)
    expect(actuacioApi.crea).toHaveBeenCalledWith(1, 3, {
      nom: 'Aplec',
      data: '2025-06-01',
      escenes: [{ escenaId: 1, posicions: [] }, { escenaId: 3, posicions: [] }],
      persones: [],
      copiaDe: null,
    })
  })

  it("copiant-ne una: es copia tot menys la data, i diu d'on ve", async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    vi.mocked(actuacioApi.detall).mockResolvedValue(actuacio())
    vi.mocked(actuacioApi.crea).mockRejectedValueOnce(new ApiError(400, 'Repetida')).mockRejectedValueOnce(new Error('x'))
    nova('/entitat/1/espectacles/3/actuacions/nova?de=7')
    expect(await screen.findByLabelText("Nom de l'actuació")).toHaveValue('Festa Major')
    expect(screen.getByText(/Copiada de «Festa Major»/)).toBeInTheDocument()
    expect(screen.getByLabelText('Dia')).toHaveValue('')
    await userEvent.type(screen.getByLabelText('Dia'), '2')
    await userEvent.type(screen.getByLabelText('Mes'), '2')
    await userEvent.type(screen.getByLabelText('Any'), '2025')
    await guarda()
    expect(await screen.findByRole('alert')).toHaveTextContent('Repetida')
    await guarda()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut guardar l'actuació.")
    expect(actuacioApi.crea).toHaveBeenLastCalledWith(1, 3, expect.objectContaining({ copiaDe: 7, persones: [10, 11] }))
  })

  it("editant: treure una escena guardada pregunta, i en guardar es torna a preguntar", async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    vi.mocked(actuacioApi.desa).mockResolvedValue(actuacio())
    edita({ actuacio: actuacio() })
    expect(await screen.findByLabelText("Nom de l'actuació")).toHaveValue('Festa Major')
    expect(actuacioApi.detall).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Dia')).toHaveValue('5')
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/espectacles/3/actuacions/7')

    await userEvent.click(screen.getByRole('button', { name: "Treu l'escena Inici" }))
    const treure = screen.getByRole('dialog', { name: "Vols treure l'escena «Inici»?" })
    await userEvent.click(within(treure).getByRole('button', { name: 'Cancel·lar' }))
    expect(screen.getByText('Inici')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: "Treu l'escena Inici" }))
    await userEvent.click(within(treure).getByRole('button', { name: "Treure l'escena" }))
    expect(screen.queryByRole('button', { name: "Treu l'escena Inici" })).toBeNull()

    await guarda()
    const segur = screen.getByRole('dialog', { name: 'Segur que vols guardar?' })
    expect(within(segur).getByText(/Es trauran de l'actuació l'escena «Inici»\./)).toBeInTheDocument()
    await userEvent.click(within(segur).getByRole('button', { name: 'Cancel·lar' }))
    expect(actuacioApi.desa).not.toHaveBeenCalled()
    await guarda()
    await userEvent.click(within(segur).getByRole('button', { name: 'Guardar' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/7')
    expect(actuacioApi.desa).toHaveBeenCalledWith(1, 3, 7, expect.objectContaining({ escenes: [{ escenaId: 3, posicions: [{ perfilId: 10, x: 450, y: 500 }] }] }))
  })
})

describe('PersonesActuacio', () => {
  it("des del detall, torna a demanar l'actuació en tornar a l'aplicació", async () => {
    const patro = '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/persones'
    const ruta = '/entitat/1/espectacles/3/actuacions/7/persones'
    vi.mocked(actuacioApi.detall).mockResolvedValueOnce(actuacio({ persones: [{ perfilId: 12, nom: 'Bernat' }] }))
    muntaPagina(<PersonesActuacio />, { patro, ruta, estat: { actuacio: actuacio() } })
    expect(await screen.findByText('Bernat')).toBeInTheDocument()
    // Si falla en tornar-hi, es continua veient el que hi havia
    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new Error('xarxa'))
    tornaALAplicacio()
    await waitFor(() => expect(actuacioApi.detall).toHaveBeenCalledTimes(2))
    await act(async () => {})
    expect(screen.getByText('Bernat')).toBeInTheDocument()
    // Si ja no hi és, es diu
    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    tornaALAplicacio()
    expect(await screen.findByRole('alert')).toHaveTextContent('Aquesta actuació no existeix.')
    expect(screen.queryByText('Bernat')).toBeNull()
  })

  it("des del detall només es miren (la passa el detall, o es demana)", async () => {
    const patro = '/entitat/:id/espectacles/:espectacleId/actuacions/:actuacioId/persones'
    const ruta = '/entitat/1/espectacles/3/actuacions/7/persones'
    const primer = muntaPagina(<PersonesActuacio />, { patro, ruta, estat: { actuacio: actuacio() } })
    expect(await screen.findByText('Anna')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Seleccionar/ })).toBeNull()
    await userEvent.click(screen.getByRole('link', { name: 'Torna enrere' }))
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/7')
    expect(estatNavegacio().actuacio.id).toBe(7)
    primer.unmount()

    vi.mocked(actuacioApi.detall).mockResolvedValueOnce(actuacio({ persones: [] }))
    const segon = muntaPagina(<PersonesActuacio />, { patro, ruta })
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByText('Encara no actua ningú en aquesta actuació.')).toBeInTheDocument()
    segon.unmount()

    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    const tercer = muntaPagina(<PersonesActuacio />, { patro, ruta })
    expect(await screen.findByRole('alert')).toHaveTextContent('Aquesta actuació no existeix.')
    tercer.unmount()

    vi.mocked(actuacioApi.detall).mockRejectedValueOnce(new Error('x'))
    const quart = muntaPagina(<PersonesActuacio />, { patro, ruta })
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar l'actuació.")
    quart.unmount()

    // Si es marxa abans de carregar, no fa res més
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(actuacioApi.detall).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const cinque = muntaPagina(<PersonesActuacio />, { patro, ruta })
    await screen.findByText('Carregant…')
    cinque.unmount()
    resol(actuacio())
    vi.mocked(actuacioApi.detall).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const sise = muntaPagina(<PersonesActuacio />, { patro, ruta })
    await screen.findByText('Carregant…')
    sise.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })

  it("dins de l'esborrany: afegir intèrprets, i Guardar torna al formulari amb ells", async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    vi.mocked(perfilApi.llista).mockResolvedValue([
      { id: 10, nom: 'Marc', esAdministrador: true, esInterpret: true },
      { id: 12, nom: 'Bernat', esAdministrador: false, esInterpret: true },
      { id: 13, nom: 'Carla', esAdministrador: false, esInterpret: true },
      { id: 14, nom: 'Admin', esAdministrador: true, esInterpret: false },
    ])
    nova()
    await userEvent.click(await screen.findByRole('link', { name: 'Persones que actuen (0)' }))
    expect(screen.getByRole('heading', { name: 'Persones que actuen' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Seleccionar persones' })).toBeDisabled()

    // Primer cop: falla la llista d'intèrprets
    vi.mocked(perfilApi.llista).mockRejectedValueOnce(new Error('x'))
    await userEvent.click(screen.getByRole('button', { name: /Afegir persones/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut carregar els intèrprets de l'entitat.")

    await userEvent.click(screen.getByRole('button', { name: /Afegir persones/ }))
    expect(await screen.findByRole('searchbox')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Admin/ })).toBeNull()
    // La fletxa torna sense afegir ningú
    await userEvent.click(screen.getByRole('button', { name: 'Torna enrere sense afegir ningú' }))
    await userEvent.click(screen.getByRole('button', { name: /Afegir persones/ }))
    const afegeix = screen.getByRole('button', { name: 'Afegir persones' })
    expect(afegeix).toBeDisabled()
    await userEvent.click(principal().getByRole('button', { name: /Marc/ }))
    await userEvent.click(screen.getByRole('button', { name: /Carla/ }))
    await userEvent.click(screen.getByRole('button', { name: /Carla/ }))
    await userEvent.click(screen.getByRole('button', { name: /Bernat/ }))
    await userEvent.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('Cap intèrpret coincideix amb la cerca.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Afegir persones (2)' }))
    // Ordenades pel nom
    expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Bernat', 'Marc'])

    // Els que ja hi són no es poden triar
    await userEvent.click(screen.getByRole('button', { name: /Afegir persones/ }))
    expect(principal().getByRole('button', { name: /Marc/ })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: /Carla/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Afegir persones (1)' }))

    // Ja no en queda cap per afegir: surt l'avís
    await userEvent.click(screen.getByRole('button', { name: /Afegir persones/ }))
    const avis = screen.getByRole('dialog', { name: 'No hi ha cap intèrpret més per afegir' })
    await userEvent.click(within(avis).getByRole('button', { name: "D'acord" }))
    expect(avis).not.toHaveAttribute('open')

    await guarda()
    expect(ubicacio()).toBe('/entitat/1/espectacles/3/actuacions/nova')
    expect(await screen.findByRole('link', { name: 'Persones que actuen (3)' })).toBeInTheDocument()
  })

  it("dins de l'esborrany: seleccionar i treure persones (ja passa a l'esborrany)", async () => {
    vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
    edita({ actuacio: actuacio() }, '/entitat/1/espectacles/3/actuacions/7/editar/persones')
    const selecciona = await screen.findByRole('button', { name: 'Seleccionar persones' })
    await userEvent.click(selecciona)
    expect(screen.getByText("Clica les persones que vols treure de l'actuació.")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Esborrar seleccionats' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Deixar de seleccionar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Seleccionar persones' }))
    const anna = screen.getByRole('button', { name: /Anna/ })
    await userEvent.click(anna)
    expect(anna).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(principal().getByRole('button', { name: /Marc/ }))
    await userEvent.click(principal().getByRole('button', { name: /Marc/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Esborrar seleccionats' }))
    const finestra = screen.getByRole('dialog', { name: 'Vols treure les persones seleccionades?' })
    expect(within(finestra).getByText(/Es trauran de l'actuació Anna\./)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Esborrar seleccionats' }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Esborrar seleccionats' }))
    expect(screen.queryByText('Anna')).toBeNull()

    // La fletxa torna al formulari, i Anna ja no hi és
    await userEvent.click(screen.getByRole('link', { name: 'Torna enrere sense guardar' }))
    expect(await screen.findByRole('link', { name: 'Persones que actuen (1)' })).toBeInTheDocument()
    expect(screen.getAllByText('Actua 1 persona')).toHaveLength(2)
    vi.mocked(actuacioApi.desa).mockResolvedValue(actuacio())
    await guarda()
    const segur = screen.getByRole('dialog', { name: 'Segur que vols guardar?' })
    expect(within(segur).getByText(/Es trauran de l'actuació Anna\./)).toBeInTheDocument()
    // També ha sortit de l'escenari de totes les escenes
    await userEvent.click(within(segur).getByRole('button', { name: 'Guardar' }))
    expect(actuacioApi.desa).toHaveBeenCalledWith(1, 3, 7, expect.objectContaining({
      persones: [10],
      escenes: [
        { escenaId: 1, posicions: [{ perfilId: 10, x: 450, y: 500 }] },
        { escenaId: 3, posicions: [{ perfilId: 10, x: 450, y: 500 }] },
      ],
    }))
  })
})
