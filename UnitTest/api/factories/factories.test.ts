// Tests de les fàbriques de l'API (apps/api/src/factories): què porta una entitat nova.

import { describe, expect, it } from 'vitest'
import { colorsInicials } from '@api/factories/colorFactory'
import { fabricaTipusPeca, tipusPecaInicials } from '@api/factories/tipusPecaFactory'
import { fabricaEntitat } from '@api/factories/entitatFactory'
import { esHex } from '@tfg-vestulari/shared'

describe('colorFactory', () => {
  it('16 colors vàlids, sense noms repetits', () => {
    const colors = colorsInicials()
    expect(colors).toHaveLength(16)
    expect(colors.every((c) => esHex(c.hex) && c.hex === c.hex.toUpperCase())).toBe(true)
    expect(new Set(colors.map((c) => c.nom)).size).toBe(16)
  })
  it('cada cop dona una còpia nova', () => {
    const a = colorsInicials()
    a[0].nom = 'Canviat'
    expect(colorsInicials()[0].nom).toBe('Blanc')
  })
})

describe('tipusPecaFactory', () => {
  it('els 4 tipus inicials, amb Color i Talla', () => {
    const tipus = tipusPecaInicials()
    expect(tipus.map((t) => t.nom)).toEqual(['Camisa', 'Samarreta', 'Faldilla', 'Pantaló'])
    expect(fabricaTipusPeca('Faldilla').atributs).toEqual([
      { nom: 'Color', tipus: 'color' },
      { nom: 'Talla', tipus: 'string' },
    ])
  })
  it('els atributs no es comparteixen entre tipus', () => {
    const [a, b] = tipusPecaInicials()
    a.atributs.push({ nom: 'X', tipus: 'string' })
    expect(b.atributs).toHaveLength(2)
  })
})

describe('entitatFactory', () => {
  const dades = {
    nom: 'Esbart',
    descripcio: '',
    anyCreacio: 1990,
    mesCreacio: 5,
    diaCreacio: null,
    atributs: [{ nom: 'Talla', tipus: 'string' as const }],
    perfil: { nom: 'Jo', edat: 30, genere: 'altres' as const, esInterpret: false, valors: [{ atribut: 'Talla', valor: 'M' }] },
  }

  it('el creador sempre és administrador, i porta els tipus de peça i els colors inicials', () => {
    const n = fabricaEntitat(dades)
    expect(n.entitat).toEqual({ nom: 'Esbart', descripcio: null, anyCreacio: 1990, mesCreacio: 5, diaCreacio: null })
    expect(n.perfilCreador).toMatchObject({ nom: 'Jo', esAdministrador: true, esInterpret: false })
    expect(n.atributsPerfil).toEqual(dades.atributs)
    expect(n.tipusPeca).toHaveLength(4)
    expect(n.colors).toHaveLength(16)
  })
  it('manté la descripció si no és buida', () => {
    expect(fabricaEntitat({ ...dades, descripcio: 'Hola' }).entitat.descripcio).toBe('Hola')
  })
})
