// Creador del client de l'API.
// Es dedica a fer les crides a l'API i afegir el token d'autentificació. Si la sessió ha caducat, la renova i
// torna a fer la crida; si no es pot renovar, tanca la sessió i la pantalla de login avisa de per què.

import { supabase } from '../../lib/supabase'

const API_URL = import.meta.env.VITE_API_URL

if (!API_URL) {
  throw new Error('Falta VITE_API_URL')
}

// Què es vol fer amb la imatge en desar unes dades: posar-ne una de nova, treure la que hi ha, o res (null)
export type CanviImatge = File | 'treu' | null

// Prepara el cos d'una petició que desa dades i, si cal, la imatge, tot en una sola crida.
// Sense canvi d'imatge és JSON normal. Amb canvi, és un formulari amb les dades (JSON) i la imatge,
// o amb treuImatge per treure-la.
export function cosAmbImatge(dades: unknown, imatge: CanviImatge): BodyInit {
  if (imatge === null) return JSON.stringify(dades)
  const cos = new FormData()
  cos.append('dades', JSON.stringify(dades))
  if (imatge === 'treu') cos.append('treuImatge', '1')
  else cos.append('imatge', imatge)
  return cos
}

// El missatge quan la sessió ha caducat i no s'ha pogut renovar
export const SESSIO_CADUCADA = 'La teva sessió ha caducat. Torna a iniciar sessió.'
// La marca que deixa el client perquè la pantalla de login expliqui per què s'hi ha anat a parar
export const MARCA_SESSIO_CADUCADA = 'vestulari:sessio-caducada'

// Error d'una crida a l'API: porta el codi HTTP i el missatge que ha enviat el servidor
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Fa una crida a l'API amb el token de la sessió. Respecta les capçaleres que li passin.
// Si el cos és un FormData (per pujar fitxers), el Content-Type el posa el navegador.
// Si la resposta és un error, llença un ApiError.
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await crida(path, init)
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

// Com api(), però la resposta és un fitxer (per exemple, una imatge) en lloc de JSON
export async function apiFitxer(path: string): Promise<Blob> {
  return (await crida(path)).blob()
}

// Fa la petició amb un token concret (o sense, si no n'hi ha)
function envia(path: string, init: RequestInit, token: string | undefined): Promise<Response> {
  const headers = new Headers(init.headers)
  if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return fetch(`${API_URL}${path}`, { ...init, headers })
}

// Fa la petició amb el token i, si la resposta és un error, llença un ApiError amb el missatge del servidor.
// Si l'API diu que la sessió no val (401), la renova i ho torna a provar un cop. Si tampoc, tanca la sessió:
// la ruta protegida porta al login, que en tornar a entrar torna a la mateixa pantalla.
async function crida(path: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token

  let res = await envia(path, init, token)
  if (res.status === 401 && token) {
    const { data: renovada } = await supabase.auth.refreshSession()
    const nou = renovada.session?.access_token
    if (nou) res = await envia(path, init, nou)
    if (!nou || res.status === 401) {
      sessionStorage.setItem(MARCA_SESSIO_CADUCADA, '1')
      await supabase.auth.signOut()
      throw new ApiError(401, SESSIO_CADUCADA)
    }
  }

  if (!res.ok) {
    let missatge = res.statusText || 'Error'
    try {
      const cos = (await res.json()) as { error?: unknown }
      if (typeof cos.error === 'string') missatge = cos.error
    } catch {
      // la resposta no era JSON
    }
    throw new ApiError(res.status, missatge)
  }
  return res
}