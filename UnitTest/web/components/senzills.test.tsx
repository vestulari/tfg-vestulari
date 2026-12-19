// Tests dels components petits de la web (apps/web/src/components): icones, imatges amb inicial,
// cercador, requisits de la contrasenya, navegació, rutes d'administrador i botó d'enrere.

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { EntitatDetallDto } from '@tfg-vestulari/shared'
import IconaPersona from '@web/components/IconaPersona'
import UsuariAvatar from '@web/components/UsuariAvatar'
import EntitatImatge from '@web/components/EntitatImatge'
import Cercador from '@web/components/Cercador'
import RequisitsContrasenya from '@web/components/RequisitsContrasenya'
import LandingNavBar from '@web/components/LandingNavBar'
import RutaAdmin from '@web/components/RutaAdmin'
import BotoEnrere from '@web/components/BotoEnrere'
import { EntitatContext } from '@web/context/EntitatContext'

describe('IconaPersona', () => {
  it("és una icona decorativa amb la classe que li passen", () => {
    const { container } = render(<IconaPersona className="icona" />)
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('svg')).toHaveClass('icona')
  })
})

// UsuariAvatar i EntitatImatge funcionen igual: la imatge, o la inicial si no n'hi ha o no carrega
describe.each([
  ['UsuariAvatar', (url?: string | null) => <UsuariAvatar nom="marc" url={url} className="mida" />],
  ['EntitatImatge', (url?: string | null) => <EntitatImatge nom="marc" url={url} />],
])('%s', (_nom, crea) => {
  it('sense imatge mostra la inicial en majúscula', () => {
    const { container } = render(crea(null))
    expect(container.textContent).toBe('M')
    expect(container.querySelector('img')).toBeNull()
  })

  it('amb imatge la mostra, i si no carrega torna a la inicial', () => {
    const { container, rerender } = render(crea('https://img/1'))
    const img = container.querySelector('img')!
    expect(img).toHaveAttribute('src', 'https://img/1')
    fireEvent.error(img)
    expect(container.textContent).toBe('M')
    // Amb una URL nova es torna a provar
    rerender(crea('https://img/2'))
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://img/2')
  })
})

describe('EntitatImatge', () => {
  it('mida petita per defecte, gran, o la classe de fora', () => {
    const { container, rerender } = render(<EntitatImatge nom="A" />)
    expect(container.firstChild).toHaveClass('entitat-imatge--petita')
    rerender(<EntitatImatge nom="A" mida="gran" />)
    expect(container.firstChild).toHaveClass('entitat-imatge--gran')
    rerender(<EntitatImatge nom="A" mida="gran" className="propia" />)
    expect(container.firstChild).toHaveClass('propia')
    expect(container.firstChild).not.toHaveClass('entitat-imatge--gran')
  })
})

describe('Cercador', () => {
  it('avisa de cada canvi, amb el placeholder o la seva etiqueta', async () => {
    const onCanvi = vi.fn()
    const { rerender } = render(<Cercador valor="" onCanvi={onCanvi} placeholder="Cerca peces" />)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Cerca peces' }), 'a')
    expect(onCanvi).toHaveBeenCalledWith('a')
    rerender(<Cercador valor="x" onCanvi={onCanvi} placeholder="Cerca" etiqueta="Cerca intèrprets" />)
    expect(screen.getByRole('searchbox', { name: 'Cerca intèrprets' })).toHaveValue('x')
  })
})

describe('RequisitsContrasenya', () => {
  it('marca els requisits complerts', () => {
    render(<RequisitsContrasenya contrasenya="abcdefgh" />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(5)
    expect(items[0]).toHaveClass('requisits__item--ok')
    expect(items[0]).toHaveTextContent('Complert:')
    expect(items[1]).not.toHaveClass('requisits__item--ok')
    expect(items[1]).toHaveTextContent('Pendent: Una majúscula')
  })
})

describe('LandingNavBar', () => {
  it("marca l'enllaç de la pàgina on som", () => {
    render(
      <MemoryRouter initialEntries={['/info']}>
        <LandingNavBar />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: 'Info' })).toHaveClass('navbar__link--active')
    expect(screen.getByRole('link', { name: 'Inici' })).not.toHaveClass('navbar__link--active')
    expect(screen.getByRole('link', { name: 'Vestulari' })).toHaveAttribute('href', '/')
  })
})

describe('RutaAdmin', () => {
  const munta = (esAdministrador: boolean) =>
    render(
      <EntitatContext.Provider
        value={{ entitat: { id: 4, perfil: { esAdministrador } } as EntitatDetallDto, actualitza: vi.fn() }}
      >
        <MemoryRouter initialEntries={['/entitat/4/plantilla']}>
          <Routes>
            <Route path="/entitat/4" element={<p>inici entitat</p>} />
            <Route element={<RutaAdmin />}>
              <Route path="/entitat/4/plantilla" element={<p>plantilla</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </EntitatContext.Provider>
    )

  it("els administradors hi entren", () => {
    munta(true)
    expect(screen.getByText('plantilla')).toBeInTheDocument()
  })
  it("la resta torna a l'inici de l'entitat", () => {
    munta(false)
    expect(screen.getByText('inici entitat')).toBeInTheDocument()
  })
})

describe('BotoEnrere', () => {
  it('amb to és un enllaç', () => {
    render(
      <MemoryRouter>
        <BotoEnrere to="/inici" etiqueta="Torna a l'inici" />
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: "Torna a l'inici" })).toHaveAttribute('href', '/inici')
  })
  it('amb onClick, o sense to, és un botó', async () => {
    const onClick = vi.fn()
    const { rerender } = render(<BotoEnrere onClick={onClick} />)
    await userEvent.click(screen.getByRole('button', { name: 'Torna enrere' }))
    expect(onClick).toHaveBeenCalled()
    rerender(<BotoEnrere />)
    expect(screen.getByRole('button', { name: 'Torna enrere' })).toBeInTheDocument()
  })
})
