// Tests de les pantalles del vestuari (apps/web/src/pages): l'inventari (Vestuari), els tipus de peça
// (TipusPeca, TipusPecaDetall, EditaTipusPeca), les peces (PecaDetall, EditaPeca) i la paleta (ColorsVestuari).

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PecaDetallDto, TipusPecaDto } from '@tfg-vestulari/shared'
import { ApiError } from '@web/adapters/api/ApiClient'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { vestuariApi } from '@web/adapters/api/VestuariApi'
import { descarregaFitxa } from '@web/lib/fitxaTecnica'
import Vestuari from '@web/pages/Vestuari'
import TipusPeca from '@web/pages/TipusPeca'
import TipusPecaDetall from '@web/pages/TipusPecaDetall'
import EditaTipusPeca from '@web/pages/EditaTipusPeca'
import PecaDetall from '@web/pages/PecaDetall'
import EditaPeca from '@web/pages/EditaPeca'
import ColorsVestuari from '@web/pages/ColorsVestuari'
import { entitatDe, estatNavegacio, muntaPagina, provaRecarrega, ubicacio } from './ajudes'

const tipus: TipusPecaDto[] = [
  { id: 1, nom: 'Camisa', atributs: [{ id: 11, nom: 'Talla', tipus: 'string' }, { id: 12, nom: 'Color', tipus: 'color' }] },
  { id: 2, nom: 'Faldilla', atributs: [] },
]
const colors = [{ id: 5, nom: 'Blanc', hex: '#FFFFFF' }, { id: 6, nom: 'Negre', hex: '#000000' }]
const peca = (p: Partial<PecaDetallDto> = {}): PecaDetallDto => ({
  id: 7,
  nom: 'Camisa blanca',
  tipusId: 1,
  imatgeUrl: 'https://r2/foto.webp',
  descripcio: 'De lli',
  tipusNom: 'Camisa',
  creadaPer: 'Marc',
  valors: [{ atributId: 11, valor: 'M' }, { atributId: 12, valor: '5' }],
  ...p,
})
const noAdmin = () => vi.mocked(entitatApi.detall).mockResolvedValue(entitatDe({ esAdministrador: false }))
const catalegs = () => {
  vi.mocked(vestuariApi.tipus).mockResolvedValue(tipus)
  vi.mocked(vestuariApi.colors).mockResolvedValue(colors)
}
const principal = () => within(screen.getByRole('main'))

