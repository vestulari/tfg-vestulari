// Ajudes per als tests de les pantalles: dades de prova i una funció per muntar una pantalla
// a la seva ruta, dins de l'entitat si cal, veient cap on navega.

import type { ReactElement } from 'react'
import { expect, type Mock } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { EntitatDetallDto, UsuariDto } from '@tfg-vestulari/shared'
import { ApiError } from '@web/adapters/api/ApiClient'
import Entitat from '@web/pages/Entitat'

export const USUARI: UsuariDto = { id: 'u1', nom: 'Marc', imatgeUrl: null, email: 'marc@exemple.cat', invitacionsPendents: 0 }

type Permisos = Partial<EntitatDetallDto['perfil']>

// L'entitat 1, vista per un perfil amb els permisos donats (per defecte, administrador i intèrpret)
export function entitatDe(permisos: Permisos = {}, dades: Partial<EntitatDetallDto> = {}): EntitatDetallDto {
  return {
    id: 1,
    nom: 'Esbart',
    imatgeUrl: null,
    descripcio: 'Un esbart',
    anyCreacio: 1990,
    mesCreacio: 5,
    diaCreacio: null,
    perfil: { id: 10, nom: 'Marc', esAdministrador: true, esInterpret: true, esCreador: false, ...permisos },
    ...dades,
  }
}

// Mostra a la pantalla la ruta on som (i l'estat de la navegació), per comprovar on porten els botons
function Ubicacio() {
  const l = useLocation()
  return (
    <div data-testid="ubicacio" data-estat={JSON.stringify(l.state ?? null)}>
      {l.pathname + l.search}
    </div>
  )
}

// La ruta on som ara mateix, i l'estat amb què s'hi ha arribat
export const ubicacio = () => screen.getByTestId('ubicacio').textContent
export const estatNavegacio = () => JSON.parse(screen.getByTestId('ubicacio').dataset.estat!)

type Opcions = {
  // El camí de la ruta, com a index.tsx (p. ex. /entitat/:id/vestuari/peces/:pecaId)
  patro: string
  // On som (p. ex. /entitat/1/vestuari/peces/7)
  ruta: string
  // L'estat de la navegació, com si vinguéssim d'una altra pantalla
  estat?: unknown
  // Altres rutes que calen (per exemple, les filles d'un layout)
  fills?: ReactElement
}

// Munta la pantalla a la seva ruta. Les de dins d'una entitat (/entitat/:id/...) es munten dins
// d'Entitat, que carrega l'entitat (amb entitatApi.detall simulat) i hi posa el context i els catàlegs.
export function muntaPagina(pagina: ReactElement, { patro, ruta, estat, fills }: Opcions) {
  const [cami, cerca] = ruta.split('?')
  const dinsEntitat = patro.startsWith('/entitat/:id/')
  const fill = dinsEntitat ? patro.slice('/entitat/:id/'.length) : patro
  return render(
    <MemoryRouter initialEntries={[{ pathname: cami, search: cerca ? `?${cerca}` : '', state: estat }]}>
      <Routes>
        {dinsEntitat ? (
          <Route path="/entitat/:id" element={<Entitat />}>
            <Route path={fill} element={pagina}>
              {fills}
            </Route>
          </Route>
        ) : (
          <Route path={fill} element={pagina}>
            {fills}
          </Route>
        )}
        <Route path="*" element={null} />
      </Routes>
      <Ubicacio />
    </MemoryRouter>
  )
}

// Simula que es torna a l'aplicació (la pestanya o l'app tornen a ser visibles)
export const tornaALAplicacio = () => act(() => void document.dispatchEvent(new Event('visibilitychange')))

type Recarrega = {
  // La crida que demana el detall, i com es munta la pantalla amb les dades passades
  detall: Mock
  munta: () => void
  // El títol amb les dades passades, i el que hi ha d'haver amb les que retorna l'API
  passat: string
  fresc: { dada: unknown; titol: string }
  // El que diu la pantalla si ja no hi és
  noHiEs: string
}

// Comprova com una pantalla de detall torna a demanar les dades: es veuen les passades fins que arriben les de
// l'API; en tornar a l'aplicació es tornen a demanar; si llavors falla, es continuen veient, i si ja no hi és, es diu
export async function provaRecarrega({ detall, munta, passat, fresc, noHiEs }: Recarrega) {
  let resol: (v: unknown) => void = () => {}
  detall.mockReturnValueOnce(new Promise((r) => (resol = r)))
  munta()
  expect(await screen.findByRole('heading', { name: passat })).toBeInTheDocument()
  act(() => resol(fresc.dada))
  expect(await screen.findByRole('heading', { name: fresc.titol })).toBeInTheDocument()

  detall.mockRejectedValueOnce(new Error('xarxa'))
  tornaALAplicacio()
  await waitFor(() => expect(detall).toHaveBeenCalledTimes(2))
  await act(async () => {})
  expect(screen.getByRole('heading', { name: fresc.titol })).toBeInTheDocument()

  detall.mockRejectedValueOnce(new ApiError(404, 'No hi és'))
  tornaALAplicacio()
  expect(await screen.findByText(noHiEs)).toBeInTheDocument()
}
