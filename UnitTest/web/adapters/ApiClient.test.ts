// Tests del client de l'API (apps/web/src/adapters/api/ApiClient.ts): el token, les capçaleres,
// els cossos amb imatge i els errors. fetch és simulat: no surt cap petició.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, apiFitxer, cosAmbImatge } from '@web/adapters/api/ApiClient'
import { supabase } from '@web/lib/supabase'

const fetchFals = vi.fn<typeof fetch>()
beforeEach(() => vi.stubGlobal('fetch', fetchFals))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

// La petició que s'ha fet: l'URL i les opcions
const peticio = () => {
  const [url, init] = fetchFals.mock.calls[0]
  return { url, init: init!, headers: init!.headers as Headers }
}

describe('cosAmbImatge', () => {
  it('sense canvi d\'imatge és JSON', () => {
    expect(cosAmbImatge({ nom: 'A' }, null)).toBe('{"nom":"A"}')
  })
  it('amb imatge nova o per treure-la és un formulari', () => {
    const fitxer = new File(['x'], 'f.webp')
    const amb = cosAmbImatge({ nom: 'A' }, fitxer) as FormData
    expect(amb.get('dades')).toBe('{"nom":"A"}')
    expect((amb.get('imatge') as File).name).toBe('f.webp')
    const treu = cosAmbImatge({}, 'treu') as FormData
    expect(treu.get('treuImatge')).toBe('1')
    expect(treu.has('imatge')).toBe(false)
  })
})

describe('api', () => {
  it("afegeix el token i retorna el JSON", async () => {
    fetchFals.mockResolvedValue(Response.json({ id: 1 }))
    expect(await api('/me')).toEqual({ id: 1 })
    const { url, headers } = peticio()
    expect(url).toBe('https://api.test/me')
    expect(headers.get('Authorization')).toBe('Bearer token-de-prova')
    expect(headers.has('Content-Type')).toBe(false)
  })

  it('posa Content-Type JSON només si hi ha cos que no és un formulari i no en porta', async () => {
    fetchFals.mockImplementation(async () => Response.json({}))
    await api('/a', { method: 'POST', body: '{}' })
    expect(peticio().headers.get('Content-Type')).toBe('application/json')

    fetchFals.mockClear()
    await api('/a', { method: 'POST', body: new FormData() })
    expect(peticio().headers.has('Content-Type')).toBe(false)

    fetchFals.mockClear()
    await api('/a', { method: 'POST', body: 'x', headers: { 'Content-Type': 'text/plain' } })
    expect(peticio().headers.get('Content-Type')).toBe('text/plain')
  })

  it('sense sessió no envia token', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null }, error: null } as never)
    fetchFals.mockResolvedValue(Response.json({}))
    await api('/me')
    expect(peticio().headers.has('Authorization')).toBe(false)
  })

  it('un 204 no té cos', async () => {
    fetchFals.mockResolvedValue(new Response(null, { status: 204 }))
    expect(await api('/x', { method: 'DELETE' })).toBeUndefined()
  })

  it("els errors porten el codi i el missatge del servidor", async () => {
    fetchFals.mockResolvedValue(Response.json({ error: 'No hi tens accés.' }, { status: 403 }))
    const e = await api('/x').catch((e) => e)
    expect(e).toBeInstanceOf(ApiError)
    expect(e).toMatchObject({ status: 403, message: 'No hi tens accés.' })
  })

  it("si l'error no té missatge, fa servir el text de l'estat o 'Error'", async () => {
    fetchFals.mockResolvedValue(new Response('no és json', { status: 500, statusText: 'Internal Server Error' }))
    await expect(api('/x')).rejects.toMatchObject({ status: 500, message: 'Internal Server Error' })
    fetchFals.mockResolvedValue(Response.json({ error: 42 }, { status: 502 }))
    await expect(api('/x')).rejects.toMatchObject({ status: 502, message: 'Error' })
  })
})

describe('sessió caducada', () => {
  const sessio = (token: string | null) =>
    ({ data: { session: token ? { access_token: token } : null }, error: null }) as never
  const noAutoritzat = () => Response.json({ error: 'La sessió ha caducat.' }, { status: 401 })

  it('renova la sessió i torna a fer la crida amb el token nou', async () => {
    vi.mocked(supabase.auth.refreshSession).mockResolvedValue(sessio('token-nou'))
    fetchFals.mockResolvedValueOnce(noAutoritzat()).mockResolvedValueOnce(Response.json({ id: 1 }))
    const cos = new FormData()
    expect(await api('/x', { method: 'POST', body: cos })).toEqual({ id: 1 })
    expect(fetchFals).toHaveBeenCalledTimes(2)
    const [, segona] = fetchFals.mock.calls[1]
    expect((segona!.headers as Headers).get('Authorization')).toBe('Bearer token-nou')
    expect(segona!.body).toBe(cos)
    expect(supabase.auth.signOut).not.toHaveBeenCalled()
  })

  it("si no es pot renovar o tampoc val, tanca la sessió i ho deixa marcat per al login", async () => {
    vi.mocked(supabase.auth.refreshSession).mockResolvedValue(sessio(null))
    fetchFals.mockResolvedValue(noAutoritzat())
    await expect(api('/x')).rejects.toMatchObject({ status: 401, message: 'La teva sessió ha caducat. Torna a iniciar sessió.' })
    expect(fetchFals).toHaveBeenCalledTimes(1)
    expect(supabase.auth.signOut).toHaveBeenCalled()
    expect(sessionStorage.getItem('vestulari:sessio-caducada')).toBe('1')
    sessionStorage.clear()

    fetchFals.mockClear()
    vi.mocked(supabase.auth.refreshSession).mockResolvedValue(sessio('token-nou'))
    await expect(api('/x')).rejects.toMatchObject({ status: 401 })
    expect(fetchFals).toHaveBeenCalledTimes(2)
    sessionStorage.clear()
  })

  it('sense sessió no prova de renovar-la: és un error normal', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue(sessio(null))
    fetchFals.mockResolvedValue(noAutoritzat())
    await expect(api('/x')).rejects.toMatchObject({ status: 401, message: 'La sessió ha caducat.' })
    expect(supabase.auth.refreshSession).not.toHaveBeenCalled()
  })
})

describe('apiFitxer', () => {
  it('retorna el fitxer com a Blob', async () => {
    fetchFals.mockResolvedValue(new Response('bytes'))
    expect((await apiFitxer('/f')).size).toBe(5)
  })
})

describe('configuració', () => {
  it('peta si falta VITE_API_URL', async () => {
    vi.stubEnv('VITE_API_URL', '')
    vi.resetModules()
    await expect(import('@web/adapters/api/ApiClient')).rejects.toThrow('Falta VITE_API_URL')
  })
})
