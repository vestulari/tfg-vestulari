// Tests de l'escenari d'una escena (apps/web/src/components/Escenari.tsx): posar, moure i treure persones
// arrossegant-les (amb els esdeveniments del punter simulats), amb un clic i amb el teclat.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { PosicioEscenariDto } from '@tfg-vestulari/shared'
import Escenari from '@web/components/Escenari'

// Una posició sense vestuari (o amb el figurí que es doni)
const pos = (perfilId: number, x: number, y: number, figuri: Partial<PosicioEscenariDto> = {}): PosicioEscenariDto => ({
  perfilId,
  x,
  y,
  peces: [],
  descripcio: '',
  ...figuri,
})

const persones = [
  { perfilId: 1, nom: 'Laia' },
  { perfilId: 2, nom: 'Lioba' },
  { perfilId: 3, nom: 'Júlia' },
]

// L'escenari fa 1000 x 500 píxels a la cantonada de la pantalla: una x de la pantalla és la mateixa x de
// les coordenades, i una y de la pantalla és la meitat. Cada persona hi fa 100 x 100 píxels.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains('escenari__taula')) {
      return { left: 0, top: 0, width: 1000, height: 500, right: 1000, bottom: 500 } as DOMRect
    }
    if (this.classList.contains('escenari__fitxa')) {
      const left = parseFloat(this.style.left) * 10
      const top = parseFloat(this.style.top) * 5
      return { left, top, width: 100, height: 100, right: left + 100, bottom: top + 100 } as DOMRect
    }
    return { left: 1200, top: 0, width: 100, height: 100, right: 1300, bottom: 100 } as DOMRect
  })
})

// L'escenari amb les posicions guardades a l'estat, com a la pantalla. Amb seleccio, clicar una persona la
// selecciona i al costat surt un panell amb el seu nom.
function Prova({
  inicials = [],
  editable = true,
  seleccio = false,
}: {
  inicials?: PosicioEscenariDto[]
  editable?: boolean
  seleccio?: boolean
}) {
  const [posicions, setPosicions] = useState(inicials)
  const [seleccionat, setSeleccionat] = useState<number | null>(null)
  return (
    <>
      <Escenari
        persones={persones}
        posicions={posicions}
        editable={editable}
        onCanvi={setPosicions}
        {...(seleccio && {
          seleccionat,
          onSelecciona: setSeleccionat,
          panell: <div>Panell de {persones.find((p) => p.perfilId === seleccionat)?.nom}</div>,
        })}
      />
      <div data-testid="posicions">{JSON.stringify([...posicions].sort((a, b) => a.perfilId - b.perfilId))}</div>
    </>
  )
}

const posicions = () => JSON.parse(screen.getByTestId('posicions').textContent!)
const deLaLlista = (nom: string) => screen.getAllByRole('button', { name: nom }).find((b) => b.classList.contains('escenari__persona'))!
const aLEscenari = (nom: string) => screen.getAllByRole('button', { name: nom }).find((b) => b.classList.contains('escenari__fitxa'))!
const anunci = () => screen.getByRole('status')

// Arrossega des d'un element fins a un punt de la pantalla, passant pel mig
function arrossega(el: HTMLElement, de: [number, number], a: [number, number]) {
  fireEvent.pointerDown(el, { button: 0, clientX: de[0], clientY: de[1] })
  fireEvent.pointerMove(window, { clientX: (de[0] + a[0]) / 2, clientY: (de[1] + a[1]) / 2 })
  fireEvent.pointerMove(window, { clientX: a[0], clientY: a[1] })
  fireEvent.pointerUp(window, { clientX: a[0], clientY: a[1] })
}

