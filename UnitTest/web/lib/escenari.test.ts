// Tests dels càlculs de l'escenari al navegador (apps/web/src/lib/escenari.ts).

import { describe, expect, it } from 'vitest'
import { X_MAX, X_MIN, Y_MAX, Y_MIN } from '@tfg-vestulari/shared'
import { aCoordenades, dinsMarges, lliure, llocLliure } from '@web/lib/escenari'

describe('escenari', () => {
  it('dinsMarges deixa la persona sencera dins i en enters', () => {
    expect(dinsMarges({ x: -30, y: 2000 })).toEqual({ x: X_MIN, y: Y_MAX })
    expect(dinsMarges({ x: 5000, y: 0 })).toEqual({ x: X_MAX, y: Y_MIN })
    expect(dinsMarges({ x: 300.4, y: 500.6 })).toEqual({ x: 300, y: 501 })
  })

  it('aCoordenades passa de píxels a 0-1000', () => {
    const rect = { left: 100, top: 50, width: 800, height: 400 } as DOMRect
    expect(aCoordenades(500, 250, rect)).toEqual({ x: 500, y: 500 })
    expect(aCoordenades(100, 50, rect)).toEqual({ x: 0, y: 0 })
  })

  it('lliure no compta la mateixa persona', () => {
    const posicions = [{ perfilId: 1, x: 500, y: 500 }]
    expect(lliure({ x: 520, y: 500 }, 2, posicions)).toBe(false)
    expect(lliure({ x: 520, y: 500 }, 1, posicions)).toBe(true)
    expect(lliure({ x: 700, y: 500 }, 2, posicions)).toBe(true)
  })

  it('llocLliure busca el més a prop del centre, i null si és ple', () => {
    expect(llocLliure(1, [])).toEqual({ x: 450, y: 500 })
    expect(llocLliure(2, [{ perfilId: 1, x: 450, y: 500 }])).toEqual({ x: 550, y: 500 })
    // Ple: 10 columnes x 5 files
    const ple = []
    for (let y = Y_MIN; y <= Y_MAX; y += 200) for (let x = X_MIN; x <= X_MAX; x += 100) ple.push({ perfilId: ple.length + 10, x, y })
    expect(llocLliure(1, ple)).toBeNull()
  })
})
