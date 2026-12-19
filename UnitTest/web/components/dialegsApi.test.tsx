// Tests de les finestres que criden l'API (apps/web/src/components): DialegColorNou i CompartirPerfil.
// Els adapters són simulats.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EntitatDetallDto, PerfilDetallDto } from '@tfg-vestulari/shared'
import DialegColorNou from '@web/components/DialegColorNou'
import CompartirPerfil from '@web/components/CompartirPerfil'
import { ApiError } from '@web/adapters/api/ApiClient'
import { vestuariApi } from '@web/adapters/api/VestuariApi'
import { perfilApi } from '@web/adapters/api/PerfilApi'
import { useActualitzaCatalegs } from '@web/context/CatalegsContext'
import { useEntitat } from '@web/context/EntitatContext'

vi.mock('@web/adapters/api/VestuariApi', () => ({ vestuariApi: { afegeixColor: vi.fn() } }))
vi.mock('@web/adapters/api/PerfilApi', () => ({ perfilApi: { comparteix: vi.fn() } }))
vi.mock('@web/context/CatalegsContext', () => ({ useActualitzaCatalegs: vi.fn() }))
vi.mock('@web/context/EntitatContext', () => ({ useEntitat: vi.fn() }))

const dialeg = () => document.querySelector('dialog')!
const escape = () => fireEvent(dialeg(), new Event('cancel', { cancelable: true }))
const posaColors = vi.fn()

beforeEach(() => {
  vi.mocked(useEntitat).mockReturnValue({ id: 1 } as EntitatDetallDto)
  vi.mocked(useActualitzaCatalegs).mockReturnValue({ posaColors } as never)
})

