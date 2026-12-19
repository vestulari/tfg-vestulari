// Tests dels tres passos per crear una entitat (apps/web/src/pages): CreacioEntitat, CreacioPlantillaPerfil
// i CreacioPerfil, que comparteixen l'esborrany de CreacioEntitatLayout. L'entitat es crea a l'últim pas.

import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ApiError } from '@web/adapters/api/ApiClient'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { comprimeix } from '@web/lib/imatges'
import { useUsuari } from '@web/auth/UsuariProvider'
import { CreacioEntitatLayout } from '@web/context/CreacioEntitatContext'
import CreacioEntitat from '@web/pages/CreacioEntitat'
import CreacioPlantillaPerfil from '@web/pages/CreacioPlantillaPerfil'
import CreacioPerfil from '@web/pages/CreacioPerfil'

// Munta els tres passos dins del layout, a la ruta donada, amb una pantalla d'arribada a l'entitat
function munta(ruta = '/entitats/nova') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route element={<CreacioEntitatLayout />}>
          <Route path="/entitats/nova" element={<CreacioEntitat />} />
          <Route path="/entitats/nova/plantilla" element={<CreacioPlantillaPerfil />} />
          <Route path="/entitats/nova/perfil" element={<CreacioPerfil />} />
        </Route>
        <Route path="/entitat/:id" element={<p>dins de l'entitat</p>} />
      </Routes>
    </MemoryRouter>
  )
}

const confirma = () => userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))

// Omple el primer pas i passa al segon
async function primerPas() {
  await userEvent.type(screen.getByLabelText("Nom de l'entitat"), 'Esbart')
  await userEvent.type(screen.getByLabelText('Any (obligatori)'), '1990')
  await confirma()
}

