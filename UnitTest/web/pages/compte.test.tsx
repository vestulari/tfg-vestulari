// Tests de les pantalles de l'usuari (apps/web/src/pages): LogIn (entrar i registrar-se), Compte
// (foto, nom i contrasenya) i les invitacions (llista i detall). Supabase i l'API són simulats.

import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { supabase } from '@web/lib/supabase'
import { ApiError } from '@web/adapters/api/ApiClient'
import { usuariApi } from '@web/adapters/api/UsuariApi'
import { invitacioApi } from '@web/adapters/api/InvitacioAPI'
import { useAuth, useTancaSessio } from '@web/auth/AuthProvider'
import { useUsuari } from '@web/auth/UsuariProvider'
import { canviaContrasenya } from '@web/auth/CanviaContrasenya'
import { comprimeix } from '@web/lib/imatges'
import LogIn from '@web/pages/LogIn'
import Compte from '@web/pages/Compte'
import Invitacions from '@web/pages/Invitacions'
import InvitacioDetall from '@web/pages/InvitacioDetall'
import { USUARI, estatNavegacio, muntaPagina, ubicacio } from './ajudes'

// Sense sessió (per a la pantalla d'entrar)
const senseSessio = () => vi.mocked(useAuth).mockReturnValue({ session: null, loading: false, user: null } as never)
const errorAuth = (code: string) => ({ error: { code, message: code, __isAuthError: true, name: 'AuthApiError' } })

