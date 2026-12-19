// Tests de la configuració d'una entitat (apps/web/src/pages/ConfiguracioEntitat.tsx): cada rol hi veu
// el que pot fer (desar les dades, passar el rol de creador, eliminar-la o sortir-ne), sempre confirmant-ho.

import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '@web/adapters/api/ApiClient'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import ConfiguracioEntitat from '@web/pages/ConfiguracioEntitat'
import { entitatDe, muntaPagina, ubicacio } from './ajudes'

const administradors = [
  { perfilId: 20, perfilNom: 'Anna', usuariNom: 'anna99' },
  { perfilId: 21, perfilNom: 'Pau', usuariNom: 'pau' },
]

// Munta la configuració, vista per un perfil amb els permisos donats
async function munta(permisos: Parameters<typeof entitatDe>[0] = {}, dades: Parameters<typeof entitatDe>[1] = {}) {
  vi.mocked(entitatApi.detall).mockResolvedValue(entitatDe(permisos, dades))
  muntaPagina(<ConfiguracioEntitat />, { patro: '/entitat/:id/configuracio', ruta: '/entitat/1/configuracio' })
  await screen.findByRole('heading', { name: 'Configuració' })
}
const dialeg = () => screen.getByRole('dialog')
const accepta = (nom: string) => userEvent.click(within(dialeg()).getByRole('button', { name: nom }))

