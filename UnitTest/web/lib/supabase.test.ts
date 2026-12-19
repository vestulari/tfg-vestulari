// Tests del creador del client de Supabase (apps/web/src/lib/supabase.ts).
// Aquí es fa servir el fitxer de debò (no el fals del setup), però sense crear cap client real.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { createClient } from '@supabase/supabase-js'

vi.unmock('@web/lib/supabase')
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({ fals: true })) }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('supabase', () => {
  it("crea el client amb l'URL i la clau de l'entorn", async () => {
    const { supabase } = await import('@web/lib/supabase')
    expect(createClient).toHaveBeenCalledWith('https://supabase.test', 'clau-anonima')
    expect(supabase).toEqual({ fals: true })
  })

  it('peta si falta alguna variable', async () => {
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    await expect(import('@web/lib/supabase')).rejects.toThrow('Falten VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY')
  })
})
