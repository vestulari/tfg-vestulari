// Tests dels hooks que passen dades entre pantalles (apps/web/src/lib/navegacio.ts i tornada.ts).

import { describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useDadaPassada } from '@web/lib/navegacio'
import { useEstatTornada, useTornada } from '@web/lib/tornada'

// Munta el hook dins d'un router que ja és a la ruta indicada, amb l'estat de navegació donat
const ambRuta = (pathname: string, state?: unknown) =>
  function Router({ children }: { children: ReactNode }) {
    return <MemoryRouter initialEntries={[{ pathname, state }]}>{children}</MemoryRouter>
  }

describe('useDadaPassada', () => {
  it("retorna la dada si és la de l'id que toca", () => {
    const perfil = { id: 3, nom: 'Anna' }
    const { result } = renderHook(() => useDadaPassada('perfil', 3), { wrapper: ambRuta('/p/3', { perfil }) })
    expect(result.current).toEqual(perfil)
  })
  it("null si no n'hi ha, és d'un altre id o no hi ha estat", () => {
    expect(renderHook(() => useDadaPassada('perfil', 3), { wrapper: ambRuta('/p/3', { perfil: { id: 4 } }) }).result.current).toBeNull()
    expect(renderHook(() => useDadaPassada('perfil', 3), { wrapper: ambRuta('/p/3', {}) }).result.current).toBeNull()
    expect(renderHook(() => useDadaPassada('perfil', 3), { wrapper: ambRuta('/p/3') }).result.current).toBeNull()
  })
})

describe('tornada', () => {
  const des = { pathname: '/entitat/1', search: '?a=1', hash: '#x', state: null, key: 'k' }

  it('sense estat, recorda la pantalla actual i la fletxa torna a l\'inici', () => {
    const estat = renderHook(() => useEstatTornada(), { wrapper: ambRuta('/compte') }).result.current
    expect(estat.from.pathname).toBe('/compte')
    expect(renderHook(() => useTornada(), { wrapper: ambRuta('/compte') }).result.current).toBe('/inici')
  })

  it('amb estat, manté la pantalla recordada i hi torna', () => {
    const wrapper = ambRuta('/invitacions', { from: des })
    expect(renderHook(() => useEstatTornada(), { wrapper }).result.current).toEqual({ from: des })
    expect(renderHook(() => useTornada(), { wrapper }).result.current).toBe('/entitat/1?a=1#x')
  })
})
