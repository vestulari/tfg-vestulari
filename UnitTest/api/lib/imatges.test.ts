// Tests de les imatges de l'R2 (apps/api/src/lib/imatges.ts).
// L'R2 és un bucket fals en memòria, i les URL es signen de debò (és només càlcul, sense xarxa).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Hono } from 'hono'
import * as imatges from '@api/lib/imatges'
import type { Bindings, Env } from '@api/types'

// Capçaleres reals de cada tipus d'imatge (el que mira tipusReal)
const JPEG = [0xff, 0xd8, 0xff, 0xe0]
const PNG = [0x89, 0x50, 0x4e, 0x47]
const WEBP = [...'RIFF'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [...'WEBP'].map((c) => c.charCodeAt(0)))
const fitxerDe = (bytes: number[], mida = 100, nom = 'foto') => {
  const b = new Uint8Array(Math.max(mida, bytes.length))
  b.set(bytes)
  return new File([b.slice(0, mida)], nom)
}

// Un bucket R2 fals que recorda què s'hi ha fet
function bucketFals() {
  return {
    put: vi.fn(async () => ({})),
    delete: vi.fn(async () => {}),
    get: vi.fn(async () => null as unknown),
    list: vi.fn(async () => ({ objects: [] as { key: string }[], truncated: false, cursor: undefined as string | undefined })),
  }
}

let bucket: ReturnType<typeof bucketFals>
let env: Bindings
beforeEach(() => {
  bucket = bucketFals()
  env = {
    R2_ACCOUNT_ID: 'compte',
    R2_BUCKET: 'bucket',
    R2_ACCESS_KEY: 'clau',
    R2_SECRET_ACCESS_KEY: 'secret',
    IMATGES: bucket,
  } as unknown as Bindings
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.useRealTimers())

describe('urlImatge i ambUrl', () => {
  it('null si no hi ha clau', async () => {
    expect(await imatges.urlImatge(env, null)).toBeNull()
  })

  it("signa la URL de l'R2 amb l'hora en punt i 2 hores de validesa", async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-15T12:34:56Z'))
    const url = new URL((await imatges.urlImatge(env, 'entitats/1/abc'))!)
    expect(url.origin + url.pathname).toBe('https://compte.r2.cloudflarestorage.com/bucket/entitats/1/abc')
    expect(url.searchParams.get('X-Amz-Expires')).toBe('7200')
    expect(url.searchParams.get('X-Amz-Date')).toBe('20261115T120000Z')
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/)
    // Dins de la mateixa hora, la URL és la mateixa
    vi.setSystemTime(new Date('2026-11-15T12:59:00Z'))
    expect(await imatges.urlImatge(env, 'entitats/1/abc')).toBe(url.toString())
  })

  it('ambUrl canvia la clau per la URL', async () => {
    expect(await imatges.ambUrl(env, { id: 1, imatgeClau: null })).toEqual({ id: 1, imatgeUrl: null })
    const r = await imatges.ambUrl<{ id: number; imatgeUrl: string | null }>(env, { id: 1, imatgeClau: 'x' })
    expect(r.imatgeUrl).toContain('/bucket/x')
    expect(r).not.toHaveProperty('imatgeClau')
  })
})

describe('desa i comprova', () => {
  it.each([
    ['JPEG', JPEG, 'image/jpeg'],
    ['PNG', PNG, 'image/png'],
    ['WEBP', WEBP, 'image/webp'],
  ])('puja un %s amb el tipus real i una clau nova', async (_n, bytes, tipus) => {
    const r = await imatges.desa(env, 'usuari', 'usuaris/u1', fitxerDe(bytes))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.clau).toMatch(/^usuaris\/u1\/[0-9a-f-]{36}$/)
    expect(bucket.put).toHaveBeenCalledWith(r.clau, expect.any(ArrayBuffer), {
      httpMetadata: { contentType: tipus, cacheControl: 'private, max-age=7200' },
    })
  })

  it('no puja res si el tipus és fals o la mida no és bona', async () => {
    expect(await imatges.desa(env, 'usuari', 'c', fitxerDe([1, 2, 3, 4]))).toEqual({
      ok: false,
      error: 'La imatge ha de ser JPG, PNG o WEBP.',
    })
    expect(await imatges.desa(env, 'usuari', 'c', fitxerDe(JPEG, 200 * 1024 + 1))).toEqual({
      ok: false,
      error: 'La imatge no pot ocupar més de 200 KB.',
    })
    expect(bucket.put).not.toHaveBeenCalled()
  })

  it('comprova no puja res', async () => {
    expect(await imatges.comprova(fitxerDe(PNG), 'entitat')).toBeNull()
    expect(await imatges.comprova(fitxerDe([0x89, 0, 0, 0]), 'entitat')).toBe('La imatge ha de ser JPG, PNG o WEBP.')
    expect(await imatges.comprova(new File([], 'buit'), 'entitat')).toBe('La imatge ha de ser JPG, PNG o WEBP.')
    expect(bucket.put).not.toHaveBeenCalled()
  })
})

