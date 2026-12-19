// Tests dels formularis d'atributs (apps/web/src/components): PlantillaPerfilForm i TipusPecaForm.
// Funcionen igual (afegir, treure i validar atributs; els guardats no canvien de tipus i demanen
// confirmació abans de treure'ls), així que comparteixen les proves comunes.

import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PlantillaPerfilForm from '@web/components/PlantillaPerfilForm'
import TipusPecaForm, { atributsPecaOmplerts, type AtributPecaFila } from '@web/components/TipusPecaForm'

type Fila = AtributPecaFila

// Munta un dels dos formularis amb les files donades, guardant-les com faria la pantalla
type Munta = (files: Fila[], extra?: { onConfirma?: () => void; enviant?: boolean; errorServidor?: string }) => void

const muntaPlantilla: Munta = (files, extra = {}) => {
  function Prova() {
    const [atributs, setAtributs] = useState(files)
    return (
      <PlantillaPerfilForm
        mode="edicio"
        atributs={atributs as never}
        onCanvi={setAtributs as never}
        onConfirma={extra.onConfirma ?? vi.fn()}
        enviant={extra.enviant}
        errorServidor={extra.errorServidor}
      />
    )
  }
  render(<Prova />)
}

const muntaTipus: Munta = (files, extra = {}) => {
  function Prova() {
    const [atributs, setAtributs] = useState(files)
    const [nom, setNom] = useState('Camisa')
    return (
      <TipusPecaForm
        nom={nom}
        onCanviNom={setNom}
        atributs={atributs}
        onCanvi={setAtributs}
        onConfirma={extra.onConfirma ?? vi.fn()}
        textBoto="Confirmar"
        enviant={extra.enviant}
        errorServidor={extra.errorServidor}
      />
    )
  }
  render(<Prova />)
}

const noms = () => screen.queryAllByRole('textbox', { name: "Nom de l'atribut" })
const confirma = () => userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
const guardat: Fila = { clau: 1, id: 10, nom: 'Talla', tipus: 'string' }

describe.each([
  ['PlantillaPerfilForm', muntaPlantilla],
  ['TipusPecaForm', muntaTipus],
])('%s', (_nom, munta) => {
  it('afegeix files buides i treu les noves sense preguntar', async () => {
    munta([guardat])
    await userEvent.click(screen.getByRole('button', { name: 'Afegir atribut nou' }))
    expect(noms()).toHaveLength(2)
    expect(noms()[1]).toHaveValue('')
    await userEvent.click(screen.getByRole('button', { name: "Elimina l'atribut 2" }))
    expect(noms()).toHaveLength(1)
    expect(document.querySelector('dialog')).not.toHaveAttribute('open')
  })

  it('amb una llista buida, la primera fila té la clau 1', async () => {
    munta([])
    await userEvent.click(screen.getByRole('button', { name: 'Afegir atribut nou' }))
    expect(screen.getByRole('textbox', { name: "Nom de l'atribut" })).toHaveAttribute('id', expect.stringMatching(/-1$/))
  })

  it('els guardats no canvien de tipus i, abans de treure\'ls, pregunta', async () => {
    munta([guardat])
    expect(screen.getByRole('combobox')).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: "Elimina l'atribut 1" }))
    const dialeg = screen.getByRole('dialog', { name: 'Vols treure «Talla»?' })
    await userEvent.click(within(dialeg).getByRole('button', { name: 'Cancel·lar' }))
    expect(noms()).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: "Elimina l'atribut 1" }))
    await userEvent.click(screen.getByRole('button', { name: "Treure l'atribut" }))
    expect(noms()).toHaveLength(0)
  })

  it("valida (ignorant les files buides) i confirma", async () => {
    const onConfirma = vi.fn()
    munta([guardat, { clau: 2, nom: '', tipus: '' }, { clau: 3, nom: 'Color', tipus: '' }], { onConfirma })
    await confirma()
    // La fila 3 té nom però no tipus
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(onConfirma).not.toHaveBeenCalled()

    await userEvent.click(screen.getAllByRole('combobox')[2])
    await userEvent.click(screen.getByRole('option', { name: 'Text' }))
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.type(noms()[2], 's')
    await confirma()
    expect(onConfirma).toHaveBeenCalledTimes(1)

    // Treure una fila també treu l'error
    await userEvent.clear(noms()[0])
    await confirma()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: "Elimina l'atribut 2" }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it("no deixa passar del màxim d'atributs", () => {
    munta(Array.from({ length: 20 }, (_, i) => ({ clau: i + 1, nom: `A${i}`, tipus: 'string' as const })))
    expect(screen.getByRole('button', { name: 'Afegir atribut nou' })).toBeDisabled()
  })

  it("l'error del servidor i mentre s'envia", () => {
    munta([], { errorServidor: 'Ha fallat', enviant: true })
    expect(screen.getByRole('alert')).toHaveTextContent('Ha fallat')
    expect(screen.getByRole('button', { name: 'Un moment…' })).toBeDisabled()
  })
})

describe('PlantillaPerfilForm', () => {
  it('en crear-la explica què són els perfils; en editar-la, avisa dels canvis', () => {
    const props = { atributs: [], onCanvi: vi.fn(), onConfirma: vi.fn() }
    const { rerender } = render(<PlantillaPerfilForm mode="creacio" {...props} />)
    expect(screen.getByText(/Els perfils bàsics només tenen nom, edat i gènere/)).toBeInTheDocument()
    expect(screen.queryByRole('note')).toBeNull()
    expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Nom', 'Edat', 'Gènere'])
    rerender(<PlantillaPerfilForm mode="edicio" {...props} />)
    expect(screen.getByRole('note')).toHaveTextContent("Els canvis afecten tots els perfils de l'entitat")
  })

  it("el botó diu Confirmar si no se'n diu cap altre", () => {
    render(<PlantillaPerfilForm mode="creacio" atributs={[]} onCanvi={vi.fn()} onConfirma={vi.fn()} textBoto="Guardar" />)
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()
  })

  it('els atributs de perfil només poden ser de text o número', async () => {
    muntaPlantilla([{ clau: 1, nom: 'A', tipus: '' }])
    await userEvent.click(screen.getByRole('combobox'))
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Text', 'Número'])
  })
})

describe('TipusPecaForm', () => {
  it('valida el nom del tipus, i els atributs poden ser de color', async () => {
    muntaTipus([{ clau: 1, nom: 'To', tipus: '' }])
    await userEvent.clear(screen.getByRole('textbox', { name: 'Nom del tipus de peça' }))
    await confirma()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'Nom del tipus de peça' }), 'Faldilla')
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.click(screen.getByRole('combobox'))
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Text', 'Número', 'Color'])
  })

  it('atributsPecaOmplerts ignora les files buides del tot', () => {
    expect(
      atributsPecaOmplerts([
        { clau: 1, nom: ' ', tipus: '' },
        { clau: 2, nom: '', tipus: 'color' },
      ]).map((f) => f.clau)
    ).toEqual([2])
  })
})
