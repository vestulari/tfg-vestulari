// Tests de la finestra per fer fotos amb la webcam (apps/web/src/components/FotoCamera.tsx).
// La càmera, el canvas i el tipus de pantalla són simulats.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FotoCamera from '@web/components/FotoCamera'

// Una càmera falsa: el "stream" que retorna getUserMedia, amb la pista de vídeo que es pot aturar
function streamFals(deviceId?: string) {
  const pista = { stop: vi.fn(), getSettings: () => ({ deviceId }) }
  return { getTracks: () => [pista], getVideoTracks: () => [pista], pista }
}

const camera = { getUserMedia: vi.fn(), enumerateDevices: vi.fn() }
const dispositiu = (kind: string, deviceId: string) => ({ kind, deviceId }) as MediaDeviceInfo
const posaMediaDevices = (valor: unknown) =>
  Object.defineProperty(navigator, 'mediaDevices', { value: valor, configurable: true })
const tactil = (si: boolean) => vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: si })))

beforeEach(() => {
  posaMediaDevices(camera)
  camera.getUserMedia.mockImplementation(async () => streamFals('c1'))
  camera.enumerateDevices.mockResolvedValue([dispositiu('videoinput', 'c1'), dispositiu('audioinput', 'm1')])
  tactil(false)
  URL.createObjectURL = vi.fn(() => 'blob:foto')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.unstubAllGlobals())

const dialeg = () => document.querySelector('dialog')!
const escape = (d: Element = dialeg()) => fireEvent(d, new Event('cancel', { cancelable: true }))

describe('FotoCamera', () => {
  const munta = (props: Partial<Parameters<typeof FotoCamera>[0]> = {}) => {
    const p = { obert: true, camera: 'frontal' as const, onFoto: vi.fn(), onTanca: vi.fn(), ...props }
    return { ...render(<FotoCamera {...p} />), p }
  }
  const video = () => document.querySelector('video')!
  // Fa que el vídeo estigui a punt, amb la mida donada
  const preparaVideo = (amplada: number) => {
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(amplada)
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(amplada / 2)
    fireEvent.loadedMetadata(video())
  }

  it("en obrir-la encén la càmera frontal (com un mirall) i, quan està a punt, deixa fer la foto", async () => {
    munta()
    expect(screen.getByText('Obrint la càmera…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fer la foto' })).toBeDisabled()
    await waitFor(() => expect(camera.enumerateDevices).toHaveBeenCalled())
    expect(camera.getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
    })
    expect(video()).toHaveClass('foto-camera__video--mirall')
    preparaVideo(640)
    expect(screen.getByRole('button', { name: 'Fer la foto' })).toBeEnabled()
    expect(screen.queryByText('Obrint la càmera…')).toBeNull()
  })

  it('la posterior no fa de mirall', async () => {
    munta({ camera: 'posterior' })
    await waitFor(() => expect(camera.getUserMedia).toHaveBeenCalled())
    expect(camera.getUserMedia.mock.calls[0][0].video.facingMode).toBe('environment')
    expect(video()).not.toHaveClass('foto-camera__video--mirall')
  })

  it('fa la foto, es pot repetir, i fer-la servir la passa i tanca', async () => {
    const ctx = { drawImage: vi.fn() }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(new Blob(['x'], { type: 'image/jpeg' })))
    const { p } = munta()
    await waitFor(() => expect(camera.enumerateDevices).toHaveBeenCalled())
    preparaVideo(640)
    await userEvent.click(screen.getByRole('button', { name: 'Fer la foto' }))
    expect(screen.getByRole('img', { name: 'La foto que has fet' })).toHaveAttribute('src', 'blob:foto')
    expect(ctx.drawImage).toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Repetir' }))
    expect(screen.queryByRole('img')).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto')

    await userEvent.click(screen.getByRole('button', { name: 'Fer la foto' }))
    await userEvent.click(screen.getByRole('button', { name: 'Fer servir aquesta' }))
    const fitxer = p.onFoto.mock.calls[0][0] as File
    expect([fitxer.name, fitxer.type]).toEqual(['foto.jpg', 'image/jpeg'])
    expect(p.onTanca).toHaveBeenCalled()
  })

  it('sense imatge al vídeo no fa res, i si el canvas falla ho diu', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(null))
    munta()
    await waitFor(() => expect(camera.enumerateDevices).toHaveBeenCalled())
    preparaVideo(0)
    await userEvent.click(screen.getByRole('button', { name: 'Fer la foto' }))
    expect(toBlob).not.toHaveBeenCalled()

    preparaVideo(640)
    await userEvent.click(screen.getByRole('button', { name: 'Fer la foto' }))
    expect(screen.getByRole('alert')).toHaveTextContent("No s'ha pogut fer la foto. Torna-ho a provar.")
  })

  it.each([
    ['NotAllowedError', "Has de permetre l'accés a la càmera al navegador per poder fer la foto."],
    ['SecurityError', "Has de permetre l'accés a la càmera al navegador per poder fer la foto."],
    ['NotFoundError', "No s'ha trobat cap càmera."],
    ['OverconstrainedError', "No s'ha trobat cap càmera."],
    ['NotReadableError', "La càmera l'està fent servir una altra aplicació."],
    ['AbortError', "No s'ha pogut obrir la càmera."],
  ])('si la càmera no s\'obre (%s), ho explica i es pot tornar a provar', async (nom, missatge) => {
    camera.getUserMedia.mockRejectedValueOnce(new DOMException('x', nom))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent(missatge)
    expect(video()).not.toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Tornar-ho a provar' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(camera.getUserMedia).toHaveBeenCalledTimes(2)
  })

  it('un error que no és del navegador també es diu', async () => {
    camera.getUserMedia.mockRejectedValueOnce(new Error('rar'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut obrir la càmera.")
  })

  it('amb més d\'una càmera, es pot passar a la següent', async () => {
    const primer = streamFals('c1')
    camera.getUserMedia.mockResolvedValueOnce(primer)
    camera.enumerateDevices.mockResolvedValue([dispositiu('videoinput', 'c1'), dispositiu('videoinput', 'c2')])
    munta()
    const canvia = await screen.findByRole('button', { name: 'Canviar de càmera' })
    await userEvent.click(canvia)
    // Apaga la que hi havia i encén la següent
    expect(primer.pista.stop).toHaveBeenCalled()
    expect(camera.getUserMedia.mock.calls[1][0].video.deviceId).toEqual({ exact: 'c2' })

    // Si la càmera no diu quina és, es passa a la primera de la llista
    camera.getUserMedia.mockResolvedValue(streamFals(undefined))
    await userEvent.click(screen.getByRole('button', { name: 'Canviar de càmera' }))
    await userEvent.click(screen.getByRole('button', { name: 'Canviar de càmera' }))
    expect(camera.getUserMedia.mock.calls.at(-1)![0].video.deviceId).toEqual({ exact: 'c1' })
  })

  it('en tancar-la o treure-la, apaga la càmera; Escape i Cancel·lar avisen', async () => {
    const stream = streamFals('c1')
    camera.getUserMedia.mockResolvedValue(stream)
    const { p, rerender, unmount } = munta()
    await waitFor(() => expect(camera.enumerateDevices).toHaveBeenCalled())
    await userEvent.click(screen.getByRole('button', { name: 'Cancel·lar' }))
    escape()
    expect(p.onTanca).toHaveBeenCalledTimes(2)

    rerender(<FotoCamera {...p} obert={false} />)
    expect(dialeg()).not.toHaveAttribute('open')
    expect(stream.pista.stop).toHaveBeenCalledTimes(1)

    rerender(<FotoCamera {...p} />)
    await waitFor(() => expect(camera.getUserMedia).toHaveBeenCalledTimes(2))
    unmount()
    expect(stream.pista.stop).toHaveBeenCalledTimes(2)
  })
})
