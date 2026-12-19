// Tests del desplegable propi (apps/web/src/components/Desplegable.tsx): triar amb el ratolí i amb
// el teclat, l'opció d'acció ("Afegir color"), els colors i tancar-lo.

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Desplegable from '@web/components/Desplegable'

const opcions = [
  { valor: 'a', etiqueta: 'Blanc', color: '#FFFFFF' },
  { valor: 'b', etiqueta: 'Negre', color: '#000000' },
  { valor: 'c', etiqueta: 'Gris' },
]
const boto = () => screen.getByRole('combobox')
const tecla = (key: string) => fireEvent.keyDown(boto(), { key })
const activa = () => document.getElementById(boto().getAttribute('aria-activedescendant')!)!

describe('Desplegable', () => {
  it('sense valor mostra el placeholder; amb valor, la seva etiqueta i el color', () => {
    const { rerender, container } = render(<Desplegable id="d" valor="" opcions={opcions} onCanvi={vi.fn()} />)
    expect(boto()).toHaveTextContent('Escull…')
    expect(container.querySelector('.desplegable__valor--buit')).not.toBeNull()
    rerender(<Desplegable id="d" valor="b" opcions={opcions} onCanvi={vi.fn()} placeholder="Tria" className="extra" />)
    expect(boto()).toHaveTextContent('Negre')
    expect(container.querySelector('.desplegable__mostra')).toHaveStyle({ background: '#000000' })
    expect(container.firstChild).toHaveClass('extra')
  })

  it('amb el ratolí: obre, marca la triada, tria i tanca', async () => {
    const onCanvi = vi.fn()
    render(<Desplegable id="d" valor="b" opcions={opcions} onCanvi={onCanvi} />)
    await userEvent.click(boto())
    expect(boto()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('option', { name: 'Negre' })).toHaveAttribute('aria-selected', 'true')
    expect(activa()).toHaveTextContent('Negre')
    fireEvent.mouseEnter(screen.getByRole('option', { name: 'Gris' }))
    expect(activa()).toHaveTextContent('Gris')
    await userEvent.click(screen.getByRole('option', { name: 'Gris' }))
    expect(onCanvi).toHaveBeenCalledWith('c')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('es tanca tornant a clicar el botó o clicant fora', async () => {
    render(
      <>
        <Desplegable id="d" valor="" opcions={opcions} onCanvi={vi.fn()} />
        <p>fora</p>
      </>
    )
    await userEvent.click(boto())
    await userEvent.click(boto())
    expect(screen.queryByRole('listbox')).toBeNull()
    await userEvent.click(boto())
    // Clicar dins de la llista no la tanca
    fireEvent.mouseDown(screen.getByRole('listbox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    fireEvent.mouseDown(screen.getByText('fora'))
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('amb el teclat: obre amb fletxes, Enter o espai, i es mou en cercle', () => {
    const onCanvi = vi.fn()
    render(<Desplegable id="d" valor="" opcions={opcions} onCanvi={onCanvi} />)
    // Amb la llista tancada, les altres tecles no fan res
    tecla('a')
    expect(screen.queryByRole('listbox')).toBeNull()
    for (const k of ['ArrowDown', 'ArrowUp', 'Enter', ' ']) {
      tecla(k)
      expect(screen.getByRole('listbox')).toBeInTheDocument()
      tecla('Escape')
      expect(screen.queryByRole('listbox')).toBeNull()
    }
    tecla('ArrowDown')
    expect(activa()).toHaveTextContent('Blanc')
    tecla('ArrowUp')
    expect(activa()).toHaveTextContent('Gris')
    tecla('ArrowDown')
    expect(activa()).toHaveTextContent('Blanc')
    tecla('End')
    expect(activa()).toHaveTextContent('Gris')
    tecla('Home')
    tecla('ArrowDown')
    tecla('Enter')
    expect(onCanvi).toHaveBeenCalledWith('b')
    tecla('Enter')
    tecla(' ')
    expect(onCanvi).toHaveBeenLastCalledWith('a')
    tecla('Enter')
    tecla('Tab')
    expect(screen.queryByRole('listbox')).toBeNull()
    // Una tecla que no fa res amb la llista oberta
    tecla('Enter')
    tecla('x')
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it("l'acció surt la primera i no canvia el valor", async () => {
    const onCanvi = vi.fn()
    const onTria = vi.fn()
    render(<Desplegable id="d" valor="a" opcions={opcions} onCanvi={onCanvi} accio={{ etiqueta: 'Afegir color', onTria }} />)
    await userEvent.click(boto())
    const [primera, segona] = screen.getAllByRole('option')
    expect(primera).toHaveTextContent('+Afegir color')
    expect(segona).toHaveTextContent('Blanc')
    // La triada és la segona posició, per l'acció
    expect(activa()).toBe(segona)
    fireEvent.mouseEnter(primera)
    expect(primera).toHaveClass('desplegable__opcio--activa')
    await userEvent.click(primera)
    expect(onTria).toHaveBeenCalled()
    expect(onCanvi).not.toHaveBeenCalled()

    await userEvent.click(boto())
    await userEvent.click(screen.getByRole('option', { name: 'Negre' }))
    expect(onCanvi).toHaveBeenCalledWith('b')
  })

  it('desactivat no s\'obre', async () => {
    render(<Desplegable id="d" valor="a" opcions={opcions} onCanvi={vi.fn()} disabled />)
    expect(boto()).toBeDisabled()
    await userEvent.click(boto())
    expect(screen.queryByRole('listbox')).toBeNull()
  })
})