describe("Creació d'una entitat", () => {
  it('els tres passos i, al final, crea l\'entitat amb tot i hi entra', async () => {
    vi.mocked(entitatApi.crea).mockResolvedValue({ id: 7 })
    vi.mocked(comprimeix).mockResolvedValue({ ok: true, fitxer: new File(['c'], 'imatge.webp') })
    munta()
    expect(screen.getByRole('heading', { name: 'Creant una entitat…' })).toBeInTheDocument()
    // Una imatge (TriaImatge obre directament la galeria: no hi ha càmera)
    await userEvent.upload(document.querySelector<HTMLInputElement>('input[type=file]')!, new File(['x'], 'foto.png', { type: 'image/png' }))
    await screen.findByRole('img', { name: "Imatge de l'entitat" })
    await userEvent.type(screen.getByLabelText('Mes'), '5')
    await userEvent.type(screen.getByLabelText("Descripció de l'entitat"), '  Hola  ')
    await primerPas()

    // Plantilla: la fila buida que ja hi ha, i una altra
    expect(await screen.findByRole('heading', { name: 'Crea la plantilla de perfil' })).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: "Nom de l'atribut" }), 'Talla')
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Text' }))
    await userEvent.click(screen.getByRole('button', { name: 'Afegir atribut nou' }))
    await confirma()

    // Perfil: proposa el nom de l'usuari
    expect(await screen.findByRole('heading', { name: 'Crea el teu perfil' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nom del perfil')).toHaveValue('Marc')
    await userEvent.type(screen.getByLabelText('Edat del perfil'), '30')
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Masculí' }))
    await userEvent.type(screen.getByLabelText('Talla'), ' M ')
    await confirma()

    expect(await screen.findByText("dins de l'entitat")).toBeInTheDocument()
    expect(entitatApi.crea).toHaveBeenCalledWith(
      {
        nom: 'Esbart',
        descripcio: 'Hola',
        anyCreacio: 1990,
        mesCreacio: 5,
        diaCreacio: null,
        atributs: [{ nom: 'Talla', tipus: 'string' }],
        perfil: { nom: 'Marc', edat: 30, genere: 'masculi', esInterpret: false, valors: [{ atribut: 'Talla', valor: 'M' }] },
      },
      expect.objectContaining({ name: 'imatge.webp' })
    )
  })

  it('sense imatge ni valors, envia null i cap valor; amb el dia, també', async () => {
    vi.mocked(entitatApi.crea).mockResolvedValue({ id: 7 })
    munta()
    await userEvent.type(screen.getByLabelText('Dia'), '3')
    await userEvent.type(screen.getByLabelText('Mes'), '5')
    await primerPas()
    await screen.findByRole('heading', { name: 'Crea la plantilla de perfil' })
    await userEvent.type(screen.getByRole('textbox', { name: "Nom de l'atribut" }), 'Talla')
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Text' }))
    await confirma()
    await userEvent.type(await screen.findByLabelText('Edat del perfil'), '30')
    await userEvent.click(screen.getAllByRole('combobox')[0])
    await userEvent.click(screen.getByRole('option', { name: 'Femení' }))
    await confirma()
    await screen.findByText("dins de l'entitat")
    const [dades, imatge] = vi.mocked(entitatApi.crea).mock.calls[0]
    expect(imatge).toBeNull()
    expect(dades).toMatchObject({ diaCreacio: 3, mesCreacio: 5, perfil: { valors: [] } })
  })

  it("si la creació falla, ho diu i es pot tornar a provar", async () => {
    vi.mocked(entitatApi.crea).mockRejectedValueOnce(new ApiError(400, 'Dades no vàlides')).mockRejectedValueOnce(new Error('x'))
    munta()
    await primerPas()
    await confirma()
    await userEvent.type(await screen.findByLabelText('Edat del perfil'), '30')
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Altres' }))
    await confirma()
    expect(await screen.findByRole('alert')).toHaveTextContent('Dades no vàlides')
    await confirma()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut crear l'entitat.")
  })

  it("els valors d'un atribut que canvia de tipus o s'esborra es perden", async () => {
    vi.mocked(entitatApi.crea).mockResolvedValue({ id: 7 })
    munta()
    await primerPas()
    await userEvent.type(await screen.findByRole('textbox', { name: "Nom de l'atribut" }), 'Talla')
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Text' }))
    await confirma()
    await userEvent.type(await screen.findByLabelText('Talla'), 'M')
    // Torna a la plantilla i canvia el tipus: el valor ja no serveix
    await userEvent.click(screen.getByRole('link', { name: 'Torna enrere' }))
    await userEvent.click(await screen.findByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Número' }))
    await confirma()
    expect(await screen.findByLabelText('Talla')).toHaveValue('')
  })

  it("si s'arriba als passos 2 o 3 sense el primer, torna al principi", async () => {
    const { unmount } = munta('/entitats/nova/plantilla')
    expect(await screen.findByRole('heading', { name: 'Creant una entitat…' })).toBeInTheDocument()
    unmount()
    munta('/entitats/nova/perfil')
    expect(await screen.findByRole('heading', { name: 'Creant una entitat…' })).toBeInTheDocument()
  })

  it("no trepitja el nom del perfil ja escrit, i sense usuari no en proposa cap", async () => {
    munta()
    await primerPas()
    await confirma()
    await userEvent.clear(await screen.findByLabelText('Nom del perfil'))
    await userEvent.type(screen.getByLabelText('Nom del perfil'), 'Jo')
    await userEvent.click(screen.getByRole('link', { name: 'Torna enrere' }))
    await confirma()
    expect(await screen.findByLabelText('Nom del perfil')).toHaveValue('Jo')
  })

  it('mentre carrega l\'usuari, el nom del perfil queda buit', async () => {
    vi.mocked(useUsuari).mockReturnValue({ usuari: null } as never)
    munta()
    await primerPas()
    await confirma()
    expect(await screen.findByLabelText('Nom del perfil')).toHaveValue('')
  })
})