describe('llegeix', () => {
  const app = new Hono<Env>().post('/', async (c) => {
    const r = await imatges.llegeix(c, 'usuari')
    return r.ok ? c.json({ nom: r.fitxer.name }) : r.resposta
  })
  const envia = (body: BodyInit, capcaleres: Record<string, string> = {}) =>
    app.request('/', { method: 'POST', body, headers: capcaleres })

  it('retorna el fitxer del camp imatge', async () => {
    const f = new FormData()
    f.append('imatge', fitxerDe(JPEG), 'jo.jpg')
    const res = await envia(f)
    expect(await res.json()).toEqual({ nom: 'jo.jpg' })
  })

  it('413 si el cos és massa gran, sense llegir-lo', async () => {
    const res = await envia(new FormData(), { 'Content-Length': String(200 * 1024 + 64 * 1024 + 1) })
    expect(res.status).toBe(413)
  })

  it('400 si no hi ha fitxer o el cos no és vàlid', async () => {
    const f = new FormData()
    f.append('imatge', 'text')
    expect(await (await envia(f)).json()).toEqual({ error: 'Cal triar una imatge.' })
    const dolent = await envia('--x\r\nbrossa', { 'Content-Type': 'multipart/form-data; boundary=x' })
    expect(dolent.status).toBe(400)
  })
})

describe('llegeixAmbImatge', () => {
  const app = new Hono<Env>().put('/', async (c) => {
    const r = await imatges.llegeixAmbImatge(c, 'usuari')
    if (!r.ok) return r.resposta
    return c.json({ dades: r.dades, nomFitxer: r.canvi.fitxer?.name ?? null, treu: r.canvi.treu })
  })
  const envia = (body: BodyInit, capcaleres: Record<string, string> = {}) =>
    app.request('/', { method: 'PUT', body, headers: capcaleres })

  it('accepta JSON sense canvi d\'imatge', async () => {
    const res = await envia(JSON.stringify({ nom: 'A' }), { 'Content-Type': 'application/json' })
    expect(await res.json()).toEqual({ dades: { nom: 'A' }, nomFitxer: null, treu: false })
  })

  it('400 si el JSON no és vàlid', async () => {
    expect((await envia('{', { 'Content-Type': 'application/json' })).status).toBe(400)
    // Sense Content-Type també es tracta com a JSON
    expect((await envia('{')).status).toBe(400)
  })

  it('multipart amb dades i imatge', async () => {
    const f = new FormData()
    f.append('dades', JSON.stringify({ nom: 'B' }))
    f.append('imatge', fitxerDe(WEBP), 'b.webp')
    expect(await (await envia(f)).json()).toEqual({ dades: { nom: 'B' }, nomFitxer: 'b.webp', treu: false })
  })

  it('multipart per treure la imatge', async () => {
    const f = new FormData()
    f.append('dades', '{}')
    f.append('treuImatge', '1')
    expect(await (await envia(f)).json()).toEqual({ dades: {}, nomFitxer: null, treu: true })
  })

  it('413 si és massa gran', async () => {
    const res = await envia('x', {
      'Content-Type': 'multipart/form-data; boundary=x',
      'Content-Length': String(300 * 1024),
    })
    expect(res.status).toBe(413)
  })

  it('400 si les dades no són JSON o la imatge no és vàlida', async () => {
    const f = new FormData()
    f.append('dades', 'no és json')
    expect((await envia(f)).status).toBe(400)

    const g = new FormData()
    g.append('dades', '{}')
    g.append('imatge', fitxerDe([0, 0, 0, 0]), 'x.gif')
    expect(await (await envia(g)).json()).toEqual({ error: 'La imatge ha de ser JPG, PNG o WEBP.' })
  })
})

