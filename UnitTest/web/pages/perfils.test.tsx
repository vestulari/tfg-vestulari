// Tests de les pantalles dels perfils (apps/web/src/pages): Interprets (la llista), PerfilDetall
// (veure, compartir, descompartir), NouPerfil, EditaPerfil i EditaPlantilla.

import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PerfilDetallDto } from '@tfg-vestulari/shared'
import { ApiError } from '@web/adapters/api/ApiClient'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { perfilApi } from '@web/adapters/api/PerfilApi'
import Interprets from '@web/pages/Interprets'
import PerfilDetall from '@web/pages/PerfilDetall'
import NouPerfil from '@web/pages/NouPerfil'
import EditaPerfil from '@web/pages/EditaPerfil'
import EditaPlantilla from '@web/pages/EditaPlantilla'
import { entitatDe, estatNavegacio, muntaPagina, provaRecarrega, ubicacio } from './ajudes'

const plantilla = [
  { id: 1, nom: 'Talla', tipus: 'string' as const },
  { id: 2, nom: 'Alçada', tipus: 'integer' as const },
]
const perfil = (p: Partial<PerfilDetallDto> = {}): PerfilDetallDto => ({
  id: 5,
  nom: 'Anna',
  esAdministrador: false,
  esInterpret: true,
  edat: 30,
  genere: 'femeni',
  esCreador: false,
  esMeu: false,
  valors: [{ atributId: 1, valor: 'M' }] as never,
  compartitAmb: null,
  invitacio: null,
  ...p,
})
const dialeg = (nom: string) => screen.getByRole('dialog', { name: nom })

