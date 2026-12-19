// Tests del formulari d'un perfil (apps/web/src/components/PerfilForm.tsx): validar, els permisos
// (i el creador, que sempre és administrador), la bombolla d'informació i els atributs de la plantilla.

import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PerfilForm from '@web/components/PerfilForm'
import type { AtributFila, PerfilEsborrany } from '@web/context/CreacioEntitatContext'

const BUIT: PerfilEsborrany = { nom: '', edat: '', genere: '', esInterpret: false, esAdministrador: false, valors: {} }
const atributs: AtributFila[] = [
  { clau: 1, nom: 'Talla', tipus: 'string' },
  { clau: 2, nom: 'Alçada', tipus: 'integer' },
  // Les files sense tipus encara no són atributs
  { clau: 3, nom: 'A mitges', tipus: '' },
]

// Guarda el perfil com faria la pantalla, perquè es pugui escriure al formulari
function Prova(props: Partial<Parameters<typeof PerfilForm>[0]> & { inicial?: Partial<PerfilEsborrany> }) {
  const [perfil, setPerfil] = useState<PerfilEsborrany>({ ...BUIT, ...props.inicial })
  return <PerfilForm atributs={atributs} perfil={perfil} onCanvi={setPerfil} onConfirma={vi.fn()} {...props} />
}

const confirma = () => userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
const alerta = () => screen.getByRole('alert')

describe('PerfilForm', () => {
  it('valida pas a pas i confirma', async () => {
    const onConfirma = vi.fn()
    render(<Prova onConfirma={onConfirma} />)
    expect(screen.queryByLabelText('A mitges')).toBeNull()

    await confirma()
    expect(alerta()).toHaveTextContent('El nom del perfil és obligatori.')
    await userEvent.type(screen.getByLabelText('Nom del perfil'), 'Anna')
    await confirma()
    expect(alerta()).toHaveTextContent("L'edat és obligatòria i ha de ser un número enter.")
    await userEvent.type(screen.getByLabelText('Edat del perfil'), '3x0')
    expect(screen.getByLabelText('Edat del perfil')).toHaveValue('30')
    await confirma()
    expect(alerta()).toHaveTextContent('Cal triar un gènere.')

    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Femení' }))
    await confirma()
    expect(alerta()).toHaveTextContent('Cal triar almenys un tipus de permís.')

    await userEvent.click(screen.getByRole('checkbox', { name: 'Intèrpret' }))
    // L'alçada és un número: un menys sol no ho és
    await userEvent.type(screen.getByLabelText('Alçada'), '-')
    await confirma()
    expect(alerta()).toHaveTextContent('«Alçada» ha de ser un número enter.')
    await userEvent.type(screen.getByLabelText('Alçada'), '1a70')
    expect(screen.getByLabelText('Alçada')).toHaveValue('-170')
    await userEvent.type(screen.getByLabelText('Talla'), 'M')
    await confirma()
    expect(onConfirma).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it("n'hi ha prou de ser administrador", async () => {
    const onConfirma = vi.fn()
    render(<Prova onConfirma={onConfirma} inicial={{ nom: 'Pau', edat: '20', genere: 'masculi' }} />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Administrador' }))
    await confirma()
    expect(onConfirma).toHaveBeenCalled()
  })

  it("el creador sempre és administrador, amb la nota per defecte o una altra", () => {
    const { rerender } = render(<Prova adminObligatori />)
    const admin = screen.getByRole('checkbox', { name: 'Administrador' })
    expect(admin).toBeChecked()
    expect(admin).toBeDisabled()
    expect(screen.getByText("Com a creador de l'entitat, sempre ets administrador.")).toBeInTheDocument()
    rerender(<Prova adminObligatori notaAdmin="És el creador." />)
    expect(screen.getByText('És el creador.')).toBeInTheDocument()
  })

  it("la bombolla d'informació s'obre i es tanca (clic, Escape o sortir-ne)", async () => {
    render(
      <>
        <Prova />
        <button>fora</button>
      </>
    )
    const info = screen.getByRole('button', { name: 'Més informació sobre els permisos' })
    await userEvent.click(info)
    expect(screen.getByRole('note')).toBeInTheDocument()
    await userEvent.click(info)
    expect(screen.queryByRole('note')).toBeNull()

    await userEvent.click(info)
    fireEvent.keyDown(info, { key: 'a' })
    expect(screen.getByRole('note')).toBeInTheDocument()
    fireEvent.keyDown(info, { key: 'Escape' })
    expect(screen.queryByRole('note')).toBeNull()

    await userEvent.click(info)
    // Si el focus va a dins de la mateixa bombolla, no es tanca
    fireEvent.blur(info, { relatedTarget: info })
    expect(screen.getByRole('note')).toBeInTheDocument()
    fireEvent.blur(info, { relatedTarget: screen.getByRole('button', { name: 'fora' }) })
    expect(screen.queryByRole('note')).toBeNull()
  })

  it("l'error del servidor, el text del botó i mentre s'envia", () => {
    const { rerender } = render(<Prova errorServidor="No s'ha pogut desar" textBoto="Guardar" />)
    expect(alerta()).toHaveTextContent("No s'ha pogut desar")
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled()
    rerender(<Prova enviant />)
    expect(screen.getByRole('button', { name: 'Un moment…' })).toBeDisabled()
  })
})
