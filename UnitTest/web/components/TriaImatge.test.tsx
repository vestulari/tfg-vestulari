// Tests de useTriaImatge (apps/web/src/components/TriaImatge.tsx): triar si la imatge ve de la galeria
// o de la càmera. La càmera i el tipus de pantalla són simulats, i FotoCamera també (ja té els seus tests).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useTriaImatge } from '@web/components/TriaImatge'

// Una FotoCamera falsa: només cal saber si és oberta, i poder fer una foto o tancar-la
vi.mock('@web/components/FotoCamera', () => ({
  default: ({ obert, onFoto, onTanca }: { obert: boolean; onFoto: (f: File) => void; onTanca: () => void }) =>
    obert ? (
      <div>
        webcam oberta
        <button onClick={() => onFoto(new File(['w'], 'webcam.jpg'))}>foto webcam</button>
        <button onClick={onTanca}>tanca webcam</button>
      </div>
    ) : null,
}))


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

describe('useTriaImatge', () => {
  const onImatge = vi.fn()
  function Prova({ camera: c = 'posterior' }: { camera?: 'frontal' | 'posterior' }) {
    const { obre, elements } = useTriaImatge({ camera: c, onImatge })
    return (
      <>
        <button onClick={obre}>Afegir imatge</button>
        {elements}
      </>
    )
  }
  const inputs = () => document.querySelectorAll<HTMLInputElement>('input[type=file]')
  const clics = () => vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {})
  // Espera que s'hagi mirat si hi ha càmera
  const esperaComprovacio = () => waitFor(() => expect(camera.enumerateDevices).toHaveBeenCalled())

  it("sense càmera, va directament a la galeria", async () => {
    posaMediaDevices(undefined)
    const clic = clics()
    render(<Prova />)
    await userEvent.click(screen.getByRole('button', { name: 'Afegir imatge' }))
    expect(clic.mock.contexts[0]).toBe(inputs()[0])
    expect(dialeg()).not.toHaveAttribute('open')
  })

  it("a l'ordinador sense webcam connectada, també", async () => {
    camera.enumerateDevices.mockResolvedValue([dispositiu('audioinput', 'm1')])
    const clic = clics()
    render(<Prova />)
    await esperaComprovacio()
    await userEvent.click(screen.getByRole('button', { name: 'Afegir imatge' }))
    expect(clic).toHaveBeenCalledTimes(1)
  })

  it("amb webcam, pregunta: la galeria obre el selector i la càmera la finestra de la webcam", async () => {
    const clic = clics()
    render(<Prova />)
    await esperaComprovacio()
    await userEvent.click(screen.getByRole('button', { name: 'Afegir imatge' }))
    expect(screen.getByRole('dialog', { name: "D'on vols afegir la imatge?" })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Des de la galeria' }))
    expect(dialeg()).not.toHaveAttribute('open')
    expect(clic.mock.contexts[0]).toBe(inputs()[0])

    await userEvent.click(screen.getByRole('button', { name: 'Afegir imatge' }))
    await userEvent.click(screen.getByRole('button', { name: 'Des de la càmera' }))
    expect(screen.getByText('webcam oberta')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'foto webcam' }))
    expect(onImatge).toHaveBeenCalledWith(expect.objectContaining({ name: 'webcam.jpg' }))
    await userEvent.click(screen.getByRole('button', { name: 'tanca webcam' }))
    expect(screen.queryByText('webcam oberta')).toBeNull()
  })

  it('Cancel·lar i Escape tanquen la pregunta', async () => {
    render(<Prova />)
    await esperaComprovacio()
    await userEvent.click(screen.getByRole('button', { name: 'Afegir imatge' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel·lar' }))
    expect(dialeg()).not.toHaveAttribute('open')
    await userEvent.click(screen.getByRole('button', { name: 'Afegir imatge' }))
    escape()
    expect(dialeg()).not.toHaveAttribute('open')
  })

  it('si no es pot saber si hi ha webcam, pregunta igualment', async () => {
    camera.enumerateDevices.mockRejectedValue(new Error('no'))
    render(<Prova />)
    await esperaComprovacio()
    await userEvent.click(screen.getByRole('button', { name: 'Afegir imatge' }))
    await waitFor(() => expect(dialeg()).toHaveAttribute('open'))
  })

  it('al mòbil, la càmera és la nativa (frontal o posterior)', async () => {
    tactil(true)
    const clic = clics()
    const { unmount } = render(<Prova camera="frontal" />)
    expect(inputs()[1]).toHaveAttribute('capture', 'user')
    await userEvent.click(screen.getByRole('button', { name: 'Afegir imatge' }))
    await userEvent.click(screen.getByRole('button', { name: 'Des de la càmera' }))
    expect(clic.mock.contexts[0]).toBe(inputs()[1])
    expect(camera.enumerateDevices).not.toHaveBeenCalled()
    unmount()
    render(<Prova />)
    expect(inputs()[1]).toHaveAttribute('capture', 'environment')
  })

  it('passa el fitxer triat i buida el selector', async () => {
    render(<Prova />)
    const f = new File(['x'], 'foto.png', { type: 'image/png' })
    await userEvent.upload(inputs()[0], f)
    expect(onImatge).toHaveBeenCalledWith(f)
    expect(inputs()[0]).toHaveValue('')
    // Sense cap fitxer (s'ha cancel·lat el selector), no passa res
    fireEvent.change(inputs()[1], { target: { files: [] } })
    expect(onImatge).toHaveBeenCalledTimes(1)
  })

  it("si es treu abans de saber si hi ha càmera, no fa res més", async () => {
    let resol: (v: MediaDeviceInfo[]) => void = () => {}
    camera.enumerateDevices.mockReturnValue(new Promise((r) => (resol = r)))
    const { unmount } = render(<Prova />)
    unmount()
    resol([dispositiu('videoinput', 'c1')])
    await Promise.resolve()
  })
})
