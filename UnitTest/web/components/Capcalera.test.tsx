// Tests de la capçalera (apps/web/src/components/Capcalera.tsx): el títol o l'entitat, i el menú
// de l'usuari (obrir-lo, tancar-lo, les invitacions pendents i tancar la sessió).

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Capcalera from '@web/components/Capcalera'
import { useUsuari } from '@web/auth/UsuariProvider'
import { useTancaSessio } from '@web/auth/AuthProvider'

vi.mock('@web/auth/UsuariProvider', () => ({ useUsuari: vi.fn() }))
vi.mock('@web/auth/AuthProvider', () => ({ useTancaSessio: vi.fn() }))

const tanca = vi.fn()
const ambUsuari = (u: { nom: string; invitacionsPendents: number; imatgeUrl?: string | null } | null) =>
  vi.mocked(useUsuari).mockReturnValue({ usuari: u } as never)

beforeEach(() => {
  ambUsuari({ nom: 'marc', invitacionsPendents: 0 })
  vi.mocked(useTancaSessio).mockReturnValue(tanca)
})

const munta = (props: Parameters<typeof Capcalera>[0] = {}) =>
  render(
    <MemoryRouter initialEntries={['/entitat/1']}>
      <Capcalera {...props} />
      <p>fora</p>
    </MemoryRouter>
  )
const toggle = () => screen.getByRole('button', { expanded: false })

describe('Capcalera', () => {
  it('el títol per defecte, o un altre, i sense usuari si no cal', () => {
    const { unmount } = munta()
    expect(screen.getByRole('heading')).toHaveTextContent('Escull entitat…')
    expect(toggle()).toHaveTextContent('marc')
    unmount()
    munta({ titol: 'El meu compte', mostraUsuari: false })
    expect(screen.getByRole('heading')).toHaveTextContent('El meu compte')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it("dins d'una entitat, el nom i la secció", () => {
    const { unmount } = munta({ entitat: { nom: 'Esbart' } })
    expect(screen.getByRole('heading')).toHaveTextContent(/^EEsbart$/)
    unmount()
    munta({ entitat: { nom: 'Esbart', imatgeUrl: null }, seccio: 'Intèrprets' })
    expect(screen.getByRole('heading')).toHaveTextContent('Esbart - Intèrprets')
  })

  it("el menú porta al compte i a les invitacions recordant d'on venim", async () => {
    munta()
    await userEvent.click(toggle())
    const compte = screen.getByRole('link', { name: 'El meu compte' })
    expect(compte).toHaveAttribute('href', '/compte')
    expect(screen.getByRole('link', { name: 'Invitacions' })).toHaveAttribute('href', '/invitacions')
    await userEvent.click(compte)
    expect(screen.queryByRole('link', { name: 'El meu compte' })).toBeNull()
    await userEvent.click(toggle())
    await userEvent.click(screen.getByRole('link', { name: 'Invitacions' }))
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('mostra les invitacions pendents, i es poden amagar', async () => {
    ambUsuari({ nom: 'marc', invitacionsPendents: 3 })
    const { unmount } = munta()
    await userEvent.click(toggle())
    expect(screen.getByLabelText('3 invitacions pendents')).toHaveTextContent('3')
    unmount()
    munta({ mostraInvitacions: false })
    await userEvent.click(toggle())
    expect(screen.queryByRole('link', { name: /Invitacions/ })).toBeNull()
  })

  it('es tanca tornant a clicar, clicant fora o amb Escape', async () => {
    munta()
    await userEvent.click(toggle())
    await userEvent.click(screen.getByRole('button', { expanded: true }))
    expect(screen.queryByRole('list')).toBeNull()

    await userEvent.click(toggle())
    fireEvent.mouseDown(screen.getByRole('list'))
    fireEvent.keyDown(document, { key: 'a' })
    expect(screen.getByRole('list')).toBeInTheDocument()
    fireEvent.mouseDown(screen.getByText('fora'))
    expect(screen.queryByRole('list')).toBeNull()

    await userEvent.click(toggle())
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('tanca la sessió', async () => {
    munta()
    await userEvent.click(toggle())
    await userEvent.click(screen.getByRole('button', { name: 'Tancar Sessió' }))
    expect(tanca).toHaveBeenCalled()
  })

  it("bloquejat no s'obre; mentre l'usuari carrega, no té nom", () => {
    ambUsuari(null)
    munta({ bloquejat: true })
    expect(toggle()).toBeDisabled()
    expect(toggle().querySelector('.capcalera__nom')).toBeEmptyDOMElement()
  })
})
