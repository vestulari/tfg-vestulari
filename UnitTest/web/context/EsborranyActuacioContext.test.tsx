// Tests de l'esborrany d'una actuació (apps/web/src/context/EsborranyActuacioContext.tsx):
// què carrega en crear, copiar o editar, les rutes que dona i com es conserva l'esborrany.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StrictMode } from 'react'
import { act, render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { ActuacioDetallDto, EntitatDetallDto, EspectacleDetallDto } from '@tfg-vestulari/shared'
import {
  EsborranyActuacioLayout,
  useEsborranyActuacio,
  useEsborranyActuacioOpcional,
} from '@web/context/EsborranyActuacioContext'
import { EntitatContext } from '@web/context/EntitatContext'
import { actuacioApi } from '@web/adapters/api/ActuacioApi'
import { espectacleApi } from '@web/adapters/api/EspectacleApi'

vi.mock('@web/adapters/api/ActuacioApi', () => ({ actuacioApi: { detall: vi.fn() } }))
vi.mock('@web/adapters/api/EspectacleApi', () => ({ espectacleApi: { detall: vi.fn() } }))
// La capçalera de debò necessita l'usuari: aquí només cal saber que hi és
vi.mock('@web/components/Capcalera', () => ({ default: () => <header>capçalera</header> }))

const espectacle = { id: 2, nom: 'Ball' } as EspectacleDetallDto
const actuacio: ActuacioDetallDto = {
  id: 5,
  espectacleId: 2,
  espectacleNom: 'Ball',
  nom: 'Festa major',
  data: '2026-08-09',
  escenes: [{ escenaId: 1, nom: 'Inici', posicions: [{ perfilId: 10, x: 450, y: 500 }] }],
  persones: [{ perfilId: 10, nom: 'Anna' }],
}

// L'últim valor del context que ha vist la pantalla de dins
let valor: ReturnType<typeof useEsborranyActuacio> | undefined
function Pantalla() {
  valor = useEsborranyActuacio()
  return <p>formulari {valor.esborrany.nom}</p>
}

// Munta el layout a la ruta donada (amb el text de cerca, si n'hi ha), amb la pantalla al formulari.
// Amb estricte, dins de StrictMode, que munta els efectes dues vegades.
function munta(ruta: string, state?: unknown, estricte = false) {
  const [pathname, cerca] = ruta.split('?')
  const arbre = (
    <EntitatContext.Provider value={{ entitat: { id: 1, nom: 'Esbart' } as EntitatDetallDto, actualitza: vi.fn() }}>
      <MemoryRouter initialEntries={[{ pathname, search: cerca ? `?${cerca}` : '', state }]}>
        <Routes>
          <Route path="/entitat/1/espectacles/:espectacleId/actuacions" element={<EsborranyActuacioLayout />}>
            <Route path="nova" element={<Pantalla />} />
            <Route path=":actuacioId/editar" element={<Pantalla />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </EntitatContext.Provider>
  )
  return render(estricte ? <StrictMode>{arbre}</StrictMode> : arbre)
}

beforeEach(() => {
  valor = undefined
  vi.mocked(espectacleApi.detall).mockResolvedValue(espectacle)
  vi.mocked(actuacioApi.detall).mockResolvedValue(actuacio)
})

describe('EsborranyActuacioLayout', () => {
  it('actuació nova: esborrany buit i rutes de nova', async () => {
    munta('/entitat/1/espectacles/2/actuacions/nova')
    expect(screen.getByText('Carregant…')).toBeInTheDocument()
    expect(await screen.findByText('formulari')).toBeInTheDocument()
    expect(espectacleApi.detall).toHaveBeenCalledWith(1, 2)
    expect(actuacioApi.detall).not.toHaveBeenCalled()
    expect(valor).toMatchObject({
      espectacle,
      original: null,
      copiaDe: null,
      esborrany: { nom: '', dia: '', mes: '', any: '', escenes: [], persones: [] },
      rutaFormulari: '/entitat/1/espectacles/2/actuacions/nova',
      rutaPersones: '/entitat/1/espectacles/2/actuacions/nova/persones',
      rutaSortida: '/entitat/1/espectacles/2',
    })
  })

  it("copiar-ne una: es copia tot menys la data", async () => {
    munta('/entitat/1/espectacles/2/actuacions/nova?de=5')
    await screen.findByText('formulari Festa major')
    expect(actuacioApi.detall).toHaveBeenCalledWith(1, 2, 5)
    expect(valor!.copiaDe).toBe(actuacio)
    expect(valor!.original).toBeNull()
    expect(valor!.esborrany).toEqual({ nom: 'Festa major', dia: '', mes: '', any: '', escenes: actuacio.escenes, persones: actuacio.persones })
  })

  it("editar-ne una: carrega l'actuació amb la data com a dia, mes i any", async () => {
    munta('/entitat/1/espectacles/2/actuacions/5/editar')
    await screen.findByText('formulari Festa major')
    expect(actuacioApi.detall).toHaveBeenCalledWith(1, 2, 5)
    expect(valor!.original).toBe(actuacio)
    expect(valor!.esborrany).toMatchObject({ dia: '9', mes: '8', any: '2026' })
    expect(valor!.rutaFormulari).toBe('/entitat/1/espectacles/2/actuacions/5/editar')
    expect(valor!.rutaSortida).toBe('/entitat/1/espectacles/2/actuacions/5')
  })

  it("editar amb l'actuació passada per la pantalla anterior: no la torna a demanar", async () => {
    munta('/entitat/1/espectacles/2/actuacions/5/editar', { actuacio: { ...actuacio, nom: 'Passada' } })
    await screen.findByText('formulari Passada')
    expect(actuacioApi.detall).not.toHaveBeenCalled()
  })

  it("els canvis de l'esborrany es conserven", async () => {
    munta('/entitat/1/espectacles/2/actuacions/nova')
    await screen.findByText('formulari')
    act(() => valor!.actualitza({ nom: 'Nova' }))
    expect(screen.getByText('formulari Nova')).toBeInTheDocument()
    expect(valor!.esborrany.any).toBe('')
  })

  it('amb StrictMode (que munta els efectes dos cops) només carrega una vegada', async () => {
    munta('/entitat/1/espectacles/2/actuacions/5/editar', undefined, true)
    await screen.findByText('formulari Festa major')
    expect(espectacleApi.detall).toHaveBeenCalledTimes(1)
    expect(actuacioApi.detall).toHaveBeenCalledTimes(1)
  })

  it("si no es pot carregar, ho diu", async () => {
    vi.mocked(espectacleApi.detall).mockRejectedValue(new Error('xarxa'))
    munta('/entitat/1/espectacles/2/actuacions/nova')
    expect(await screen.findByRole('alert')).toHaveTextContent("No s'ha pogut carregar l'actuació.")
    expect(screen.getByRole('link', { name: 'Torna enrere' })).toHaveAttribute('href', '/entitat/1/espectacles/2')
  })
})

describe('hooks', () => {
  // React escriu a la consola els errors que aquí s'esperen
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))

  it('useEsborranyActuacio peta fora; la versió opcional retorna null', () => {
    expect(() => renderHook(() => useEsborranyActuacio())).toThrow(
      "useEsborranyActuacio s'ha d'usar dins d'EsborranyActuacioLayout"
    )
    expect(renderHook(() => useEsborranyActuacioOpcional()).result.current).toBeNull()
  })
})