describe('Escenari', () => {
  it("només per mirar: només l'escenari i el públic, sense la llista ni botons", () => {
    render(<Prova editable={false} inicials={[pos(2, 200, 500), pos(9, 800, 500)]} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByRole('group', { name: 'Escenari (el públic és a baix)' })).toHaveTextContent('Lioba')
    // Una persona que ja no actua no es mostra
    expect(screen.getByRole('group', { name: /Escenari/ }).children).toHaveLength(1)
    expect(screen.getByText('Públic')).toBeInTheDocument()
    // Qui actua però no surt a l'escena no es veu enlloc
    expect(screen.queryByText('Persones que hi participen')).toBeNull()
    expect(screen.queryByText('Laia')).toBeNull()
    expect(screen.queryByText(/Arrossega/)).toBeNull()
    expect(screen.queryByText(/Encara no hi ha ningú/)).toBeNull()
  })

  it("només per mirar i sense ningú, ho diu; editable i sense persones a l'actuació, diu què cal fer", () => {
    const { rerender } = render(<Escenari persones={persones} posicions={[]} editable={false} />)
    expect(screen.getByText("Encara no hi ha ningú a l'escenari d'aquesta escena.")).toBeInTheDocument()
    rerender(<Escenari persones={[]} posicions={[]} editable />)
    expect(screen.getByText("Encara no actua ningú en aquesta actuació. Afegeix-hi persones des de l'actuació.")).toBeInTheDocument()
  })

  it('un clic a la llista posa la persona al lloc lliure més a prop del centre', async () => {
    render(<Prova />)
    await userEvent.click(deLaLlista('Laia'))
    expect(posicions()).toEqual([pos(1, 450, 500)])
    expect(anunci()).toHaveTextContent("Laia és a l'escenari.")
    expect(aLEscenari('Laia')).toHaveFocus()
    expect(deLaLlista('Laia')).toBeDisabled()
    await userEvent.click(deLaLlista('Lioba'))
    expect(posicions()[1]).toEqual(pos(2, 550, 500))
  })

  it("si l'escenari és ple, ho diu", async () => {
    const ple: PosicioEscenariDto[] = []
    for (let y = 100; y <= 900; y += 200) for (let x = 50; x <= 950; x += 100) ple.push(pos(100 + ple.length, x, y))
    render(<Prova inicials={ple} />)
    await userEvent.click(deLaLlista('Laia'))
    expect(anunci()).toHaveTextContent("L'escenari és ple: no hi cap ningú més.")
  })

  it('arrossegar de la llista a un lloc lliure la hi posa; mentre, la persona segueix el punter', () => {
    const { container } = render(<Prova inicials={[pos(2, 200, 500)]} />)
    const laia = deLaLlista('Laia')
    fireEvent.pointerDown(laia, { button: 0, clientX: 1250, clientY: 50 })
    // Encara no s'ha mogut prou: no hi ha fantasma
    fireEvent.pointerMove(window, { clientX: 1251, clientY: 50 })
    expect(container.querySelector('.escenari__fitxa--fantasma')).toBeNull()
    // Sobre la Lioba: el fantasma avisa que està ocupat
    fireEvent.pointerMove(window, { clientX: 200, clientY: 250 })
    const fantasma = container.querySelector('.escenari__fitxa--fantasma') as HTMLElement
    expect(fantasma).toHaveClass('escenari__fitxa--ocupat')
    expect(fantasma).toHaveStyle({ left: '150px', top: '200px', width: '100px', height: '100px' })
    // En un lloc lliure, ja no
    fireEvent.pointerMove(window, { clientX: 700, clientY: 100 })
    expect(container.querySelector('.escenari__fitxa--fantasma')).not.toHaveClass('escenari__fitxa--ocupat')
    // Fora de l'escenari, tampoc
    fireEvent.pointerMove(window, { clientX: 700, clientY: 900 })
    expect(container.querySelector('.escenari__fitxa--fantasma')).not.toHaveClass('escenari__fitxa--ocupat')
    fireEvent.pointerUp(window, { clientX: 700, clientY: 100 })
    expect(container.querySelector('.escenari__fitxa--fantasma')).toBeNull()
    expect(posicions()).toEqual([pos(1, 700, 200), pos(2, 200, 500)])
    expect(anunci()).toHaveTextContent("Laia és a l'escenari.")
  })

  it('a la vora, la persona queda sencera dins', () => {
    render(<Prova />)
    arrossega(deLaLlista('Laia'), [1250, 50], [5, 495])
    expect(posicions()).toEqual([pos(1, 50, 900)])
  })

  it("on ja hi ha algú no s'hi pot deixar, i fora de l'escenari no passa res", async () => {
    render(<Prova inicials={[pos(2, 200, 500)]} />)
    arrossega(deLaLlista('Laia'), [1250, 50], [220, 250])
    expect(posicions()).toEqual([pos(2, 200, 500)])
    expect(anunci()).toHaveTextContent('Aquí ja hi ha algú. Laia ha tornat on era.')
    await new Promise((r) => setTimeout(r, 0))
    arrossega(deLaLlista('Laia'), [1250, 50], [1250, 600])
    expect(posicions()).toEqual([pos(2, 200, 500)])
  })

  it("moure una persona de l'escenari (des d'on s'ha agafat) i treure-la arrossegant-la fora", () => {
    const { container } = render(<Prova inicials={[pos(2, 200, 500)]} />)
    // La fitxa va de (150, 200) a (250, 300): s'agafa per la cantonada de dalt a l'esquerra (+10, +10)
    fireEvent.pointerDown(aLEscenari('Lioba'), { button: 0, clientX: 160, clientY: 210 })
    fireEvent.pointerMove(window, { clientX: 460, clientY: 110 })
    expect(aLEscenari('Lioba')).toHaveClass('escenari__fitxa--origen')
    expect(container.querySelector('.escenari__fitxa--fantasma')).not.toHaveClass('escenari__fitxa--ocupat')
    fireEvent.pointerUp(window, { clientX: 460, clientY: 110 })
    expect(posicions()).toEqual([pos(2, 500, 300)])
    expect(anunci()).toHaveTextContent("Lioba s'ha mogut.")

    arrossega(aLEscenari('Lioba'), [460, 110], [1250, 300])
    expect(posicions()).toEqual([])
    expect(anunci()).toHaveTextContent("Lioba ja no és a l'escenari.")
  })

  it('un clic sense arrossegar no mou ningú; el clic que ve després d\'arrossegar tampoc posa ningú', async () => {
    render(<Prova inicials={[pos(2, 200, 500)]} />)
    fireEvent.pointerDown(aLEscenari('Lioba'), { button: 0, clientX: 200, clientY: 250 })
    fireEvent.pointerUp(window, { clientX: 201, clientY: 250 })
    expect(posicions()).toEqual([pos(2, 200, 500)])

    // Arrossegar fora de l'escenari i el clic de després: no la posa
    arrossega(deLaLlista('Laia'), [1250, 50], [1250, 700])
    fireEvent.click(deLaLlista('Laia'))
    expect(posicions()).toHaveLength(1)
    // Un cop passat, el clic sí que la posa
    await new Promise((r) => setTimeout(r, 0))
    fireEvent.click(deLaLlista('Laia'))
    expect(posicions()).toHaveLength(2)
  })

  it('Escape o un punter cancel·lat aturen l\'arrossegament; amb el botó de la dreta no comença', () => {
    const { container } = render(<Prova />)
    fireEvent.pointerDown(deLaLlista('Laia'), { button: 2, clientX: 1250, clientY: 50 })
    fireEvent.pointerMove(window, { clientX: 500, clientY: 250 })
    expect(container.querySelector('.escenari__fitxa--fantasma')).toBeNull()

    fireEvent.pointerDown(deLaLlista('Laia'), { button: 0, clientX: 1250, clientY: 50 })
    fireEvent.pointerMove(window, { clientX: 500, clientY: 250 })
    fireEvent.keyDown(window, { key: 'a' })
    expect(container.querySelector('.escenari__fitxa--fantasma')).not.toBeNull()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(container.querySelector('.escenari__fitxa--fantasma')).toBeNull()
    fireEvent.pointerUp(window, { clientX: 500, clientY: 250 })
    expect(posicions()).toEqual([])

    fireEvent.pointerDown(deLaLlista('Laia'), { button: 0, clientX: 1250, clientY: 50 })
    fireEvent.pointerMove(window, { clientX: 500, clientY: 250 })
    fireEvent.pointerCancel(window)
    expect(container.querySelector('.escenari__fitxa--fantasma')).toBeNull()
    expect(posicions()).toEqual([])
  })

  it('amb el teclat: les fletxes la mouen (sense sortir ni trepitjar ningú) i Supr la treu', async () => {
    render(<Prova inicials={[pos(1, 500, 500), pos(2, 625, 500), pos(3, 50, 100)]} />)
    const laia = aLEscenari('Laia')
    laia.focus()
    await userEvent.keyboard('{ArrowUp}')
    expect(posicions()[0]).toEqual(pos(1, 500, 450))
    await userEvent.keyboard('{ArrowDown}{ArrowLeft}')
    expect(posicions()[0]).toEqual(pos(1, 475, 500))
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    expect(posicions()[0]).toEqual(pos(1, 525, 500))
    // Una passa més trepitjaria la Lioba
    await userEvent.keyboard('{ArrowRight}')
    expect(posicions()[0]).toEqual(pos(1, 525, 500))
    expect(anunci()).toHaveTextContent('Allà ja hi ha algú: Laia no es pot moure cap aquí.')
    // Una tecla qualsevol no fa res
    await userEvent.keyboard('a')
    expect(posicions()[0]).toEqual(pos(1, 525, 500))

    // A la cantonada, no pot sortir
    aLEscenari('Júlia').focus()
    await userEvent.keyboard('{ArrowLeft}{ArrowUp}')
    expect(posicions()[2]).toEqual(pos(3, 50, 100))

    aLEscenari('Laia').focus()
    await userEvent.keyboard('{Delete}')
    expect(posicions().map((p: PosicioEscenariDto) => p.perfilId)).toEqual([2, 3])
    expect(deLaLlista('Laia')).toHaveFocus()
    aLEscenari('Lioba').focus()
    await userEvent.keyboard('{Backspace}')
    expect(posicions().map((p: PosicioEscenariDto) => p.perfilId)).toEqual([3])
  })

  it("clicar una persona de l'escenari la selecciona: surt el panell en lloc de la llista", async () => {
    render(<Prova seleccio inicials={[pos(1, 200, 500), pos(2, 700, 500)]} />)
    expect(aLEscenari('Laia')).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(aLEscenari('Laia'))
    expect(aLEscenari('Laia')).toHaveAttribute('aria-pressed', 'true')
    expect(aLEscenari('Laia')).toHaveClass('escenari__fitxa--seleccionada')
    expect(screen.getByText('Panell de Laia')).toBeInTheDocument()
    expect(screen.queryByText('Persones que hi participen')).toBeNull()
    // Amb Enter, una altra
    aLEscenari('Lioba').focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByText('Panell de Lioba')).toBeInTheDocument()
    // Un clic a un lloc buit de l'escenari treu la selecció i torna la llista
    await userEvent.click(screen.getByRole('group', { name: /Escenari/ }))
    expect(screen.queryByText(/Panell de/)).toBeNull()
    expect(screen.getByText('Persones que hi participen')).toBeInTheDocument()
  })

  it("arrossegar no selecciona; moure algú li conserva el vestuari; treure qui està seleccionat el deselecciona", async () => {
    render(<Prova seleccio inicials={[pos(2, 200, 500, { peces: [7], descripcio: 'Amb mocador' })]} />)
    arrossega(aLEscenari('Lioba'), [200, 250], [500, 250])
    fireEvent.click(aLEscenari('Lioba'))
    fireEvent.click(screen.getByRole('group', { name: /Escenari/ }))
    expect(screen.queryByText(/Panell de/)).toBeNull()
    expect(posicions()).toEqual([pos(2, 500, 500, { peces: [7], descripcio: 'Amb mocador' })])

    await new Promise((r) => setTimeout(r, 0))
    fireEvent.click(aLEscenari('Lioba'))
    expect(screen.getByText('Panell de Lioba')).toBeInTheDocument()
    aLEscenari('Lioba').focus()
    await userEvent.keyboard('{Delete}')
    expect(posicions()).toEqual([])
    expect(screen.queryByText(/Panell de/)).toBeNull()
  })

  it('només per mirar però amb selecció: les persones són botons i en surt el panell, però no es mouen', async () => {
    const { container } = render(<Prova seleccio editable={false} inicials={[pos(2, 200, 500)]} />)
    expect(container.querySelector('.escenari')).toHaveClass('escenari--lectura')
    expect(aLEscenari('Lioba')).toHaveClass('escenari__fitxa--clicable')
    fireEvent.pointerDown(aLEscenari('Lioba'), { button: 0, clientX: 200, clientY: 250 })
    fireEvent.pointerMove(window, { clientX: 600, clientY: 250 })
    expect(container.querySelector('.escenari__fitxa--fantasma')).toBeNull()
    await userEvent.click(aLEscenari('Lioba'))
    expect(screen.getByText('Panell de Lioba')).toBeInTheDocument()
    expect(container.querySelector('.escenari')).not.toHaveClass('escenari--lectura')
    expect(screen.queryByText('Persones que hi participen')).toBeNull()
    // Les tecles no la mouen
    aLEscenari('Lioba').focus()
    await userEvent.keyboard('{ArrowUp}{Delete}')
    expect(posicions()).toEqual([pos(2, 200, 500)])
  })

  it('sense onCanvi no peta (només per mirar des de fora)', async () => {
    render(<Escenari persones={persones} posicions={[]} editable />)
    await userEvent.click(deLaLlista('Laia'))
    expect(anunci()).toHaveTextContent("Laia és a l'escenari.")
  })
})
