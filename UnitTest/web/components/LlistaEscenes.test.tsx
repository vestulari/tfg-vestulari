// Tests de la llista editable d'escenes (apps/web/src/components/LlistaEscenes.tsx): canviar noms,
// afegir i treure escenes, i ordenar-les arrossegant (ratolí o dit) o amb les fletxes del teclat.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ESCENES_MAX } from '@tfg-vestulari/shared'
import LlistaEscenes, { type FilaEscena } from '@web/components/LlistaEscenes'

const INICIALS: FilaEscena[] = [
  { clau: 1, id: 101, nom: 'Inici' },
  { clau: 2, nom: '' },
  { clau: 3, nom: 'Final' },
]

// Guarda les escenes com faria la pantalla
function Prova({ inicials = INICIALS }: { inicials?: FilaEscena[] }) {
  const [escenes, setEscenes] = useState(inicials)
  return <LlistaEscenes escenes={escenes} onCanvi={setEscenes} />
}

// L'ordre de les escenes a la pantalla, pel valor del nom
const ordre = () => screen.getAllByRole('textbox').map((i) => (i as HTMLInputElement).value)
const nansa = (nom: string) => screen.getByRole('button', { name: new RegExp(`^Mou l'escena ${nom}\\.`) })
const anunci = () => screen.getByRole('status')

// Cada fila fa 40 px d'alt, una sota l'altra: la meitat de la fila i és a 40·i + 20
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const i = Array.from(this.parentElement?.children ?? []).indexOf(this)
    return { top: i * 40, height: 40 } as DOMRect
  })
})

describe('LlistaEscenes', () => {
  it('sense escenes ho diu', () => {
    render(<Prova inicials={[]} />)
    expect(screen.getByText('Encara no hi ha cap escena.')).toBeInTheDocument()
  })

  it('canvia el nom, i afegeix escenes buides amb el focus al nom', async () => {
    render(<Prova />)
    await userEvent.type(screen.getByRole('textbox', { name: "Nom de l'escena 2" }), 'Mig')
    expect(ordre()).toEqual(['Inici', 'Mig', 'Final'])
    await userEvent.click(screen.getByRole('button', { name: 'Crear nova escena' }))
    expect(ordre()).toEqual(['Inici', 'Mig', 'Final', ''])
    expect(screen.getByRole('textbox', { name: "Nom de l'escena 4" })).toHaveFocus()
  })

  it('amb una llista buida, la primera escena té la clau 1', async () => {
    render(<Prova inicials={[]} />)
    await userEvent.click(screen.getByRole('button', { name: 'Crear nova escena' }))
    expect(ordre()).toEqual([''])
  })

  it("no deixa passar del màxim d'escenes", () => {
    render(<Prova inicials={Array.from({ length: ESCENES_MAX }, (_, i) => ({ clau: i + 1, nom: `E${i}` }))} />)
    expect(screen.getByRole('button', { name: 'Crear nova escena' })).toBeDisabled()
  })

  it('les noves es treuen directament; les guardades pregunten', async () => {
    render(<Prova />)
    // La de la posició 2 no té nom: les etiquetes fan servir el número
    await userEvent.click(screen.getByRole('button', { name: "Esborra l'escena 2" }))
    expect(ordre()).toEqual(['Inici', 'Final'])

    await userEvent.click(screen.getByRole('button', { name: "Esborra l'escena Inici" }))
    const dialeg = screen.getByRole('dialog', { name: "Vols esborrar l'escena «Inici»?" })
    await userEvent.click(within(dialeg).getByRole('button', { name: 'Cancel·lar' }))
    expect(ordre()).toEqual(['Inici', 'Final'])
    await userEvent.click(screen.getByRole('button', { name: "Esborra l'escena Inici" }))
    await userEvent.click(screen.getByRole('button', { name: "Esborrar l'escena" }))
    expect(ordre()).toEqual(['Final'])
  })

  it('amb el teclat: les fletxes mouen l\'escena, ho anuncien i mantenen el focus', () => {
    render(<Prova />)
    fireEvent.keyDown(nansa('Inici'), { key: 'ArrowDown' })
    expect(ordre()).toEqual(['', 'Inici', 'Final'])
    expect(anunci()).toHaveTextContent('Inici, posició 2 de 3')
    expect(nansa('Inici')).toHaveFocus()

    fireEvent.keyDown(nansa('1'), { key: 'ArrowDown' })
    expect(anunci()).toHaveTextContent('Escena sense nom, posició 2 de 3')
    fireEvent.keyDown(nansa('Inici'), { key: 'ArrowUp' })
    expect(ordre()).toEqual(['Inici', '', 'Final'])

    // Als extrems, o amb una altra tecla, no passa res
    fireEvent.keyDown(nansa('Inici'), { key: 'ArrowUp' })
    fireEvent.keyDown(nansa('Final'), { key: 'ArrowDown' })
    fireEvent.keyDown(nansa('Final'), { key: 'Enter' })
    expect(ordre()).toEqual(['Inici', '', 'Final'])
  })

  it('arrossegant cap avall i cap amunt, i en deixar-la anar ho anuncia', () => {
    render(<Prova />)
    fireEvent.pointerDown(nansa('Inici'), { button: 0 })
    expect(screen.getAllByRole('listitem')[0]).toHaveClass('escenes__fila--arrossegant')

    // Encara no passa de la meitat de la segona escena (60): no es mou
    fireEvent.pointerMove(window, { clientY: 50 })
    expect(ordre()).toEqual(['Inici', '', 'Final'])
    // Passa de la meitat de la tercera (100): va al final
    fireEvent.pointerMove(window, { clientY: 110 })
    expect(ordre()).toEqual(['', 'Final', 'Inici'])
    fireEvent.pointerUp(window)
    expect(anunci()).toHaveTextContent('Inici, posició 3 de 3')
    expect(screen.getAllByRole('listitem')[2]).not.toHaveClass('escenes__fila--arrossegant')

    // Un cop deixada anar, moure el punter ja no fa res
    fireEvent.pointerMove(window, { clientY: 0 })
    expect(ordre()).toEqual(['', 'Final', 'Inici'])

    fireEvent.pointerDown(nansa('Inici'), { button: 0 })
    fireEvent.pointerMove(window, { clientY: 5 })
    expect(ordre()).toEqual(['Inici', '', 'Final'])
    fireEvent.pointerCancel(window)
    expect(anunci()).toHaveTextContent('Inici, posició 1 de 3')
  })

  it('amb el botó dret no arrossega', () => {
    render(<Prova />)
    fireEvent.pointerDown(nansa('Inici'), { button: 2 })
    fireEvent.pointerMove(window, { clientY: 110 })
    expect(ordre()).toEqual(['Inici', '', 'Final'])
  })
})
