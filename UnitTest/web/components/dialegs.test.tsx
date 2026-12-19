// Tests de les finestres senzilles (apps/web/src/components): Confirmacio, DialegTria i LlistatTipusPeca.
// Totes fan servir el <dialog> del navegador: s'obren i es tanquen amb obert, i Escape (cancel) les tanca.

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Confirmacio from '@web/components/Confirmacio'
import DialegTria from '@web/components/DialegTria'
import LlistatTipusPeca from '@web/components/LlistatTipusPeca'

// El <dialog> de la pantalla (encara que estigui tancat)
const dialeg = () => document.querySelector('dialog')!

describe('Confirmacio', () => {
  const props = {
    obert: true,
    titol: 'Eliminar la peça?',
    missatge: 'No es pot desfer.',
    textAccepta: 'Eliminar',
    onAccepta: vi.fn(),
    onCancela: vi.fn(),
  }

  it("s'obre i es tanca segons obert", () => {
    const { rerender } = render(<Confirmacio {...props} obert={false} />)
    expect(dialeg()).not.toHaveAttribute('open')
    rerender(<Confirmacio {...props} />)
    expect(screen.getByRole('dialog', { name: 'Eliminar la peça?' })).toHaveAccessibleDescription('No es pot desfer.')
    rerender(<Confirmacio {...props} obert={false} />)
    expect(dialeg()).not.toHaveAttribute('open')
  })

  it('accepta, cancel·la, i Escape cancel·la', async () => {
    const onAccepta = vi.fn()
    const onCancela = vi.fn()
    render(<Confirmacio {...props} onAccepta={onAccepta} onCancela={onCancela} />)
    await userEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    expect(onAccepta).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel·lar' }))
    fireEvent(dialeg(), new Event('cancel', { cancelable: true }))
    expect(onCancela).toHaveBeenCalledTimes(2)
  })

  it('les perilloses tenen el botó vermell', () => {
    const { rerender } = render(<Confirmacio {...props} />)
    expect(screen.getByRole('button', { name: 'Eliminar' })).toHaveClass('confirmacio__boto--accepta')
    rerender(<Confirmacio {...props} perillosa />)
    expect(screen.getByRole('button', { name: 'Eliminar' })).toHaveClass('confirmacio__boto--perill')
  })

  it("mentre s'envia no es pot fer res, i mostra l'error", () => {
    const onCancela = vi.fn()
    render(<Confirmacio {...props} enviant error="Ha fallat" onCancela={onCancela} />)
    expect(screen.getByRole('button', { name: 'Un moment…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel·lar' })).toBeDisabled()
    fireEvent(dialeg(), new Event('cancel', { cancelable: true }))
    expect(onCancela).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Ha fallat')
  })

  it('un avís només té el botó d\'acceptar', () => {
    render(<Confirmacio {...props} textAccepta="D'acord" nomesAvis />)
    expect(screen.queryByRole('button', { name: 'Cancel·lar' })).toBeNull()
    expect(screen.getByRole('button', { name: "D'acord" })).toBeInTheDocument()
  })
})

describe('DialegTria', () => {
  const opcions = [
    { valor: 1, etiqueta: 'Inici', detall: '3 intèrprets' },
    { valor: 2, etiqueta: 'Final' },
  ]
  const props = { obert: true, titol: 'Afegir escenes', opcions, textBuit: 'No hi ha escenes', onCancela: vi.fn() }

  it("d'un en un: es tria clicant l'opció", async () => {
    const onTria = vi.fn()
    render(<DialegTria {...props} missatge="Tria'n una" onTria={onTria} />)
    expect(screen.getByText("Tria'n una")).toBeInTheDocument()
    expect(screen.getByText('3 intèrprets')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Final' }))
    expect(onTria).toHaveBeenCalledWith([2])
    expect(screen.queryByRole('button', { name: 'Afegir' })).toBeNull()
  })

  it('uns quants: caselles i botó, i en tornar a obrir comença de zero', async () => {
    const onTria = vi.fn()
    const { rerender } = render(<DialegTria {...props} multiple textAccepta="Afegir-les" onTria={onTria} />)
    const afegir = screen.getByRole('button', { name: 'Afegir-les' })
    expect(afegir).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: /Inici/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Final' }))
    await userEvent.click(screen.getByRole('checkbox', { name: /Inici/ }))
    await userEvent.click(afegir)
    expect(onTria).toHaveBeenCalledWith([2])

    rerender(<DialegTria {...props} multiple obert={false} onTria={onTria} />)
    rerender(<DialegTria {...props} multiple onTria={onTria} />)
    expect(screen.getByRole('checkbox', { name: 'Final' })).not.toBeChecked()
  })

  it('sense opcions mostra el text buit; Escape i Cancel·lar cancel·len', async () => {
    const onCancela = vi.fn()
    render(<DialegTria {...props} opcions={[]} multiple onTria={vi.fn()} onCancela={onCancela} />)
    expect(screen.getByText('No hi ha escenes')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Afegir' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel·lar' }))
    fireEvent(dialeg(), new Event('cancel', { cancelable: true }))
    expect(onCancela).toHaveBeenCalledTimes(2)
  })
})

describe('LlistatTipusPeca', () => {
  const tipus = [
    { id: 1, nom: 'Camisa' },
    { id: 2, nom: 'Faldilla' },
  ]

  it('tria un tipus, o cancel·la', async () => {
    const onTria = vi.fn()
    const onCancela = vi.fn()
    const { rerender } = render(<LlistatTipusPeca obert tipus={tipus} onTria={onTria} onCancela={onCancela} />)
    expect(screen.getByRole('dialog', { name: 'A partir de quin tipus?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Faldilla' }))
    expect(onTria).toHaveBeenCalledWith(2)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel·lar' }))
    fireEvent(dialeg(), new Event('cancel', { cancelable: true }))
    expect(onCancela).toHaveBeenCalledTimes(2)
    rerender(<LlistatTipusPeca obert={false} tipus={tipus} onTria={onTria} onCancela={onCancela} />)
    expect(dialeg()).not.toHaveAttribute('open')
  })
})