describe('LogIn', () => {
  const munta = (estat?: unknown) => muntaPagina(<LogIn />, { patro: '/login', ruta: '/login', estat })
  const omple = async (email: string, pass: string) => {
    await userEvent.type(screen.getByLabelText('Correu electrònic'), email)
    await userEvent.type(screen.getByLabelText('Contrasenya'), pass)
  }

  it("amb sessió, va on es volia anar o a l'inici", () => {
    const { unmount } = munta({ from: { pathname: '/compte', search: '?a', hash: '#b' } })
    expect(ubicacio()).toBe('/compte?a')
    unmount()
    const segon = munta({ from: { pathname: '/login', search: '', hash: '' } })
    expect(ubicacio()).toBe('/inici')
    segon.unmount()
    munta()
    expect(ubicacio()).toBe('/inici')
  })

  it("si s'hi arriba perquè la sessió ha caducat, ho explica un sol cop", () => {
    senseSessio()
    sessionStorage.setItem('vestulari:sessio-caducada', '1')
    const { unmount } = munta()
    expect(screen.getByRole('status')).toHaveTextContent('La teva sessió ha caducat. Torna a iniciar sessió.')
    expect(sessionStorage.getItem('vestulari:sessio-caducada')).toBeNull()
    unmount()
    munta()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('entra amb el correu i la contrasenya', async () => {
    senseSessio()
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({ error: null } as never)
    munta()
    expect(screen.getByRole('heading', { name: 'Inicia la sessió' })).toBeInTheDocument()
    await omple('a@b.cat', 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'Entra' }))
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.cat', password: 'secret' })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it.each([
    ['invalid_credentials', 'El correu o la contrasenya no són correctes.'],
    ['email_not_confirmed', "Encara no has confirmat el correu. Revisa la safata d'entrada (i el correu brossa)."],
    ['user_banned', 'Aquest compte està bloquejat.'],
    ['user_already_exists', 'Ja hi ha un compte amb aquest correu. Prova d\'iniciar sessió.'],
    ['email_exists', 'Ja hi ha un compte amb aquest correu. Prova d\'iniciar sessió.'],
    ['weak_password', 'La contrasenya no compleix els requisits de seguretat.'],
    ['email_address_invalid', 'El correu no és vàlid. Revisa que estigui ben escrit.'],
    ['validation_failed', 'El correu no és vàlid. Revisa que estigui ben escrit.'],
    ['email_address_not_authorized', 'Ara mateix no podem enviar correus a aquesta adreça.'],
    ['signup_disabled', 'Ara mateix no es poden crear comptes nous.'],
    ['email_provider_disabled', 'Ara mateix no es poden crear comptes nous.'],
    ['over_email_send_rate_limit', "S'han enviat massa correus. Espera una estona abans de tornar-ho a provar."],
    ['over_request_rate_limit', "Massa intents. Torna-ho a provar d'aquí una estona."],
    ['request_timeout', 'El servidor ha tardat massa a respondre. Torna-ho a provar.'],
    ['hook_timeout', 'El servidor ha tardat massa a respondre. Torna-ho a provar.'],
    ['hook_timeout_after_retry', 'El servidor ha tardat massa a respondre. Torna-ho a provar.'],
    ['un_altre', 'Hi ha hagut un error inesperat. Torna-ho a provar.'],
  ])("tradueix l'error %s", async (code, missatge) => {
    senseSessio()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue(errorAuth(code) as never)
    munta()
    await omple('a@b.cat', 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Entra' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(missatge)
  })

  it('sense connexió ho diu', async () => {
    senseSessio()
    vi.mocked(supabase.auth.signInWithPassword).mockResolvedValue({
      error: { __isAuthError: true, name: 'AuthRetryableFetchError', message: 'fetch' },
    } as never)
    munta()
    await omple('a@b.cat', 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Entra' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut connectar amb el servidor.")
  })

  it('registre: valida el nom i la contrasenya, crea el compte i demana confirmar el correu', async () => {
    senseSessio()
    vi.mocked(supabase.auth.signUp).mockResolvedValue({ data: { session: null }, error: null } as never)
    munta()
    await userEvent.click(screen.getByRole('button', { name: "No tens compte? Registra't" }))
    expect(screen.getByRole('heading', { name: 'Crea un compte' })).toBeInTheDocument()
    await omple('a@b.cat', 'feble')
    // El navegador ja obliga a escriure un nom: aquí es prova un nom amb un espai al davant
    await userEvent.type(screen.getByLabelText("Nom d'usuari"), ' Marc')
    await userEvent.click(screen.getByRole('button', { name: 'Crea el compte' }))
    expect(screen.getByRole('alert')).toHaveTextContent('El nom no pot començar ni acabar amb un espai.')
    await userEvent.clear(screen.getByLabelText("Nom d'usuari"))
    await userEvent.type(screen.getByLabelText("Nom d'usuari"), 'Marc')
    await userEvent.click(screen.getByRole('button', { name: 'Crea el compte' }))
    expect(screen.getByRole('alert')).toHaveTextContent('La contrasenya no compleix tots els requisits.')
    await userEvent.type(screen.getByLabelText('Contrasenya'), 'A1!aaaaa')
    await userEvent.click(screen.getByRole('button', { name: 'Crea el compte' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Revisa el correu per confirmar el compte.')
    expect(supabase.auth.signUp).toHaveBeenCalledWith({
      email: 'a@b.cat',
      password: 'febleA1!aaaaa',
      options: { data: { full_name: 'Marc' }, emailRedirectTo: `${window.location.origin}/inici` },
    })

    // Tornar a entrar treu els missatges
    await userEvent.click(screen.getByRole('button', { name: 'Ja tens compte? Entra' }))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it("registre amb sessió directa (sense confirmar) o amb error", async () => {
    senseSessio()
    vi.mocked(supabase.auth.signUp)
      .mockResolvedValueOnce({ data: { session: {} }, error: null } as never)
      .mockResolvedValueOnce({ data: {}, ...errorAuth('email_exists') } as never)
    munta()
    await userEvent.click(screen.getByRole('button', { name: "No tens compte? Registra't" }))
    await userEvent.type(screen.getByLabelText("Nom d'usuari"), 'Marc')
    await omple('a@b.cat', 'A1!aaaaa')
    await userEvent.click(screen.getByRole('button', { name: 'Crea el compte' }))
    expect(screen.queryByRole('status')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Crea el compte' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ja hi ha un compte amb aquest correu.')
  })

  it('mentre carrega la sessió, mostra el formulari', () => {
    vi.mocked(useAuth).mockReturnValue({ session: {}, loading: true } as never)
    munta()
    expect(screen.getByRole('button', { name: 'Entra' })).toBeInTheDocument()
  })
})

describe('Compte', () => {
  const munta = () => muntaPagina(<Compte />, { patro: '/compte', ruta: '/compte' })
  const usuariAmb = (u: Partial<typeof USUARI> | null, error = false) => {
    const estableix = vi.fn()
    vi.mocked(useUsuari).mockReturnValue({ usuari: u && { ...USUARI, ...u }, error, recarrega: vi.fn(), estableix })
    return estableix
  }
  const fitxer = () => document.querySelector<HTMLInputElement>('input[type=file]')!
  const foto = new File(['x'], 'jo.png', { type: 'image/png' })

  it('carregant, o si no es pot carregar', () => {
    usuariAmb(null)
    const { unmount } = munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    unmount()
    usuariAmb(null, true)
    munta()
    expect(screen.getByRole('alert')).toHaveTextContent("No s'han pogut carregar les dades del compte.")
  })

  it("mostra el correu, i tanca la sessió", async () => {
    const tanca = vi.fn()
    vi.mocked(useTancaSessio).mockReturnValue(tanca)
    munta()
    expect(screen.getByText('marc@exemple.cat')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/inici')
    await userEvent.click(screen.getByRole('button', { name: 'Tancar sessió' }))
    expect(tanca).toHaveBeenCalled()
  })

  it("sense correu a la sessió, fa servir el de l'usuari; sense cap, buit", () => {
    vi.mocked(useAuth).mockReturnValue({ user: null } as never)
    const { unmount } = munta()
    expect(screen.getByText('marc@exemple.cat')).toBeInTheDocument()
    unmount()
    usuariAmb({ email: null })
    munta()
    expect(document.querySelector('.compte__correu')).toBeEmptyDOMElement()
  })

  it('els comptes de Google no veuen la contrasenya', () => {
    vi.mocked(useAuth).mockReturnValue({ user: { email: 'g@x.com', identities: [{ provider: 'google' }] } } as never)
    munta()
    expect(screen.queryByRole('heading', { name: 'Contrasenya' })).toBeNull()
  })

  it('afegeix una foto: la comprimeix i la puja', async () => {
    const estableix = usuariAmb({})
    let acaba: (v: unknown) => void = () => {}
    vi.mocked(comprimeix).mockReturnValue(new Promise((r) => (acaba = r)) as never)
    vi.mocked(usuariApi.canviaImatge).mockResolvedValue({ ...USUARI, imatgeUrl: 'https://img/u' })
    munta()
    await userEvent.upload(fitxer(), foto)
    expect(screen.getByRole('button', { name: 'Preparant la foto…' })).toBeDisabled()
    // Mentre es prepara, una altra foto no fa res
    await userEvent.upload(fitxer(), foto)
    expect(comprimeix).toHaveBeenCalledTimes(1)
    acaba({ ok: true, fitxer: new File(['c'], 'imatge.webp') })
    expect(await screen.findByRole('status')).toHaveTextContent('Foto actualitzada.')
    expect(comprimeix).toHaveBeenCalledWith(foto, 'usuari')
    expect(estableix).toHaveBeenCalledWith({ ...USUARI, imatgeUrl: 'https://img/u' })
  })

  it("mentre puja ho diu, i els errors de la foto", async () => {
    vi.mocked(comprimeix).mockResolvedValue({ ok: true, fitxer: new File(['c'], 'imatge.webp') })
    let falla: (e: unknown) => void = () => {}
    vi.mocked(usuariApi.canviaImatge).mockReturnValueOnce(new Promise((_, r) => (falla = r)))
    munta()
    await userEvent.upload(fitxer(), foto)
    expect(await screen.findByRole('button', { name: 'Pujant…' })).toBeDisabled()
    falla(new ApiError(413, 'Massa gran'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Massa gran')

    vi.mocked(usuariApi.canviaImatge).mockRejectedValueOnce(new Error('x'))
    await userEvent.upload(fitxer(), foto)
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut pujar la foto.")

    vi.mocked(comprimeix).mockResolvedValue({ ok: false, error: 'No és una imatge' })
    await userEvent.upload(fitxer(), foto)
    expect(await screen.findByRole('alert')).toHaveTextContent('No és una imatge')
  })

  it('treu la foto', async () => {
    const estableix = usuariAmb({ imatgeUrl: 'https://img/u' })
    let acaba: (v: unknown) => void = () => {}
    vi.mocked(usuariApi.treuImatge).mockReturnValueOnce(new Promise((r) => (acaba = r)) as never)
    munta()
    expect(screen.getByRole('button', { name: 'Canviar la foto' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Treure la foto' }))
    expect(screen.getByRole('button', { name: 'Traient…' })).toBeDisabled()
    acaba(USUARI)
    expect(await screen.findByRole('status')).toHaveTextContent('Foto treta.')
    expect(estableix).toHaveBeenCalledWith(USUARI)

    vi.mocked(usuariApi.treuImatge).mockRejectedValueOnce(new ApiError(500, 'Ha fallat')).mockRejectedValueOnce(new Error('x'))
    await userEvent.click(screen.getByRole('button', { name: 'Treure la foto' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ha fallat')
    await userEvent.click(screen.getByRole('button', { name: 'Treure la foto' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut treure la foto.")
  })

  it("mentre treu la foto, no se'n pot posar una altra", async () => {
    usuariAmb({ imatgeUrl: 'https://img/u' })
    vi.mocked(usuariApi.treuImatge).mockReturnValue(new Promise(() => {}))
    munta()
    await userEvent.click(screen.getByRole('button', { name: 'Treure la foto' }))
    await userEvent.upload(fitxer(), foto)
    expect(comprimeix).not.toHaveBeenCalled()
  })

  it('canvia el nom (validant-lo) i mostra els errors', async () => {
    const estableix = usuariAmb({})
    vi.mocked(usuariApi.canviaNom).mockResolvedValueOnce({ ...USUARI, nom: 'Pau' })
    munta()
    const nom = screen.getByLabelText("Nom d'usuari")
    const desa = screen.getByRole('button', { name: 'Desar el nom' })
    expect(nom).toHaveValue('Marc')
    expect(desa).toBeDisabled()
    await userEvent.clear(nom)
    expect(screen.getByRole('alert')).toHaveTextContent("El nom d'usuari és obligatori.")
    await userEvent.type(nom, 'Pau')
    await userEvent.click(desa)
    expect(await screen.findByRole('status')).toHaveTextContent('Nom actualitzat.')
    expect(usuariApi.canviaNom).toHaveBeenCalledWith('Pau')
    expect(estableix).toHaveBeenCalledWith({ ...USUARI, nom: 'Pau' })

    vi.mocked(usuariApi.canviaNom).mockRejectedValueOnce(new ApiError(400, 'Nom no vàlid')).mockRejectedValueOnce(new Error('x'))
    await userEvent.type(nom, 'l')
    await userEvent.click(desa)
    expect(await screen.findByRole('alert')).toHaveTextContent('Nom no vàlid')
    await userEvent.click(desa)
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut desar el nom.")
  })

  it("si l'usuari arriba més tard, omple el nom; enviar sense canvis no fa res", async () => {
    usuariAmb(null)
    const { rerender } = munta()
    usuariAmb({})
    rerender(<></>)
    munta()
    expect(screen.getByLabelText("Nom d'usuari")).toHaveValue('Marc')
    // Enviar el formulari amb Enter sense haver canviat res
    await userEvent.type(screen.getByLabelText("Nom d'usuari"), '{Enter}')
    expect(usuariApi.canviaNom).not.toHaveBeenCalled()
  })

  it('canvia la contrasenya: comprova que coincideixin i que sigui nova', async () => {
    vi.mocked(canviaContrasenya).mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, error: 'Actual incorrecta' })
    munta()
    const canvia = screen.getByRole('button', { name: 'Canviar la contrasenya' })
    await userEvent.type(screen.getByLabelText('Contrasenya actual'), 'Vella1!a')
    await userEvent.type(screen.getByLabelText('Nova contrasenya'), 'Vella1!a')
    expect(screen.getByRole('alert')).toHaveTextContent("La nova contrasenya ha de ser diferent de l'actual.")
    await userEvent.clear(screen.getByLabelText('Nova contrasenya'))
    await userEvent.type(screen.getByLabelText('Nova contrasenya'), 'Nova1!aa')
    await userEvent.type(screen.getByLabelText('Repeteix la nova contrasenya'), 'Nova1!a')
    expect(screen.getByRole('alert')).toHaveTextContent('Les contrasenyes no coincideixen.')
    expect(canvia).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Repeteix la nova contrasenya'), 'a')
    await userEvent.click(canvia)
    expect(await screen.findByRole('status')).toHaveTextContent('Contrasenya actualitzada.')
    expect(canviaContrasenya).toHaveBeenCalledWith('marc@exemple.cat', 'Vella1!a', 'Nova1!aa')
    expect(screen.getByLabelText('Contrasenya actual')).toHaveValue('')

    await userEvent.type(screen.getByLabelText('Contrasenya actual'), 'X')
    await userEvent.type(screen.getByLabelText('Nova contrasenya'), 'Nova1!aa')
    await userEvent.type(screen.getByLabelText('Repeteix la nova contrasenya'), 'Nova1!aa')
    await userEvent.click(canvia)
    expect(await screen.findByRole('alert')).toHaveTextContent('Actual incorrecta')

    // Enviar amb Enter quan no es pot no fa res
    await userEvent.clear(screen.getByLabelText('Contrasenya actual'))
    await userEvent.type(screen.getByLabelText('Nova contrasenya'), '{Enter}')
    expect(canviaContrasenya).toHaveBeenCalledTimes(2)
  })
})

describe('Invitacions', () => {
  const invitacions = [
    { id: 1, entitatId: 5, entitatNom: 'Esbart Ègara', entitatImatgeUrl: null, oberta: false },
    { id: 2, entitatId: 6, entitatNom: 'Colla', entitatImatgeUrl: null, oberta: true },
  ]
  const munta = (estat?: unknown) => muntaPagina(<Invitacions />, { patro: '/invitacions', ruta: '/invitacions', estat })

  it('llista les invitacions, marca les noves i cerca per entitat', async () => {
    vi.mocked(invitacioApi.llista).mockResolvedValue(invitacions)
    munta({ from: { pathname: '/entitat/1', search: '', hash: '' } })
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findAllByRole('link', { name: /et convida/ })).toHaveLength(2)
    expect(screen.getAllByRole('img', { name: 'Invitació nova' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1')

    await userEvent.type(screen.getByRole('searchbox'), 'egara')
    expect(screen.getAllByRole('link', { name: /et convida/ })).toHaveLength(1)
    await userEvent.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('Cap invitació coincideix amb la cerca.')).toBeInTheDocument()
  })

  it("sense invitacions, o si falla", async () => {
    vi.mocked(invitacioApi.llista).mockResolvedValueOnce([])
    const { unmount } = munta()
    expect(await screen.findByText('No tens cap invitació pendent.')).toBeInTheDocument()
    unmount()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(invitacioApi.llista).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'han pogut carregar les invitacions.")
  })
})

describe('InvitacioDetall', () => {
  const detall = { id: 3, entitatId: 5, entitatNom: 'Esbart', entitatImatgeUrl: null, oberta: true, entitatDescripcio: 'Ballem' }
  const munta = (ruta = '/invitacions/3') =>
    muntaPagina(<InvitacioDetall />, { patro: '/invitacions/:id', ruta, estat: { from: { pathname: '/compte' } } })

  it("mostra l'entitat i, en acceptar, hi entra i actualitza el comptador", async () => {
    const estableix = vi.fn()
    vi.mocked(useUsuari).mockReturnValue({ usuari: USUARI, estableix } as never)
    vi.mocked(invitacioApi.obre).mockResolvedValue(detall)
    vi.mocked(invitacioApi.accepta).mockResolvedValue({ entitatId: 5, invitacionsPendents: 0 })
    munta()
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Esbart' })).toBeInTheDocument()
    expect(screen.getByText('Ballem')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Acceptar' }))
    expect(ubicacio()).toBe('/entitat/5')
    expect(estableix).toHaveBeenCalledWith({ ...USUARI, invitacionsPendents: 0 })
  })

  it('en rebutjar, torna a la llista recordant d\'on venia', async () => {
    vi.mocked(useUsuari).mockReturnValue({ usuari: null, estableix: vi.fn() } as never)
    vi.mocked(invitacioApi.obre).mockResolvedValue({ ...detall, entitatDescripcio: '  ' })
    vi.mocked(invitacioApi.rebutja).mockResolvedValue({ invitacionsPendents: 1 })
    munta()
    expect(await screen.findByText('Aquesta entitat encara no té descripció.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rebutjar' }))
    expect(ubicacio()).toBe('/invitacions')
    expect(estatNavegacio()).toEqual({ from: { pathname: '/compte' } })
  })

  it("errors en respondre", async () => {
    vi.mocked(invitacioApi.obre).mockResolvedValue({ ...detall, entitatDescripcio: null })
    vi.mocked(invitacioApi.accepta).mockRejectedValueOnce(new ApiError(409, 'Ja ets membre')).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByText('Aquesta entitat encara no té descripció.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Acceptar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ja ets membre')
    await userEvent.click(screen.getByRole('button', { name: 'Acceptar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut completar l'acció.")
  })

  it('una invitació que no hi és, un id dolent o un error en carregar', async () => {
    const { unmount } = munta('/invitacions/x')
    expect(await screen.findByText('Aquesta invitació ja no està disponible.')).toBeInTheDocument()
    unmount()
    vi.mocked(invitacioApi.obre).mockRejectedValueOnce(new ApiError(404, 'No'))
    const segon = munta()
    expect(await screen.findByText('Aquesta invitació ja no està disponible.')).toBeInTheDocument()
    segon.unmount()
    vi.mocked(invitacioApi.obre).mockRejectedValueOnce(new Error('x'))
    munta()
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar la invitació.")
  })

  it('si es marxa abans de carregar, no fa res més', async () => {
    let resol: (v: unknown) => void = () => {}
    let falla: (e: unknown) => void = () => {}
    vi.mocked(invitacioApi.obre).mockReturnValueOnce(new Promise((r) => (resol = r)) as never)
    munta().unmount()
    resol(detall)
    vi.mocked(invitacioApi.obre).mockReturnValueOnce(new Promise((_, r) => (falla = r)) as never)
    munta().unmount()
    falla(new Error('tard'))
    await Promise.resolve()
  })
})