describe('Interprets', () => {
  const munta = () => muntaPagina(<Interprets />, { patro: '/entitat/:id/interprets', ruta: '/entitat/1/interprets' })

  it('mostra els intèrprets o els administradors, i cerca pel nom', async () => {
    vi.mocked(perfilApi.llista).mockResolvedValue([
      { id: 1, nom: 'Anna', esAdministrador: true, esInterpret: true },
      { id: 2, nom: 'Pau', esAdministrador: false, esInterpret: true },
      { id: 3, nom: 'Laia', esAdministrador: true, esInterpret: false },
    ])
    munta()
    expect(await screen.findByRole('link', { name: 'Anna' })).toHaveAttribute('href', '/entitat/1/perfils/1')
    expect(screen.getByRole('link', { name: 'Pau' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Laia' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Administradors' }))
    expect(screen.getByRole('button', { name: 'Administradors' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('link', { name: 'Laia' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Pau' })).toBeNull()

    await userEvent.type(screen.getByRole('searchbox'), 'xyz')
    expect(screen.getByText('Cap perfil coincideix amb la cerca.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Intèrprets' }))
    expect(screen.getByRole('link', { name: /Inserir intèrpret/ })).toHaveAttribute('href', '/entitat/1/perfils/nou')
    expect(screen.getByRole('link', { name: 'Modificar atribut perfils' })).toHaveAttribute('href', '/entitat/1/plantilla')
  })

  it('llistes buides, o si falla', async () => {
    vi.mocked(perfilApi.llista).mockResolvedValueOnce([])
    const { unmount } = munta()
    expect(await screen.findByText(/Encara no hi ha cap intèrpret/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Administradors' }))
    expect(screen.getByText('No hi ha cap administrador.')).toBeInTheDocument()
    unmount()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(perfilApi.llista).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut carregar els perfils.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(perfilApi.llista).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    munta()
    await screen.findByText('Carregant…')
    screen.getByRole('link', { name: 'Torna enrere' })
    document.body.innerHTML = ''
    resol([])
    vi.mocked(perfilApi.llista).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe('PerfilDetall', () => {
  const munta = (ruta = '/entitat/1/perfils/5', estat?: unknown) =>
    muntaPagina(<PerfilDetall />, { patro: '/entitat/:id/perfils/:perfilId', ruta, estat })

  it('mostra les dades i els atributs de la plantilla, i porta a editar-lo', async () => {
    vi.mocked(entitatApi.plantilla).mockResolvedValue(plantilla)
    vi.mocked(perfilApi.detall).mockResolvedValue(perfil({ esAdministrador: true }))
    munta()
    expect(await screen.findByRole('heading', { name: 'Anna' })).toBeInTheDocument()
    expect(screen.getByText('Administrador · Intèrpret')).toBeInTheDocument()
    const valors = screen.getAllByRole('definition').map((d) => d.textContent)
    expect(valors).toEqual(['30', 'Femení', 'M', '—'])
    const editar = screen.getByRole('link', { name: 'Editar entrada' })
    expect(editar).toHaveAttribute('href', '/entitat/1/perfils/5/editar')
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/interprets')
    await userEvent.click(editar)
    expect(estatNavegacio().perfil.nom).toBe('Anna')
  })

  it("sempre torna a demanar el perfil, també en tornar a l'aplicació", async () => {
    await provaRecarrega({
      detall: vi.mocked(perfilApi.detall),
      munta: () => munta('/entitat/1/perfils/5', { perfil: perfil() }),
      passat: 'Anna',
      fresc: { dada: perfil({ nom: 'Anna Puig' }), titol: 'Anna Puig' },
      noHiEs: 'Aquest perfil no existeix o no el pots veure.',
    })
  })

  it('amb el perfil passat, el mostra mentre el torna a demanar; sense edat ni gènere, ratlles', async () => {
    munta('/entitat/1/perfils/5', { perfil: perfil({ edat: null, genere: null }) })
    expect(await screen.findByRole('heading', { name: 'Anna' })).toBeInTheDocument()
    expect(perfilApi.detall).toHaveBeenCalledWith(1, 5)
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['—', '—'])
  })

  it("els que no són administradors només el miren", async () => {
    vi.mocked(entitatApi.detall).mockResolvedValue(entitatDe({ esAdministrador: false }))
    munta('/entitat/1/perfils/10', { perfil: perfil({ id: 10, esMeu: true }) })
    expect(await screen.findByRole('heading', { name: /El meu perfil/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar entrada' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1')
  })

  it('compartir: obre la finestra i, quan s\'envia, mostra la invitació', async () => {
    vi.mocked(perfilApi.comparteix).mockResolvedValue({
      enviada: true,
      missatge: 'Enviada',
      perfil: perfil({ invitacio: { id: 1, email: 'a@b.cat' } }),
    })
    munta('/entitat/1/perfils/5', { perfil: perfil() })
    await userEvent.click(await screen.findByRole('button', { name: 'Compartir perfil' }))
    const finestra = dialeg('Compartir «Anna»')
    await userEvent.type(within(finestra).getByLabelText('Correu electrònic'), 'a@b.cat')
    await userEvent.click(within(finestra).getByRole('button', { name: 'Enviar invitació' }))
    expect(await screen.findByText('Invitació enviada a a@b.cat')).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Tancar' }))
    expect(finestra).not.toHaveAttribute('open')
  })

  it('cancel·lar la invitació, amb confirmació', async () => {
    vi.mocked(perfilApi.cancelaInvitacio).mockResolvedValue(perfil())
    munta('/entitat/1/perfils/5', { perfil: perfil({ invitacio: { id: 1, email: 'a@b.cat' } }) })
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel·lar la invitació' }))
    const finestra = dialeg('Vols cancel·lar la invitació?')
    expect(within(finestra).getByText("La invitació a a@b.cat s'esborrarà i ja no la podrà acceptar.")).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(perfilApi.cancelaInvitacio).not.toHaveBeenCalled()
    await userEvent.click(screen.getAllByRole('button', { name: 'Cancel·lar la invitació' })[0])
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar la invitació' }))
    expect(await screen.findByRole('button', { name: 'Compartir perfil' })).toBeInTheDocument()
    expect(perfilApi.cancelaInvitacio).toHaveBeenCalledWith(1, 5)
  })

  it('descompartir, amb confirmació, i els errors', async () => {
    vi.mocked(perfilApi.descomparteix)
      .mockRejectedValueOnce(new ApiError(403, 'No pots'))
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce(perfil())
    munta('/entitat/1/perfils/5', { perfil: perfil({ compartitAmb: 'anna@x.cat' }) })
    await userEvent.click(await screen.findByRole('button', { name: 'Compartit amb anna@x.cat' }))
    const finestra = dialeg('Vols descompartir aquest perfil?')
    expect(within(finestra).getByText(/anna@x.cat deixarà de tenir accés/)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Descompartir' }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent('No pots')
    await userEvent.click(within(finestra).getByRole('button', { name: 'Descompartir' }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent("No s'ha pogut fer l'acció. Torna-ho a provar.")
    await userEvent.click(within(finestra).getByRole('button', { name: 'Descompartir' }))
    expect(await screen.findByRole('button', { name: 'Compartir perfil' })).toBeInTheDocument()
  })

  it('el perfil del creador, o el propi, no es pot descompartir', async () => {
    munta('/entitat/1/perfils/5', { perfil: perfil({ compartitAmb: 'anna@x.cat', esCreador: true }) })
    expect(await screen.findByText('Compartit amb anna@x.cat')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Compartit amb/ })).toBeNull()
  })

  it("un id dolent, un perfil que no hi és, o un error", async () => {
    const { unmount } = munta('/entitat/1/perfils/x')
    expect(await screen.findByText('Aquest perfil no existeix o no el pots veure.')).toBeInTheDocument()
    unmount()
    vi.mocked(perfilApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    const segon = munta()
    expect(await screen.findByText('Aquest perfil no existeix o no el pots veure.')).toBeInTheDocument()
    segon.unmount()
    vi.mocked(perfilApi.detall).mockRejectedValueOnce(new Error('x'))
    const tercer = munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el perfil.")
    tercer.unmount()
    // La plantilla tampoc es pot carregar
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(entitatApi.plantilla).mockRejectedValue(new Error('x'))
    munta('/entitat/1/perfils/5', { perfil: perfil() })
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el perfil.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(perfilApi.detall).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = munta()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol(perfil())
    vi.mocked(perfilApi.detall).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe('NouPerfil', () => {
  const munta = () => muntaPagina(<NouPerfil />, { patro: '/entitat/:id/perfils/nou', ruta: '/entitat/1/perfils/nou' })

  // Omple el formulari d'un perfil vàlid
  async function omple() {
    await userEvent.type(screen.getByLabelText('Nom del perfil'), 'Pau')
    await userEvent.type(screen.getByLabelText('Edat del perfil'), '20')
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Masculí' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Intèrpret' }))
  }

  it('crea el perfil amb la plantilla i va al seu detall', async () => {
    vi.mocked(entitatApi.plantilla).mockResolvedValue(plantilla)
    vi.mocked(perfilApi.crea).mockResolvedValue(perfil({ id: 9, nom: 'Pau' }))
    munta()
    await screen.findByLabelText('Talla')
    await omple()
    await userEvent.type(screen.getByLabelText('Talla'), 'L')
    await userEvent.click(screen.getByRole('button', { name: 'Inserir' }))
    expect(ubicacio()).toBe('/entitat/1/perfils/9')
    expect(estatNavegacio().perfil.id).toBe(9)
    expect(perfilApi.crea).toHaveBeenCalledWith(1, {
      nom: 'Pau',
      edat: 20,
      genere: 'masculi',
      esAdministrador: false,
      esInterpret: true,
      valors: [{ atributId: 1, valor: 'L' }],
    })
  })

  it("errors en crear-lo o en carregar la plantilla", async () => {
    vi.mocked(perfilApi.crea).mockRejectedValueOnce(new ApiError(400, 'Repetit')).mockRejectedValueOnce(new Error('x'))
    const { unmount } = munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    await screen.findByLabelText('Nom del perfil')
    await omple()
    await userEvent.click(screen.getByRole('button', { name: 'Inserir' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Repetit')
    await userEvent.click(screen.getByRole('button', { name: 'Inserir' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut crear el perfil.")
    unmount()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(entitatApi.plantilla).mockRejectedValue(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar la plantilla de perfil.")
  })
})

describe('EditaPerfil', () => {
  const munta = (estat?: unknown) =>
    muntaPagina(<EditaPerfil />, { patro: '/entitat/:id/perfils/:perfilId/editar', ruta: '/entitat/1/perfils/5/editar', estat })

  it('demana el perfil, el desa i torna al detall amb el perfil desat', async () => {
    vi.mocked(entitatApi.plantilla).mockResolvedValue(plantilla)
    vi.mocked(perfilApi.detall).mockResolvedValue(perfil())
    vi.mocked(perfilApi.edita).mockResolvedValue(perfil({ nom: 'Anna M' }))
    munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByLabelText('Nom del perfil')).toHaveValue('Anna')
    expect(screen.getByLabelText('Talla')).toHaveValue('M')
    await userEvent.type(screen.getByLabelText('Nom del perfil'), ' M')
    await userEvent.click(screen.getByRole('button', { name: 'Desar canvis' }))
    expect(ubicacio()).toBe('/entitat/1/perfils/5')
    expect(estatNavegacio().perfil.nom).toBe('Anna M')
  })

  it("el propi perfil actualitza l'entitat; el del creador sempre és administrador", async () => {
    vi.mocked(perfilApi.edita).mockResolvedValue(perfil({ id: 5, nom: 'Jo', esMeu: true, esCreador: true, esAdministrador: true }))
    munta({ perfil: perfil({ esMeu: true, esCreador: true, esAdministrador: true }) })
    expect(await screen.findByText("Com a creador de l'entitat, sempre ets administrador.")).toBeInTheDocument()
    expect(perfilApi.detall).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/perfils/5')
    await userEvent.click(screen.getByRole('button', { name: 'Desar canvis' }))
    expect(ubicacio()).toBe('/entitat/1/perfils/5')
  })

  it("el perfil del creador, editat per un altre administrador", async () => {
    munta({ perfil: perfil({ esCreador: true }) })
    expect(await screen.findByText("És el perfil del creador de l'entitat, i sempre és administrador.")).toBeInTheDocument()
  })

  it('errors: en desar, perfil que no hi és, en carregar, i la plantilla', async () => {
    vi.mocked(perfilApi.edita).mockRejectedValueOnce(new ApiError(400, 'No vàlid')).mockRejectedValueOnce(new Error('x'))
    const primer = munta({ perfil: perfil() })
    await userEvent.click(await screen.findByRole('button', { name: 'Desar canvis' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No vàlid')
    await userEvent.click(screen.getByRole('button', { name: 'Desar canvis' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut desar els canvis.")
    primer.unmount()

    vi.mocked(perfilApi.detall).mockRejectedValueOnce(new ApiError(404, 'No'))
    const segon = munta()
    expect(await screen.findByRole('alert')).toHaveTextContent('Aquest perfil no existeix.')
    segon.unmount()
    vi.mocked(perfilApi.detall).mockRejectedValueOnce(new Error('x'))
    const tercer = munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el perfil.")
    tercer.unmount()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(entitatApi.plantilla).mockRejectedValue(new Error('x'))
    munta({ perfil: perfil() })
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar la plantilla de perfil.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(perfilApi.detall).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = munta()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol(perfil())
    vi.mocked(perfilApi.detall).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe('EditaPlantilla', () => {
  const munta = () => muntaPagina(<EditaPlantilla />, { patro: '/entitat/:id/plantilla', ruta: '/entitat/1/plantilla' })
  const guarda = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

  it("sense esborrar cap atribut, guarda directament", async () => {
    vi.mocked(entitatApi.plantilla).mockResolvedValue(plantilla)
    vi.mocked(entitatApi.desaPlantilla).mockResolvedValue([...plantilla, { id: 3, nom: 'Pes', tipus: 'integer' }])
    munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    await screen.findAllByRole('textbox', { name: "Nom de l'atribut" })
    await userEvent.click(screen.getByRole('button', { name: 'Afegir atribut nou' }))
    await userEvent.type(screen.getAllByRole('textbox', { name: "Nom de l'atribut" })[2], 'Pes')
    await userEvent.click(screen.getAllByRole('combobox')[2])
    await userEvent.click(screen.getByRole('option', { name: 'Número' }))
    await guarda()
    expect(await screen.findByRole('status')).toHaveTextContent("S'han guardat els canvis de la plantilla.")
    expect(entitatApi.desaPlantilla).toHaveBeenCalledWith(1, [
      { id: 1, nom: 'Talla', tipus: 'string' },
      { id: 2, nom: 'Alçada', tipus: 'integer' },
      { id: null, nom: 'Pes', tipus: 'integer' },
    ])
    // En tornar a escriure, l'avís desapareix
    await userEvent.type(screen.getAllByRole('textbox', { name: "Nom de l'atribut" })[0], 's')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it("si se n'esborra algun, pregunta abans amb els noms", async () => {
    vi.mocked(entitatApi.plantilla).mockResolvedValue(plantilla)
    vi.mocked(entitatApi.desaPlantilla).mockResolvedValue([])
    munta()
    await screen.findAllByRole('textbox', { name: "Nom de l'atribut" })
    // Treu els dos (cada un amb la seva confirmació del formulari)
    for (const n of [1, 1]) {
      await userEvent.click(screen.getByRole('button', { name: `Elimina l'atribut ${n}` }))
      await userEvent.click(screen.getByRole('button', { name: "Treure l'atribut" }))
    }
    await guarda()
    const finestra = dialeg('Segur que vols guardar?')
    expect(within(finestra).getByText(/els atributs «Talla», «Alçada»/)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(entitatApi.desaPlantilla).not.toHaveBeenCalled()
    await guarda()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Guardar i esborrar' }))
    expect(await screen.findByRole('status')).toBeInTheDocument()
    expect(entitatApi.desaPlantilla).toHaveBeenCalledWith(1, [])
  })

  it("amb un sol atribut esborrat, en singular; i els errors en guardar", async () => {
    vi.mocked(entitatApi.plantilla).mockResolvedValue(plantilla)
    vi.mocked(entitatApi.desaPlantilla).mockRejectedValueOnce(new ApiError(400, 'Repetit')).mockRejectedValueOnce(new Error('x'))
    munta()
    await screen.findAllByRole('textbox', { name: "Nom de l'atribut" })
    await userEvent.click(screen.getByRole('button', { name: "Elimina l'atribut 1" }))
    await userEvent.click(screen.getByRole('button', { name: "Treure l'atribut" }))
    await guarda()
    const finestra = dialeg('Segur que vols guardar?')
    expect(within(finestra).getByText(/l'atribut «Talla»/)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Guardar i esborrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Repetit')
    await guarda()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Guardar i esborrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut guardar la plantilla.")
  })

  it('si la plantilla no es pot carregar, ho diu', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(entitatApi.plantilla).mockRejectedValue(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar la plantilla de perfil.")
  })
})
