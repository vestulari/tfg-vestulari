// Tests de l'autenticació de la web (apps/web/src/auth): la sessió, les rutes protegides,
// l'usuari carregat i el canvi de contrasenya. Supabase és el fals del setup.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { UsuariDto } from '@tfg-vestulari/shared'
import { supabase } from '@web/lib/supabase'
import { usuariApi } from '@web/adapters/api/UsuariApi'
import { AuthProvider, useAuth, useTancaSessio } from '@web/auth/AuthProvider'
import { RequireAuth } from '@web/auth/RequireAuth'
import { UsuariProvider, useUsuari } from '@web/auth/UsuariProvider'
import { canviaContrasenya } from '@web/auth/CanviaContrasenya'

vi.mock('@web/adapters/api/UsuariApi', () => ({ usuariApi: { getMe: vi.fn() } }))

const usuari: UsuariDto = { id: 'u1', nom: 'Marc', imatgeUrl: null, email: 'm@exemple.cat', invitacionsPendents: 0 }

// Mostra la ruta on som, per veure on ens ha enviat la navegació
function OnSom() {
  const l = useLocation()
  return <p>ruta {l.pathname}</p>
}

beforeEach(() => {
  vi.mocked(usuariApi.getMe).mockResolvedValue(usuari)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('AuthProvider', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter>
      <AuthProvider>{children}</AuthProvider>
    </MemoryRouter>
  )

  it('carrega la sessió i la segueix quan canvia', async () => {
    const { result, unmount } = renderHook(() => useAuth(), { wrapper })
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.user).toEqual({ id: 'u1' })

    // Supabase avisa que s'ha tancat la sessió
    const avisa = vi.mocked(supabase.auth.onAuthStateChange).mock.calls[0][0]
    act(() => void avisa('SIGNED_OUT', null))
    expect(result.current.session).toBeNull()
    expect(result.current.user).toBeNull()

    await act(() => result.current.signOut())
    expect(supabase.auth.signOut).toHaveBeenCalled()

    // En desmuntar-se, deixa d'escoltar
    const { unsubscribe } = vi.mocked(supabase.auth.onAuthStateChange).mock.results[0].value.data.subscription
    unmount()
    expect(unsubscribe).toHaveBeenCalled()
  })

  it('useAuth peta fora del provider', () => {
    expect(() => renderHook(() => useAuth())).toThrow("useAuth s'ha d'usar dins d'AuthProvider")
  })

  it('tancar la sessió primer porta a la landing i després tanca', async () => {
    let tanca: () => void = () => {}
    function Boto() {
      tanca = useTancaSessio()
      return null
    }
    render(
      <MemoryRouter initialEntries={['/compte']}>
        <AuthProvider>
          <Boto />
          <OnSom />
        </AuthProvider>
      </MemoryRouter>
    )
    expect(screen.getByText('ruta /compte')).toBeInTheDocument()
    act(() => tanca())
    expect(screen.getByText('ruta /')).toBeInTheDocument()
    expect(supabase.auth.signOut).toHaveBeenCalled()
  })
})

describe('RequireAuth', () => {
  function app() {
    return render(
      <MemoryRouter initialEntries={['/inici']}>
        <AuthProvider>
          <Routes>
            <Route element={<RequireAuth />}>
              <Route path="/inici" element={<p>pantalla privada</p>} />
            </Route>
            <Route path="/login" element={<OnSom />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    )
  }

  it('mentre carrega espera, i amb sessió mostra la pantalla i carrega l\'usuari', async () => {
    app()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByText('pantalla privada')).toBeInTheDocument()
    expect(usuariApi.getMe).toHaveBeenCalled()
  })

  it('sense sessió envia al login', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null }, error: null } as never)
    app()
    expect(await screen.findByText('ruta /login')).toBeInTheDocument()
  })
})

describe('UsuariProvider', () => {
  const wrapper = ({ children }: { children: ReactNode }) => <UsuariProvider>{children}</UsuariProvider>

  it("carrega l'usuari, el pot recarregar i substituir", async () => {
    const { result } = renderHook(() => useUsuari(), { wrapper })
    expect(result.current.usuari).toBeNull()
    await waitFor(() => expect(result.current.usuari).toEqual(usuari))

    vi.mocked(usuariApi.getMe).mockResolvedValue({ ...usuari, invitacionsPendents: 2 })
    await act(() => result.current.recarrega())
    expect(result.current.usuari?.invitacionsPendents).toBe(2)

    act(() => result.current.estableix({ ...usuari, nom: 'Nou' }))
    expect(result.current.usuari?.nom).toBe('Nou')
  })

  it("si no es pot carregar, ho diu, i en recarregar bé l'error desapareix", async () => {
    vi.mocked(usuariApi.getMe).mockRejectedValueOnce(new Error('xarxa'))
    const { result } = renderHook(() => useUsuari(), { wrapper })
    await waitFor(() => expect(result.current.error).toBe(true))
    await act(() => result.current.recarrega())
    expect(result.current.error).toBe(false)
  })

  it('useUsuari peta fora del provider', () => {
    expect(() => renderHook(() => useUsuari())).toThrow("useUsuari s'ha d'usar dins d'UsuariProvider")
  })
})

describe('canviaContrasenya', () => {
  const signIn = () => vi.mocked(supabase.auth.signInWithPassword)
  const update = () => vi.mocked(supabase.auth.updateUser)

  it("comprova l'actual i la canvia", async () => {
    signIn().mockResolvedValue({ error: null } as never)
    update().mockResolvedValue({ error: null } as never)
    expect(await canviaContrasenya('m@exemple.cat', 'Vella1!a', 'Nova1!aa')).toEqual({ ok: true })
    expect(signIn()).toHaveBeenCalledWith({ email: 'm@exemple.cat', password: 'Vella1!a' })
    expect(update()).toHaveBeenCalledWith({ password: 'Nova1!aa' })
  })

  it("si l'actual no és bona, no la canvia", async () => {
    signIn().mockResolvedValue({ error: { message: 'Invalid' } } as never)
    expect(await canviaContrasenya('a', 'b', 'c')).toEqual({ ok: false, error: 'La contrasenya actual no és correcta.' })
    expect(update()).not.toHaveBeenCalled()
  })

  it.each([
    ['same_password', "La nova contrasenya ha de ser diferent de l'actual."],
    ['weak_password', 'La nova contrasenya no compleix els requisits de seguretat.'],
    ['altre', 'missatge de Supabase'],
  ])('errors de Supabase en canviar-la (%s)', async (code, missatge) => {
    signIn().mockResolvedValue({ error: null } as never)
    update().mockResolvedValue({ error: { code, message: 'missatge de Supabase' } } as never)
    expect(await canviaContrasenya('a', 'b', 'c')).toEqual({ ok: false, error: missatge })
  })
})
