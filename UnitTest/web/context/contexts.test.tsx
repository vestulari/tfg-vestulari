// Tests dels contexts senzills de la web: l'entitat actual (EntitatContext.tsx) i l'esborrany
// de la creació d'una entitat (CreacioEntitatContext.tsx).

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { act, render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { EntitatDetallDto } from '@tfg-vestulari/shared'
import { EntitatContext, useActualitzaEntitat, useEntitat } from '@web/context/EntitatContext'
import {
  CreacioEntitatLayout,
  atributsOmplerts,
  useCreacioEntitat,
} from '@web/context/CreacioEntitatContext'

describe('EntitatContext', () => {
  // React escriu a la consola els errors que aquí s'esperen
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))

  it("dona l'entitat i la funció per canviar-la", () => {
    const entitat = { id: 1, nom: 'Esbart' } as EntitatDetallDto
    const actualitza = vi.fn()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <EntitatContext.Provider value={{ entitat, actualitza }}>{children}</EntitatContext.Provider>
    )
    const { result } = renderHook(() => ({ e: useEntitat(), a: useActualitzaEntitat() }), { wrapper })
    expect(result.current.e).toBe(entitat)
    expect(result.current.a).toBe(actualitza)
  })

  it("peta fora d'una entitat", () => {
    expect(() => renderHook(() => useEntitat())).toThrow("useEntitat s'ha d'usar dins de les rutes d'una entitat")
  })
})

describe('CreacioEntitatContext', () => {
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))

  it('ignora les files de la plantilla totalment buides', () => {
    expect(
      atributsOmplerts([
        { clau: 1, nom: '  ', tipus: '' },
        { clau: 2, nom: 'Talla', tipus: '' },
        { clau: 3, nom: '', tipus: 'integer' },
      ]).map((f) => f.clau)
    ).toEqual([2, 3])
  })

  it("guarda l'esborrany entre els passos, amb canvis parcials o calculats", () => {
    let valor: ReturnType<typeof useCreacioEntitat> | undefined
    function Pas() {
      valor = useCreacioEntitat()
      return <p>{valor.esborrany.nom || 'buit'}</p>
    }
    render(
      <MemoryRouter initialEntries={['/nova']}>
        <Routes>
          <Route element={<CreacioEntitatLayout />}>
            <Route path="/nova" element={<Pas />} />
          </Route>
        </Routes>
      </MemoryRouter>
    )
    // Comença amb el creador com a administrador i una fila buida a la plantilla
    expect(screen.getByText('buit')).toBeInTheDocument()
    expect(valor!.esborrany.perfil.esAdministrador).toBe(true)
    expect(valor!.esborrany.atributs).toEqual([{ clau: 1, nom: '', tipus: '' }])

    act(() => valor!.actualitza({ nom: 'Esbart' }))
    expect(screen.getByText('Esbart')).toBeInTheDocument()
    act(() => valor!.actualitza((e) => ({ descripcio: `${e.nom}!` })))
    expect(valor!.esborrany).toMatchObject({ nom: 'Esbart', descripcio: 'Esbart!' })
  })

  it('peta fora de la creació', () => {
    expect(() => renderHook(() => useCreacioEntitat())).toThrow(
      "useCreacioEntitat s'ha d'usar dins de CreacioEntitatLayout"
    )
  })
})
