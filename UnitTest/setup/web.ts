// Preparació comuna dels tests de la web: els matchers de Testing Library, netejar la pantalla
// després de cada test, un client de Supabase fals (perquè cap test faci crides reals), i el que falta
// a jsdom (els <dialog> i PointerEvent).

import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { supabase } from '@web/lib/supabase'

vi.mock('@web/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
      signOut: vi.fn(),
      refreshSession: vi.fn(),
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      updateUser: vi.fn(),
    },
  },
}))

// Per defecte, hi ha una sessió amb un token i res falla
beforeEach(() => {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session: { access_token: 'token-de-prova', user: { id: 'u1' } } },
    error: null,
  } as never)
  vi.mocked(supabase.auth.onAuthStateChange).mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  } as never)
  vi.mocked(supabase.auth.signOut).mockResolvedValue({ error: null })
})

afterEach(() => cleanup())

// jsdom no sap obrir ni tancar els <dialog>: aquí només es marquen com a oberts o tancats
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.setAttribute('open', '')
}
HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
  this.removeAttribute('open')
  this.dispatchEvent(new Event('close'))
}

// jsdom tampoc té PointerEvent: n'hi ha prou amb un MouseEvent (que ja té button i clientY)
if (typeof window.PointerEvent === 'undefined') {
  window.PointerEvent = class PointerEvent extends MouseEvent {} as typeof window.PointerEvent
}