describe('DialegColorNou', () => {
  const colors = [{ id: 1, nom: 'Blanc', hex: '#FFFFFF' }]
  const munta = (props: Partial<Parameters<typeof DialegColorNou>[0]> = {}) => {
    const p = { obert: true, colors, onAfegit: vi.fn(), onCancela: vi.fn(), ...props }
    return { ...render(<DialegColorNou {...p} />), p }
  }
  const nom = () => screen.getByRole('textbox', { name: 'Nom del color' })
  const to = () => screen.getByLabelText('To del color')

  it('comença en gris i sense nom, i el to es veu en majúscules', () => {
    munta()
    expect(screen.getByText('#808080')).toBeInTheDocument()
    fireEvent.change(to(), { target: { value: '#cc7722' } })
    expect(screen.getByText('#CC7722')).toBeInTheDocument()
  })

  it("valida abans d'enviar (nom buit o repetit)", async () => {
    munta()
    await userEvent.click(screen.getByRole('button', { name: 'Afegir' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await userEvent.type(nom(), 'blanc')
    expect(screen.queryByRole('alert')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Afegir' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Ja hi ha un color que es diu «blanc».')
    // Canviar el to també treu l'error
    fireEvent.change(to(), { target: { value: '#000000' } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(vestuariApi.afegeixColor).not.toHaveBeenCalled()
  })

  it('desa el color, actualitza la paleta i avisa', async () => {
    const nou = { id: 2, nom: 'Ocre', hex: '#CC7722' }
    let acaba: (v: unknown) => void = () => {}
    vi.mocked(vestuariApi.afegeixColor).mockReturnValue(new Promise((r) => (acaba = r)) as never)
    const { p } = munta()
    await userEvent.type(nom(), 'Ocre')
    fireEvent.change(to(), { target: { value: '#cc7722' } })
    await userEvent.click(screen.getByRole('button', { name: 'Afegir' }))
    // Mentre s'envia, no es pot cancel·lar
    expect(screen.getByRole('button', { name: 'Un moment…' })).toBeDisabled()
    escape()
    expect(p.onCancela).not.toHaveBeenCalled()

    await vi.waitFor(() => acaba({ color: nou, colors: [...colors, nou] }))
    await screen.findByRole('button', { name: 'Afegir' })
    expect(vestuariApi.afegeixColor).toHaveBeenCalledWith(1, { nom: 'Ocre', hex: '#CC7722' })
    expect(posaColors).toHaveBeenCalledWith([...colors, nou])
    expect(p.onAfegit).toHaveBeenCalledWith(nou)
  })

  it("mostra l'error de l'API, o un de genèric", async () => {
    vi.mocked(vestuariApi.afegeixColor).mockRejectedValueOnce(new ApiError(409, 'Ja existeix.'))
    munta()
    await userEvent.type(nom(), 'Ocre')
    await userEvent.click(screen.getByRole('button', { name: 'Afegir' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ja existeix.')

    vi.mocked(vestuariApi.afegeixColor).mockRejectedValueOnce(new Error('xarxa'))
    await userEvent.click(screen.getByRole('button', { name: 'Afegir' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut afegir el color.")
  })

  it('cancel·lar, Escape, i en tornar a obrir comença de nou', async () => {
    const { p, rerender } = munta()
    await userEvent.type(nom(), 'Ocre')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel·lar' }))
    escape()
    expect(p.onCancela).toHaveBeenCalledTimes(2)
    rerender(<DialegColorNou {...p} obert={false} />)
    expect(dialeg()).not.toHaveAttribute('open')
    rerender(<DialegColorNou {...p} />)
    expect(nom()).toHaveValue('')
  })
})

describe('CompartirPerfil', () => {
  const perfil = { id: 5, nom: 'Anna' }
  const munta = (props: Partial<Parameters<typeof CompartirPerfil>[0]> = {}) => {
    const p = { obert: true, entitatId: 1, perfil, onTanca: vi.fn(), onEnviada: vi.fn(), ...props }
    return { ...render(<CompartirPerfil {...p} />), p }
  }
  const correu = () => screen.getByLabelText('Correu electrònic')
  const envia = () => userEvent.click(screen.getByRole('button', { name: 'Enviar invitació' }))

  it('valida el correu abans de demanar res', async () => {
    munta()
    expect(screen.getByRole('dialog', { name: 'Compartir «Anna»' })).toBeInTheDocument()
    await envia()
    expect(screen.getByRole('alert')).toHaveTextContent('Cal escriure un correu.')
    await userEvent.type(correu(), 'no-es-correu')
    expect(screen.queryByRole('alert')).toBeNull()
    await envia()
    expect(screen.getByRole('alert')).toHaveTextContent('El correu no és vàlid.')
    expect(perfilApi.comparteix).not.toHaveBeenCalled()
  })

  it("si el correu no té compte, ho diu i es pot provar un altre", async () => {
    vi.mocked(perfilApi.comparteix).mockResolvedValue({ enviada: false, missatge: 'No té compte.' })
    const { p } = munta()
    await userEvent.type(correu(), ' a@b.cat ')
    await envia()
    expect(await screen.findByRole('status')).toHaveTextContent('No té compte.')
    expect(perfilApi.comparteix).toHaveBeenCalledWith(1, 5, 'a@b.cat')
    expect(p.onEnviada).not.toHaveBeenCalled()
    // En tornar a escriure, el missatge desapareix
    await userEvent.type(correu(), 'x')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it("si s'envia, avisa amb el perfil i només deixa tancar", async () => {
    const actualitzat = { id: 5 } as PerfilDetallDto
    vi.mocked(perfilApi.comparteix).mockResolvedValue({ enviada: true, missatge: 'Enviada!', perfil: actualitzat })
    const { p } = munta()
    await userEvent.type(correu(), 'a@b.cat')
    await envia()
    expect(await screen.findByRole('status')).toHaveTextContent('Enviada!')
    expect(p.onEnviada).toHaveBeenCalledWith(actualitzat)
    expect(correu()).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Enviar invitació' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Tancar' }))
    expect(p.onTanca).toHaveBeenCalled()
  })

  it('enviada però sense perfil, no avisa', async () => {
    vi.mocked(perfilApi.comparteix).mockResolvedValue({ enviada: true, missatge: 'Enviada!' })
    const { p } = munta()
    await userEvent.type(correu(), 'a@b.cat')
    await envia()
    await screen.findByRole('status')
    expect(p.onEnviada).not.toHaveBeenCalled()
  })

  it("errors de l'API, o un de genèric; mentre s'envia no es pot tancar", async () => {
    let falla: (e: unknown) => void = () => {}
    vi.mocked(perfilApi.comparteix).mockReturnValueOnce(new Promise((_, r) => (falla = r)))
    const { p } = munta()
    await userEvent.type(correu(), 'a@b.cat')
    await envia()
    expect(screen.getByRole('button', { name: 'Un moment…' })).toBeDisabled()
    escape()
    expect(p.onTanca).not.toHaveBeenCalled()
    await vi.waitFor(() => falla(new ApiError(403, 'No pots.')))
    expect(await screen.findByRole('alert')).toHaveTextContent('No pots.')

    vi.mocked(perfilApi.comparteix).mockRejectedValueOnce(new Error('xarxa'))
    await envia()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut enviar la invitació. Torna-ho a provar.")
  })

  it('Escape tanca, i en tornar a obrir comença de zero', async () => {
    const { p, rerender } = munta()
    await userEvent.type(correu(), 'a@b.cat')
    escape()
    expect(p.onTanca).toHaveBeenCalled()
    rerender(<CompartirPerfil {...p} obert={false} />)
    rerender(<CompartirPerfil {...p} />)
    expect(correu()).toHaveValue('')
  })
})
