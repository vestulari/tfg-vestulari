// Tests de la compressió d'imatges al navegador (apps/web/src/lib/imatges.ts).
// jsdom no sap dibuixar, així que createImageBitmap i el canvas són simulats: el test decideix
// quins formats sap fer el "navegador" i quant ocupa cada imatge comprimida.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { comprimeix } from '@web/lib/imatges'

const ctx = { drawImage: vi.fn(), fillRect: vi.fn(), imageSmoothingQuality: '', globalCompositeOperation: '', fillStyle: '' }
const close = vi.fn()
// Què retorna toBlob: segons el tipus i la qualitat demanats
let blobPer: (tipus: string, qualitat: number) => Blob | null
let canvas: HTMLCanvasElement

beforeEach(() => {
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 4000, height: 2000, close })))
  blobPer = (tipus) => new Blob(['x'], { type: tipus })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    canvas = this
    return ctx as never
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb, tipus, qualitat) =>
    cb(blobPer(tipus!, qualitat as number))
  )
})

const foto = (tipus = 'image/jpeg', mida = 1000) => new File([new Uint8Array(mida)], 'foto', { type: tipus })

describe('comprimeix', () => {
  it('rebutja els fitxers que no són imatges acceptades', async () => {
    expect(await comprimeix(foto('image/gif'), 'usuari')).toEqual({ ok: false, error: 'La imatge ha de ser JPG, PNG o WEBP.' })
    expect(createImageBitmap).not.toHaveBeenCalled()
  })

  it("redueix la imatge al costat màxim i la passa a WebP", async () => {
    const r = await comprimeix(foto(), 'usuari')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.fitxer.name).toBe('imatge.webp')
    expect(r.fitxer.type).toBe('image/webp')
    expect([canvas.width, canvas.height]).toEqual([512, 256])
    expect(ctx.imageSmoothingQuality).toBe('high')
    expect(close).toHaveBeenCalled()
  })

  it('no amplia les imatges petites', async () => {
    vi.mocked(createImageBitmap).mockResolvedValue({ width: 100, height: 50, close } as never)
    await comprimeix(foto(), 'entitat')
    expect([canvas.width, canvas.height]).toEqual([100, 50])
  })

  it('si el navegador no sap fer WebP, fa JPG amb fons blanc', async () => {
    // Com Safari: en demanar WebP retorna PNG
    blobPer = (tipus) => new Blob(['x'], { type: tipus === 'image/webp' ? 'image/png' : tipus })
    const r = await comprimeix(foto('image/png'), 'usuari')
    expect(r.ok && r.fitxer.name).toBe('imatge.jpg')
    expect(ctx.fillStyle).toBe('#fff')
    expect(ctx.globalCompositeOperation).toBe('destination-over')
  })

  it("baixa la qualitat fins que hi cap, o es rendeix", async () => {
    const qualitats: number[] = []
    blobPer = (tipus, q) => {
      qualitats.push(q)
      return new Blob([new Uint8Array(q > 0.6 ? 300 * 1024 : 1)], { type: tipus })
    }
    expect((await comprimeix(foto(), 'usuari')).ok).toBe(true)
    expect(qualitats.at(-1)).toBeLessThanOrEqual(0.6)

    blobPer = (tipus) => new Blob([new Uint8Array(300 * 1024)], { type: tipus })
    expect(await comprimeix(foto(), 'usuari')).toEqual({
      ok: false,
      error: "La imatge és massa gran fins i tot comprimida. Prova'n una altra.",
    })
  })

  it('també es rendeix si toBlob no retorna res', async () => {
    let primer = true
    blobPer = (tipus) => (primer ? ((primer = false), new Blob(['x'], { type: tipus })) : null)
    expect((await comprimeix(foto(), 'usuari')).ok).toBe(false)
  })

  it('errors en llegir la imatge o preparar el canvas', async () => {
    vi.mocked(createImageBitmap).mockRejectedValueOnce(new Error('no és una imatge'))
    expect(await comprimeix(foto(), 'usuari')).toEqual({ ok: false, error: "No s'ha pogut llegir la imatge." })

    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValueOnce(null)
    expect(await comprimeix(foto(), 'usuari')).toEqual({ ok: false, error: "No s'ha pogut preparar la imatge." })
    expect(close).toHaveBeenCalled()
  })
})