describe('Vestuari', () => {
  const munta = () => muntaPagina(<Vestuari />, { patro: '/entitat/:id/vestuari', ruta: '/entitat/1/vestuari' })

  it('mostra les peces, filtra per tipus i cerca', async () => {
    catalegs()
    vi.mocked(vestuariApi.peces).mockResolvedValue([
      { id: 7, nom: 'Camisa blanca', tipusId: 1, imatgeUrl: 'https://r2/a.webp' },
      { id: 8, nom: 'Faldilla vermella', tipusId: 2, imatgeUrl: null },
    ])
    const { container } = munta()
    expect(await screen.findByRole('link', { name: 'Camisa blanca' })).toHaveAttribute('href', '/entitat/1/vestuari/peces/7')
    expect(container.querySelector('img[src="https://r2/a.webp"]')).not.toBeNull()
    expect(screen.getByRole('link', { name: /Inserir peça de roba/ })).toHaveAttribute('href', '/entitat/1/vestuari/peces/nova')
    expect(screen.getByRole('link', { name: 'Veure tipus de peça' })).toHaveAttribute('href', '/entitat/1/vestuari/tipus')

    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Faldilla' }))
    expect(screen.queryByRole('link', { name: 'Camisa blanca' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Faldilla vermella' })).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox'), 'xyz')
    expect(screen.getByText('Cap peça coincideix amb la cerca.')).toBeInTheDocument()
  })

  it('buit i sense ser administrador; o si falla', async () => {
    noAdmin()
    catalegs()
    vi.mocked(vestuariApi.peces).mockResolvedValueOnce([])
    const primer = munta()
    expect(await screen.findByText("Encara no hi ha cap peça de roba a l'inventari.")).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Inserir/ })).toBeNull()
    primer.unmount()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(vestuariApi.peces).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el vestuari.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(vestuariApi.peces).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = munta()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol([])
    vi.mocked(vestuariApi.peces).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe('TipusPeca', () => {
  const munta = () => muntaPagina(<TipusPeca />, { patro: '/entitat/:id/vestuari/tipus', ruta: '/entitat/1/vestuari/tipus' })

  it('llista i cerca; el menú per inserir-ne: de zero', async () => {
    catalegs()
    munta()
    expect(await screen.findByRole('link', { name: 'Camisa' })).toHaveAttribute('href', '/entitat/1/vestuari/tipus/1')
    expect(screen.getByRole('link', { name: 'Colors del vestuari' })).toHaveAttribute('href', '/entitat/1/vestuari/colors')
    await userEvent.type(screen.getByRole('searchbox'), 'xyz')
    expect(screen.getByText('Cap tipus de peça coincideix amb la cerca.')).toBeInTheDocument()

    const inserir = screen.getByRole('button', { name: /Inserir tipus de peça/ })
    await userEvent.click(inserir)
    expect(inserir).toHaveAttribute('aria-expanded', 'true')
    fireEvent.mouseDown(screen.getByRole('menu'))
    fireEvent.keyDown(document, { key: 'a' })
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu')).toBeNull()
    await userEvent.click(inserir)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    await userEvent.click(inserir)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Crear de zero' }))
    expect(ubicacio()).toBe('/entitat/1/vestuari/tipus/nou')
  })

  it("a partir d'un tipus existent", async () => {
    catalegs()
    munta()
    await screen.findByRole('link', { name: 'Camisa' })
    await userEvent.click(screen.getByRole('button', { name: /Inserir tipus de peça/ }))
    await userEvent.click(screen.getByRole('menuitem', { name: "Crear a partir d'un tipus existent" }))
    const finestra = screen.getByRole('dialog', { name: 'A partir de quin tipus?' })
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    expect(finestra).not.toHaveAttribute('open')
    await userEvent.click(screen.getByRole('button', { name: /Inserir tipus de peça/ }))
    await userEvent.click(screen.getByRole('menuitem', { name: "Crear a partir d'un tipus existent" }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Faldilla' }))
    expect(ubicacio()).toBe('/entitat/1/vestuari/tipus/nou?de=2')
  })

  it('sense tipus, sense ser administrador, o si falla', async () => {
    vi.mocked(vestuariApi.tipus).mockResolvedValueOnce([])
    const primer = munta()
    expect(await screen.findByText('Encara no hi ha cap tipus de peça.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Inserir tipus de peça/ }))
    expect(screen.getByRole('menuitem', { name: "Crear a partir d'un tipus existent" })).toBeDisabled()
    primer.unmount()

    noAdmin()
    vi.mocked(vestuariApi.tipus).mockRejectedValueOnce(new Error('x'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    munta()
    expect(screen.getByText('Carregant…', { exact: false })).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut carregar els tipus de peça.")
    expect(screen.queryByRole('button', { name: /Inserir/ })).toBeNull()
  })
})

describe('TipusPecaDetall', () => {
  const munta = (ruta = '/entitat/1/vestuari/tipus/1') =>
    muntaPagina(<TipusPecaDetall />, { patro: '/entitat/:id/vestuari/tipus/:tipusId', ruta })

  it('mostra els atributs amb el seu tipus, i porta a editar-lo', async () => {
    catalegs()
    munta()
    expect(await screen.findByRole('heading', { name: 'Camisa' })).toBeInTheDocument()
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['Text', 'Color'])
    expect(screen.getByRole('link', { name: 'Editar tipus de peça' })).toHaveAttribute('href', '/entitat/1/vestuari/tipus/1/editar')
  })

  it('eliminar, amb confirmació i errors', async () => {
    catalegs()
    vi.mocked(vestuariApi.eliminaTipus)
      .mockRejectedValueOnce(new ApiError(409, 'Té peces'))
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce(undefined)
    munta('/entitat/1/vestuari/tipus/2')
    expect(await screen.findByText('Aquest tipus de peça encara no té cap atribut.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar tipus de peça' }))
    const finestra = screen.getByRole('dialog', { name: 'Vols eliminar «Faldilla»?' })
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar tipus de peça' }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent('Té peces')
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent("No s'ha pogut eliminar el tipus de peça.")
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    await vi.waitFor(() => expect(ubicacio()).toBe('/entitat/1/vestuari/tipus'))
  })

  it("no existeix, error, i sense ser administrador", async () => {
    catalegs()
    const primer = munta('/entitat/1/vestuari/tipus/99')
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByText('Aquest tipus de peça no existeix.')).toBeInTheDocument()
    primer.unmount()

    noAdmin()
    const segon = munta()
    await screen.findByRole('heading', { name: 'Camisa' })
    expect(screen.queryByRole('link', { name: 'Editar tipus de peça' })).toBeNull()
    segon.unmount()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(vestuariApi.tipus).mockRejectedValue(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el tipus de peça.")
  })
})

describe('EditaTipusPeca', () => {
  const nou = (ruta = '/entitat/1/vestuari/tipus/nou') =>
    muntaPagina(<EditaTipusPeca />, { patro: '/entitat/:id/vestuari/tipus/nou', ruta })
  const edita = (ruta = '/entitat/1/vestuari/tipus/1/editar') =>
    muntaPagina(<EditaTipusPeca />, { patro: '/entitat/:id/vestuari/tipus/:tipusId/editar', ruta })

  it('crea un tipus de zero i va al detall', async () => {
    catalegs()
    vi.mocked(vestuariApi.creaTipus).mockResolvedValue({ id: 3, nom: 'Faixa', atributs: [] })
    nou()
    const nom = await screen.findByRole('textbox', { name: 'Nom del tipus de peça' })
    expect(screen.getByRole('heading', { name: 'Dades del tipus de peça' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/vestuari/tipus')
    await userEvent.type(nom, 'Faixa')
    await userEvent.click(screen.getByRole('button', { name: 'Crear' }))
    expect(ubicacio()).toBe('/entitat/1/vestuari/tipus/3')
    expect(vestuariApi.creaTipus).toHaveBeenCalledWith(1, { nom: 'Faixa', atributs: [] })
  })

  it("copiant-ne un, els atributs van sense id; i els errors en guardar", async () => {
    catalegs()
    vi.mocked(vestuariApi.creaTipus).mockRejectedValueOnce(new ApiError(400, 'Repetit')).mockRejectedValueOnce(new Error('x'))
    nou('/entitat/1/vestuari/tipus/nou?de=1')
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByRole('textbox', { name: 'Nom del tipus de peça' })).toHaveValue('')
    expect(screen.getAllByRole('textbox', { name: "Nom de l'atribut" }).map((i) => (i as HTMLInputElement).value)).toEqual(['Talla', 'Color'])
    await userEvent.type(screen.getByRole('textbox', { name: 'Nom del tipus de peça' }), 'Brusa')
    await userEvent.click(screen.getByRole('button', { name: 'Crear' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Repetit')
    expect(vestuariApi.creaTipus).toHaveBeenCalledWith(1, {
      nom: 'Brusa',
      atributs: [{ id: null, nom: 'Talla', tipus: 'string' }, { id: null, nom: 'Color', tipus: 'color' }],
    })
    await userEvent.click(screen.getByRole('button', { name: 'Crear' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut guardar el tipus de peça.")
  })

  it("editant, si es treuen atributs guardats pregunta abans", async () => {
    catalegs()
    vi.mocked(vestuariApi.desaTipus).mockResolvedValue(tipus[0])
    edita()
    expect(await screen.findByRole('textbox', { name: 'Nom del tipus de peça' })).toHaveValue('Camisa')
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/vestuari/tipus/1')
    // Sense treure res, guarda directament
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(ubicacio()).toBe('/entitat/1/vestuari/tipus/1')
  })

  it("editant, treure'n un o dos demana confirmació", async () => {
    catalegs()
    vi.mocked(vestuariApi.desaTipus).mockResolvedValue({ ...tipus[0], atributs: [] })
    edita()
    await screen.findByRole('textbox', { name: 'Nom del tipus de peça' })
    await userEvent.click(screen.getByRole('button', { name: "Elimina l'atribut 1" }))
    await userEvent.click(screen.getByRole('button', { name: "Treure l'atribut" }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    const finestra = screen.getByRole('dialog', { name: 'Segur que vols guardar?' })
    expect(within(finestra).getByText(/l'atribut «Talla»/)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    await userEvent.click(screen.getByRole('button', { name: "Elimina l'atribut 1" }))
    await userEvent.click(screen.getByRole('button', { name: "Treure l'atribut" }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(within(finestra).getByText(/els atributs «Talla», «Color»/)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Guardar i esborrar' }))
    expect(ubicacio()).toBe('/entitat/1/vestuari/tipus/1')
    expect(vestuariApi.desaTipus).toHaveBeenCalledWith(1, 1, { nom: 'Camisa', atributs: [] })
  })

  it("un tipus que no hi és, o els catàlegs fallen", async () => {
    catalegs()
    const primer = edita('/entitat/1/vestuari/tipus/99/editar')
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el tipus de peça.")
    primer.unmount()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(vestuariApi.tipus).mockRejectedValue(new Error('x'))
    edita()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el tipus de peça.")
  })
})

describe('PecaDetall', () => {
  const munta = (ruta = '/entitat/1/vestuari/peces/7', estat?: unknown) =>
    muntaPagina(<PecaDetall />, { patro: '/entitat/:id/vestuari/peces/:pecaId', ruta, estat })

  it("la fletxa torna on s'ha obert (amb el seu estat), o a l'inventari", async () => {
    catalegs()
    vi.mocked(vestuariApi.peca).mockResolvedValue(peca())
    const escena = '/entitat/1/espectacles/3/actuacions/7/escenes/1'
    munta('/entitat/1/vestuari/peces/7', { from: { pathname: escena, search: '', hash: '', state: { seleccionat: 10 } } })
    await screen.findByRole('heading', { name: 'Camisa blanca' })
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', escena)
    await userEvent.click(screen.getByRole('link', { name: 'Torna enrere' }))
    expect(ubicacio()).toBe(escena)
    expect(estatNavegacio()).toEqual({ seleccionat: 10 })
  })

  it('mostra el codi, els valors (el color amb el nom), qui la va crear i la foto', async () => {
    catalegs()
    vi.mocked(vestuariApi.peca).mockResolvedValue(peca())
    munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Camisa blanca' })).toBeInTheDocument()
    expect(screen.getByText('#01007')).toBeInTheDocument()
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['Camisa', 'M', 'Blanc', 'Marc'])
    expect(screen.getByText('De lli')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Foto de Camisa blanca' })).toHaveAttribute('src', 'https://r2/foto.webp')
  })

  it("sempre torna a demanar la peça, també en tornar a l'aplicació", async () => {
    catalegs()
    await provaRecarrega({
      detall: vi.mocked(vestuariApi.peca),
      munta: () => munta('/entitat/1/vestuari/peces/7', { peca: peca() }),
      passat: 'Camisa blanca',
      fresc: { dada: peca({ nom: 'Camisa crua' }), titol: 'Camisa crua' },
      noHiEs: 'Aquesta peça no existeix.',
    })
  })

  it('sense valors, sense foto ni descripció, amb un tipus que ja no hi és, i amb avís', async () => {
    catalegs()
    munta('/entitat/1/vestuari/peces/7', {
      peca: peca({ valors: [], imatgeUrl: null, descripcio: null, creadaPer: null }),
      avis: "La foto no s'ha pogut pujar.",
    })
    expect(await screen.findByRole('alert')).toHaveTextContent("La foto no s'ha pogut pujar.")
    expect(vestuariApi.peca).toHaveBeenCalledWith(1, 7)
    await screen.findByText('Sense foto')
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['Camisa', '—', '—', '—'])
    expect(screen.getByText('Sense descripció.')).toBeInTheDocument()
  })

  it("d'un tipus que ja no existeix, només surt el tipus i l'autor", async () => {
    catalegs()
    munta('/entitat/1/vestuari/peces/7', { peca: peca({ tipusId: 99 }) })
    await screen.findByRole('heading', { name: 'Camisa blanca' })
    expect(screen.getAllByRole('definition')).toHaveLength(2)
  })

  it('el menú: fitxa tècnica (i el seu error), tancar-lo, editar', async () => {
    catalegs()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let acaba: () => void = () => {}
    vi.mocked(descarregaFitxa)
      .mockReturnValueOnce(new Promise<void>((r) => (acaba = r)))
      .mockRejectedValueOnce(new Error('pdf'))
    munta('/entitat/1/vestuari/peces/7', { peca: peca() })
    const punts = await screen.findByRole('button', { name: 'Més accions' })
    await userEvent.click(punts)
    expect(screen.getByRole('menuitem', { name: /Generar codi/ })).toBeDisabled()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Descarregar fitxa tècnica' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Generant la fitxa tècnica…')
    expect(descarregaFitxa).toHaveBeenCalledWith(expect.objectContaining({ peca: expect.objectContaining({ id: 7 }), colors }))
    acaba()
    await vi.waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    await userEvent.click(punts)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Descarregar fitxa tècnica' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut generar la fitxa tècnica.")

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
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar peça' }))
    expect(ubicacio()).toBe('/entitat/1/vestuari/peces/7/editar')
    expect(estatNavegacio().peca.id).toBe(7)
  })

  it('eliminar, amb confirmació i errors', async () => {
    catalegs()
    vi.mocked(vestuariApi.eliminaPeca)
      .mockRejectedValueOnce(new ApiError(403, 'No pots'))
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce(undefined)
    munta('/entitat/1/vestuari/peces/7', { peca: peca() })
    await userEvent.click(await screen.findByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar peça' }))
    const finestra = screen.getByRole('dialog', { name: 'Vols eliminar «Camisa blanca»?' })
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Més accions' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Eliminar peça' }))
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent('No pots')
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    expect(await within(finestra).findByRole('alert')).toHaveTextContent("No s'ha pogut eliminar la peça.")
    await userEvent.click(within(finestra).getByRole('button', { name: 'Eliminar' }))
    await vi.waitFor(() => expect(ubicacio()).toBe('/entitat/1/vestuari'))
  })

  it('els que no són administradors només poden descarregar la fitxa', async () => {
    noAdmin()
    catalegs()
    munta('/entitat/1/vestuari/peces/7', { peca: peca() })
    await userEvent.click(await screen.findByRole('button', { name: 'Més accions' }))
    expect(screen.queryByRole('menuitem', { name: 'Editar peça' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Eliminar peça' })).toBeNull()
  })

  it('un id dolent, una peça que no hi és, un error, o els catàlegs fallen', async () => {
    catalegs()
    const primer = munta('/entitat/1/vestuari/peces/x')
    expect(await screen.findByText('Aquesta peça no existeix.')).toBeInTheDocument()
    primer.unmount()
    vi.mocked(vestuariApi.peca).mockRejectedValueOnce(new ApiError(404, 'No'))
    const segon = munta()
    expect(await screen.findByText('Aquesta peça no existeix.')).toBeInTheDocument()
    segon.unmount()
    vi.mocked(vestuariApi.peca).mockRejectedValueOnce(new Error('x'))
    const tercer = munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar la peça.")
    tercer.unmount()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(vestuariApi.colors).mockRejectedValue(new Error('x'))
    munta('/entitat/1/vestuari/peces/7', { peca: peca() })
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar la peça.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(vestuariApi.peca).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = munta()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol(peca())
    vi.mocked(vestuariApi.peca).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = munta()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe('EditaPeca', () => {
  const nova = () => muntaPagina(<EditaPeca />, { patro: '/entitat/:id/vestuari/peces/nova', ruta: '/entitat/1/vestuari/peces/nova' })
  const edita = (estat?: unknown, ruta = '/entitat/1/vestuari/peces/7/editar') =>
    muntaPagina(<EditaPeca />, { patro: '/entitat/:id/vestuari/peces/:pecaId/editar', ruta, estat })
  const guarda = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

  it('insereix una peça i va al detall (amb l\'avís si la foto falla)', async () => {
    catalegs()
    vi.mocked(vestuariApi.creaPeca).mockResolvedValue({ ...peca({ id: 9 }), avis: 'Sense foto' })
    nova()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    await userEvent.type(await screen.findByLabelText('Nom de la peça'), 'Faldilla')
    expect(screen.getByRole('heading', { name: 'Dades de la peça' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/vestuari')
    // Sense tipus triat no es desa
    await guarda()
    expect(vestuariApi.creaPeca).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('combobox', { name: 'Tipus de peça' }))
    await userEvent.click(screen.getByRole('option', { name: 'Camisa' }))
    await userEvent.type(screen.getByLabelText('Talla'), 'S')
    await guarda()
    expect(ubicacio()).toBe('/entitat/1/vestuari/peces/9')
    expect(estatNavegacio()).toMatchObject({ avis: 'Sense foto', peca: { id: 9 } })
    expect(vestuariApi.creaPeca).toHaveBeenCalledWith(
      1,
      { nom: 'Faldilla', descripcio: '', tipusId: 1, valors: [{ atributId: 11, valor: 'S' }] },
      null
    )
  })

  it('edita la peça que passa el detall; els errors en desar', async () => {
    catalegs()
    vi.mocked(vestuariApi.editaPeca)
      .mockRejectedValueOnce(new ApiError(400, 'Nom repetit'))
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce(peca())
    edita({ peca: peca({ descripcio: null }) })
    expect(await screen.findByLabelText('Nom de la peça')).toHaveValue('Camisa blanca')
    expect(vestuariApi.peca).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/vestuari/peces/7')
    await guarda()
    expect(await screen.findByRole('alert')).toHaveTextContent('Nom repetit')
    await guarda()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut guardar la peça.")
    await guarda()
    expect(ubicacio()).toBe('/entitat/1/vestuari/peces/7')
    expect(vestuariApi.editaPeca).toHaveBeenLastCalledWith(1, 7, expect.objectContaining({ tipusId: 1 }), null)
  })

  it("demana la peça si no l'han passada; id dolent o error", async () => {
    catalegs()
    vi.mocked(vestuariApi.peca).mockResolvedValueOnce(peca())
    const primer = edita()
    expect(await screen.findByLabelText('Nom de la peça')).toHaveValue('Camisa blanca')
    primer.unmount()
    const segon = edita(undefined, '/entitat/1/vestuari/peces/x/editar')
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar la peça.")
    segon.unmount()
    vi.mocked(vestuariApi.peca).mockRejectedValueOnce(new Error('x'))
    edita()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar la peça.")
  })

  it('sense cap tipus de peça, o si els catàlegs fallen', async () => {
    vi.mocked(vestuariApi.tipus).mockResolvedValueOnce([])
    const primer = nova()
    expect(await screen.findByText(/Encara no hi ha cap tipus de peça/)).toBeInTheDocument()
    primer.unmount()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(vestuariApi.tipus).mockRejectedValue(new Error('x'))
    nova()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar el formulari.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(vestuariApi.peca).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    const primer = edita()
    await screen.findByText('Carregant…')
    primer.unmount()
    resol(peca())
    vi.mocked(vestuariApi.peca).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = edita()
    await screen.findByText('Carregant…')
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})

describe('ColorsVestuari', () => {
  const munta = () => muntaPagina(<ColorsVestuari />, { patro: '/entitat/:id/vestuari/colors', ruta: '/entitat/1/vestuari/colors' })
  const guarda = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

  it('canvia el nom i el to, afegeix colors i guarda sense preguntar', async () => {
    vi.mocked(vestuariApi.colors).mockResolvedValue(colors)
    vi.mocked(vestuariApi.desaColors).mockResolvedValue([...colors, { id: 7, nom: 'Vermell', hex: '#FF0000' }])
    munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByLabelText('Nom del color 1')).toHaveValue('Blanc')
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/vestuari/tipus')
    fireEvent.change(screen.getByLabelText('To del color Negre'), { target: { value: '#111111' } })
    expect(principal().getByText('#111111')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Afegir color/ }))
    expect(principal().getByText('#808080')).toBeInTheDocument()
    // Un color sense nom no es pot guardar
    await guarda()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Nom del color 3'), 'Vermell')
    expect(screen.queryByRole('alert')).toBeNull()
    await guarda()
    expect(await screen.findByRole('status')).toHaveTextContent("S'han guardat els colors.")
    expect(vestuariApi.desaColors).toHaveBeenCalledWith(1, [
      { id: 5, nom: 'Blanc', hex: '#FFFFFF' },
      { id: 6, nom: 'Negre', hex: '#111111' },
      { id: null, nom: 'Vermell', hex: '#808080' },
    ])
    // En afegir-ne un altre, l'avís desapareix
    await userEvent.click(screen.getByRole('button', { name: /Afegir color/ }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('treure colors guardats demana confirmació, i els errors en guardar', async () => {
    vi.mocked(vestuariApi.colors).mockResolvedValue(colors)
    vi.mocked(vestuariApi.desaColors)
      .mockRejectedValueOnce(new ApiError(409, 'El fa servir una peça'))
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce([])
    munta()
    await userEvent.click(await screen.findByRole('button', { name: 'Treu el color Blanc' }))
    await guarda()
    const finestra = screen.getByRole('dialog', { name: 'Segur que vols guardar?' })
    expect(within(finestra).getByText("S'esborraran el color «Blanc». Aquesta acció no es pot desfer.")).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Cancel·lar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Treu el color Negre' }))
    expect(screen.getByText('Encara no hi ha cap color.')).toBeInTheDocument()
    await guarda()
    expect(within(finestra).getByText(/els colors «Blanc», «Negre»/)).toBeInTheDocument()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Guardar i esborrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El fa servir una peça')
    await guarda()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Guardar i esborrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut guardar els colors.")
    await guarda()
    await userEvent.click(within(finestra).getByRole('button', { name: 'Guardar i esborrar' }))
    expect(await screen.findByRole('status')).toBeInTheDocument()
  })

  it('una paleta buida, o si no es pot carregar', async () => {
    vi.mocked(vestuariApi.colors).mockResolvedValueOnce([])
    const primer = munta()
    expect(await screen.findByText('Encara no hi ha cap color.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Afegir color/ }))
    expect(screen.getByRole('button', { name: 'Treu el color 1' })).toBeInTheDocument()
    primer.unmount()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(vestuariApi.colors).mockRejectedValue(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut carregar els colors.")
  })
})