describe('ConfiguracioEntitat', () => {
  it("un membre que no és administrador només pot sortir-ne", async () => {
    vi.mocked(entitatApi.surt).mockResolvedValue(undefined)
    await munta({ esAdministrador: false })
    expect(screen.queryByRole('heading', { name: "Dades de l'entitat" })).toBeNull()
    expect(screen.getByRole('heading', { name: 'La meva participació' })).toBeInTheDocument()
    expect(entitatApi.administradors).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: "Sortir de l'entitat" }))
    expect(dialeg()).toHaveAccessibleName('Vols sortir de «Esbart»?')
    await accepta("Sortir de l'entitat")
    expect(entitatApi.surt).toHaveBeenCalledWith(1)
    expect(ubicacio()).toBe('/inici')
  })

  it("un administrador desa les dades, confirmant-ho; si no ha canviat res, ho diu", async () => {
    vi.mocked(entitatApi.edita).mockImplementation(async (_id, d) => ({ ...entitatDe(), nom: d.nom, descripcio: d.descripcio }))
    await munta()
    expect(screen.getByLabelText("Nom de l'entitat")).toHaveValue('Esbart')
    expect(screen.getByLabelText('Mes')).toHaveValue('5')
    await userEvent.click(screen.getByRole('button', { name: 'Desar canvis' }))
    expect(screen.getByRole('alert')).toHaveTextContent('No has canviat res.')

    await userEvent.type(screen.getByLabelText("Nom de l'entitat"), ' Ègara')
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Desar canvis' }))
    expect(dialeg()).toHaveAccessibleName('Vols desar els canvis?')
    // Es pot cancel·lar
    await userEvent.click(within(dialeg()).getByRole('button', { name: 'Cancel·lar' }))
    expect(entitatApi.edita).not.toHaveBeenCalled()

    await userEvent.click(screen.getAllByRole('button', { name: 'Desar canvis' })[0])
    await accepta('Desar canvis')
    expect(await screen.findByRole('status')).toHaveTextContent("S'han desat els canvis.")
    expect(entitatApi.edita).toHaveBeenCalledWith(
      1,
      { nom: 'Esbart Ègara', descripcio: 'Un esbart', anyCreacio: 1990, mesCreacio: 5, diaCreacio: null },
      null
    )
    // La capçalera ja mostra el nom nou
    expect(screen.getByRole('heading', { level: 1, name: /Esbart Ègara/ })).toBeInTheDocument()
  })

  it("si la imatge no es puja, avisa i la deixa triada", async () => {
    const { comprimeix } = await import('@web/lib/imatges')
    vi.mocked(comprimeix).mockResolvedValue({ ok: true, fitxer: new File(['c'], 'imatge.webp') })
    vi.mocked(entitatApi.edita).mockResolvedValue({ ...entitatDe(), avis: 'La imatge no s\'ha pogut pujar.' })
    await munta({}, { descripcio: null, mesCreacio: null })
    expect(screen.getByLabelText("Descripció de l'entitat")).toHaveValue('')
    expect(screen.getByLabelText('Mes')).toHaveValue('')
    await userEvent.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, new File(['x'], 'f.png', { type: 'image/png' }))
    await screen.findByRole('img', { name: "Imatge de l'entitat" })
    await userEvent.click(screen.getByRole('button', { name: 'Desar canvis' }))
    await accepta('Desar canvis')
    expect(await screen.findByRole('status')).toHaveTextContent("La imatge no s'ha pogut pujar.")
    expect(screen.getByRole('img', { name: "Imatge de l'entitat" })).toBeInTheDocument()
  })

  it("si l'acció falla, ho diu a la finestra", async () => {
    vi.mocked(entitatApi.edita).mockRejectedValueOnce(new ApiError(400, 'Nom repetit')).mockRejectedValueOnce(new Error('x'))
    await munta({}, { diaCreacio: 3 })
    expect(screen.getByLabelText('Dia')).toHaveValue('3')
    await userEvent.type(screen.getByLabelText("Nom de l'entitat"), '2')
    await userEvent.click(screen.getByRole('button', { name: 'Desar canvis' }))
    await accepta('Desar canvis')
    expect(await within(dialeg()).findByRole('alert')).toHaveTextContent('Nom repetit')
    await accepta('Desar canvis')
    expect(await within(dialeg()).findByRole('alert')).toHaveTextContent("No s'ha pogut fer l'acció. Torna-ho a provar.")
  })

  it('el creador no pot sortir, però pot passar el rol a un altre administrador', async () => {
    let arriben: (v: unknown) => void = () => {}
    vi.mocked(entitatApi.administradors).mockReturnValue(new Promise((r) => (arriben = r)) as never)
    vi.mocked(entitatApi.passaCreador).mockResolvedValue(undefined)
    await munta({ esCreador: true })
    expect(screen.getByRole('heading', { name: 'Zona perillosa' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "Sortir de l'entitat" })).toBeDisabled()
    expect(screen.getByText('Carregant els administradors…')).toBeInTheDocument()
    arriben(administradors)

    const passa = await screen.findByRole('button', { name: 'Passar el rol' })
    expect(passa).toBeDisabled()
    await userEvent.click(screen.getByRole('combobox', { name: '' }))
    await userEvent.click(screen.getByRole('option', { name: 'Pau (pau)' }))
    await userEvent.click(passa)
    expect(within(dialeg()).getByText(/Pau \(pau\) passarà a ser el creador de «Esbart»/)).toBeInTheDocument()
    await accepta('Passar el rol')
    expect(await screen.findByRole('status')).toHaveTextContent("Ara Pau (pau) és el creador de l'entitat.")
    expect(entitatApi.passaCreador).toHaveBeenCalledWith(1, 21)
    // Ja no és el creador: pot sortir
    expect(screen.getByRole('button', { name: "Sortir de l'entitat" })).toBeEnabled()
  })

  it('sense altres administradors (o si no es poden carregar), ho explica', async () => {
    vi.mocked(entitatApi.administradors).mockRejectedValue(new Error('x'))
    await munta({ esCreador: true })
    expect(await screen.findByText(/No hi ha cap altre administrador/)).toBeInTheDocument()
  })

  it("el creador pot eliminar l'entitat", async () => {
    vi.mocked(entitatApi.administradors).mockResolvedValue([])
    vi.mocked(entitatApi.elimina).mockResolvedValue(undefined)
    await munta({ esCreador: true })
    await userEvent.click(screen.getByRole('button', { name: "Eliminar l'entitat" }))
    expect(dialeg()).toHaveAccessibleName('Vols eliminar «Esbart»?')
    await accepta("Eliminar l'entitat")
    expect(entitatApi.elimina).toHaveBeenCalledWith(1)
    expect(ubicacio()).toBe('/inici')
  })

  it('si es marxa abans de tenir els administradors, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    vi.mocked(entitatApi.administradors).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    vi.mocked(entitatApi.detall).mockResolvedValue(entitatDe({ esCreador: true }))
    const { unmount } = muntaPagina(<ConfiguracioEntitat />, { patro: '/entitat/:id/configuracio', ruta: '/entitat/1/configuracio' })
    await screen.findByRole('heading', { name: 'Configuració' })
    unmount()
    resol(administradors)

    let falla: (e: unknown) => void = () => {}
    vi.mocked(entitatApi.administradors).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    const segon = muntaPagina(<ConfiguracioEntitat />, { patro: '/entitat/:id/configuracio', ruta: '/entitat/1/configuracio' })
    await screen.findByRole('heading', { name: 'Configuració' })
    segon.unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})
