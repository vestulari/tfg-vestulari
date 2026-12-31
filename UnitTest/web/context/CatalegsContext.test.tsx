// Tests dels catàlegs de l'entitat (apps/web/src/context/CatalegsContext.tsx): es demanen un sol cop,
// es reintenten si fallen i s'actualitzen amb el que retorna l'API en desar.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { TipusPecaDto } from '@tfg-vestulari/shared'
import {
  CatalegsProvider,
  useActualitzaCatalegs,
  useColors,
  usePlantilla,
  useTipusPeca,
} from '@web/context/CatalegsContext'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { vestuariApi } from '@web/adapters/api/VestuariApi'

vi.mock('@web/adapters/api/EntitatApi', () => ({ entitatApi: { plantilla: vi.fn() } }))
vi.mock('@web/adapters/api/VestuariApi', () => ({ vestuariApi: { tipus: vi.fn(), colors: vi.fn() } }))

const tipus = (id: number, nom: string): TipusPecaDto => ({ id, nom, atributs: [] }) as unknown as TipusPecaDto
const wrapper = ({ children }: { children: ReactNode }) => <CatalegsProvider entitatId={1}>{children}</CatalegsProvider>

beforeEach(() => {
  vi.mocked(entitatApi.plantilla).mockResolvedValue([{ id: 1, nom: 'Talla', tipus: 'string' }])
  vi.mocked(vestuariApi.tipus).mockResolvedValue([tipus(1, 'Camisa'), tipus(2, 'Faldilla')])
  vi.mocked(vestuariApi.colors).mockResolvedValue([{ id: 1, nom: 'Blanc', hex: '#FFFFFF' }])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('CatalegsProvider', () => {
  it('carrega cada catàleg la primera vegada que es demana', async () => {
    const { result } = renderHook(() => ({ p: usePlantilla(), t: useTipusPeca(), c: useColors() }), { wrapper })
    expect(result.current.p).toEqual({ dades: null, error: false })
    await waitFor(() => expect(result.current.c.dades).not.toBeNull())
    expect(result.current.p.dades).toEqual([{ id: 1, nom: 'Talla', tipus: 'string' }])
    expect(result.current.t.dades).toHaveLength(2)
    expect(entitatApi.plantilla).toHaveBeenCalledWith(1)
    expect(vestuariApi.tipus).toHaveBeenCalledWith(1)
    expect(vestuariApi.colors).toHaveBeenCalledWith(1)
  })

  it('si dues pantalles el demanen alhora, només es fa una crida', async () => {
    const { result } = renderHook(() => [useColors(), useColors()], { wrapper })
    await waitFor(() => expect(result.current[0].dades).not.toBeNull())
    expect(vestuariApi.colors).toHaveBeenCalledTimes(1)
  })

  it("si falla ho diu, i es torna a provar en tornar a la pantalla", async () => {
    vi.mocked(vestuariApi.colors).mockRejectedValueOnce(new Error('xarxa'))
    // Una pantalla que mostra si els colors han fallat o quants n'hi ha
    function Pantalla() {
      const { dades, error } = useColors()
      return <p>{error ? 'error' : dades ? `${dades.length} colors` : 'carregant'}</p>
    }
    const app = (mostra: boolean) => <CatalegsProvider entitatId={1}>{mostra && <Pantalla />}</CatalegsProvider>
    const { rerender } = render(app(true))
    expect(await screen.findByText('error')).toBeInTheDocument()
    expect(console.error).toHaveBeenCalled()

    // La pantalla marxa i hi torna: es torna a demanar
    rerender(app(false))
    rerender(app(true))
    expect(await screen.findByText('1 colors')).toBeInTheDocument()
    expect(vestuariApi.colors).toHaveBeenCalledTimes(2)
  })

  it("en tornar a l'aplicació, torna a demanar només els que ja hi eren; si llavors falla, es queda amb el que tenia", async () => {
    const { result } = renderHook(() => useColors(), { wrapper })
    await waitFor(() => expect(result.current.dades).toHaveLength(1))
    const torna = () => act(() => void document.dispatchEvent(new Event('visibilitychange')))

    vi.mocked(vestuariApi.colors).mockResolvedValueOnce([
      { id: 1, nom: 'Blanc', hex: '#FFFFFF' },
      { id: 2, nom: 'Negre', hex: '#000000' },
    ])
    torna()
    await waitFor(() => expect(result.current.dades).toHaveLength(2))
    // Els que no s'havien demanat no es demanen
    expect(entitatApi.plantilla).not.toHaveBeenCalled()

    vi.mocked(vestuariApi.colors).mockRejectedValueOnce(new Error('xarxa'))
    torna()
    await waitFor(() => expect(vestuariApi.colors).toHaveBeenCalledTimes(3))
    await act(async () => {})
    expect(result.current).toEqual({ dades: expect.any(Array), error: false })
    expect(result.current.dades).toHaveLength(2)

    // Si la pestanya s'amaga, no es demana res
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    torna()
    expect(vestuariApi.colors).toHaveBeenCalledTimes(3)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })

  it("s'actualitza amb el que retorna l'API en desar", async () => {
    const { result } = renderHook(() => ({ t: useTipusPeca(), p: usePlantilla(), c: useColors(), a: useActualitzaCatalegs() }), {
      wrapper,
    })
    await waitFor(() => expect(result.current.t.dades).not.toBeNull())

    act(() => result.current.a.posaTipus(tipus(3, 'Armilla')))
    expect(result.current.t.dades!.map((t) => t.nom)).toEqual(['Armilla', 'Camisa', 'Faldilla'])
    act(() => result.current.a.posaTipus(tipus(1, 'Brusa')))
    expect(result.current.t.dades!.map((t) => t.nom)).toEqual(['Armilla', 'Brusa', 'Faldilla'])
    act(() => result.current.a.treuTipus(2))
    expect(result.current.t.dades!.map((t) => t.id)).toEqual([3, 1])

    act(() => result.current.a.posaPlantilla([]))
    expect(result.current.p.dades).toEqual([])
    act(() => result.current.a.posaColors([{ id: 9, nom: 'Ocre', hex: '#CC7722' }]))
    expect(result.current.c.dades).toEqual([{ id: 9, nom: 'Ocre', hex: '#CC7722' }])
  })

  it('si els tipus encara no s\'havien carregat, no els inventa', () => {
    const { result } = renderHook(() => useActualitzaCatalegs(), { wrapper })
    // Sense cap pantalla que els demani, la llista no existeix: afegir-ne o treure'n un la deixa igual
    act(() => result.current.posaTipus(tipus(3, 'Armilla')))
    act(() => result.current.treuTipus(3))
    expect(vestuariApi.tipus).not.toHaveBeenCalled()
  })

  it("peta si s'usa fora d'una entitat", () => {
    expect(() => renderHook(() => useColors())).toThrow("Els catàlegs s'han d'usar dins de les rutes d'una entitat")
  })
})
