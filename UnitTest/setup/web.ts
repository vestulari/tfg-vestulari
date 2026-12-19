// Preparació comuna dels tests de la web: els matchers de Testing Library, netejar la pantalla
// després de cada test i un client de Supabase fals, perquè cap test faci crides reals.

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
      signInWithPassword: vi.fn(),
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