describe('aplicaCanvi', () => {
  const sense = { fitxer: null, treu: false }

  it('no fa res si no hi ha canvi', async () => {
    const guarda = vi.fn()
    expect(await imatges.aplicaCanvi(env, 'usuari', 'c', sense, guarda)).toBeNull()
    expect(guarda).not.toHaveBeenCalled()
  })

  it('treu la imatge i esborra la vella', async () => {
    const guarda = vi.fn(async () => 'vella')
    expect(await imatges.aplicaCanvi(env, 'usuari', 'c', { fitxer: null, treu: true }, guarda)).toBeNull()
    expect(guarda).toHaveBeenCalledWith(null)
    expect(bucket.delete).toHaveBeenCalledWith('vella')
  })

  it('puja la nova, guarda la clau i esborra la vella', async () => {
    const guarda = vi.fn(async () => 'vella')
    expect(await imatges.aplicaCanvi(env, 'usuari', 'c', { fitxer: fitxerDe(JPEG), treu: false }, guarda)).toBeNull()
    expect(guarda).toHaveBeenCalledWith(expect.stringMatching(/^c\//))
    expect(bucket.delete).toHaveBeenCalledWith('vella')
  })

  it("avisa si la imatge no és vàlida o no s'ha pogut pujar", async () => {
    const guarda = vi.fn()
    expect(await imatges.aplicaCanvi(env, 'usuari', 'c', { fitxer: fitxerDe([0]), treu: false }, guarda)).toBe(
      "Les dades s'han desat, però la imatge no: La imatge ha de ser JPG, PNG o WEBP."
    )
    bucket.put.mockRejectedValue(new Error('R2 caigut'))
    expect(await imatges.aplicaCanvi(env, 'usuari', 'c', { fitxer: fitxerDe(PNG), treu: false }, guarda)).toBe(
      "Les dades s'han desat, però la imatge no s'ha pogut pujar. Torna-ho a provar."
    )
    expect(guarda).not.toHaveBeenCalled()
  })

  it('si no es pot guardar la clau, esborra la imatge pujada i torna a llançar l\'error', async () => {
    const error = new Error('BD')
    const guarda = vi.fn(async () => {
      throw error
    })
    await expect(
      imatges.aplicaCanvi(env, 'usuari', 'c', { fitxer: fitxerDe(PNG), treu: false }, guarda)
    ).rejects.toBe(error)
    expect(bucket.delete).toHaveBeenCalledWith(expect.stringMatching(/^c\//))
  })
})

describe('esborra i esborraCarpeta', () => {
  it('esborra no fa res sense clau i no falla si l\'R2 falla', async () => {
    await imatges.esborra(env, null)
    expect(bucket.delete).not.toHaveBeenCalled()
    bucket.delete.mockRejectedValue(new Error('x'))
    await expect(imatges.esborra(env, 'a')).resolves.toBeUndefined()
    expect(console.error).toHaveBeenCalled()
  })

  it('esborraCarpeta va pàgina a pàgina', async () => {
    bucket.list
      .mockResolvedValueOnce({ objects: [{ key: 'e/1/a' }, { key: 'e/1/b' }], truncated: true, cursor: 'c2' })
      .mockResolvedValueOnce({ objects: [], truncated: false, cursor: undefined })
    await imatges.esborraCarpeta(env, 'e/1')
    expect(bucket.list).toHaveBeenNthCalledWith(1, { prefix: 'e/1/', cursor: undefined })
    expect(bucket.list).toHaveBeenNthCalledWith(2, { prefix: 'e/1/', cursor: 'c2' })
    expect(bucket.delete).toHaveBeenCalledTimes(1)
    expect(bucket.delete).toHaveBeenCalledWith(['e/1/a', 'e/1/b'])
  })

  it("esborraCarpeta no falla si l'R2 falla", async () => {
    bucket.list.mockRejectedValue(new Error('x'))
    await expect(imatges.esborraCarpeta(env, 'e/1')).resolves.toBeUndefined()
    expect(console.error).toHaveBeenCalled()
  })
})

describe('fitxer', () => {
  it('null si no hi ha clau o objecte', async () => {
    expect(await imatges.fitxer(env, null)).toBeNull()
    expect(await imatges.fitxer(env, 'no-hi-es')).toBeNull()
  })

  it('retorna els bytes amb el tipus guardat, o un de genèric', async () => {
    bucket.get.mockResolvedValueOnce({ body: 'bytes', httpMetadata: { contentType: 'image/png' } })
    const res = (await imatges.fitxer(env, 'a'))!
    expect(res.headers.get('Content-Type')).toBe('image/png')
    expect(res.headers.get('Cache-Control')).toBe('private, no-store')
    expect(await res.text()).toBe('bytes')

    bucket.get.mockResolvedValueOnce({ body: 'b' })
    expect((await imatges.fitxer(env, 'b'))!.headers.get('Content-Type')).toBe('application/octet-stream')
  })
})
