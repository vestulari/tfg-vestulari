// Tests de les ajudes petites de la web (apps/web/src/lib): textos, cerca, contrasenya, dates, enters i perfils.

import { describe, expect, it } from 'vitest'
import { textPersones } from '@web/lib/actuacions'
import { coincideix } from '@web/lib/cerca'
import { contrasenyaValida, requisitsContrasenya, LONGITUD_MINIMA } from '@web/lib/contrasenya'
import { dataCurta, dataHora, textEstrena } from '@web/lib/dates'
import { filtraEnter } from '@web/lib/enters'
import {
  dadesDEsborrany,
  esborranyBuit,
  esborranyDePerfil,
  filesDePlantilla,
  plantillaDeFiles,
} from '@web/lib/perfils'
import type { PerfilDetallDto } from '@tfg-vestulari/shared'

describe('textPersones', () => {
  it('ningú, una persona o unes quantes', () => {
    expect(textPersones(0)).toBe('Encara no actua ningú')
    expect(textPersones(1)).toBe('Actua 1 persona')
    expect(textPersones(4)).toBe('Actuen 4 persones')
  })
})

describe('coincideix', () => {
  it('no distingeix majúscules ni accents', () => {
    expect(coincideix('Pantaló de Ball', 'pantalo')).toBe(true)
    expect(coincideix('Camisa', '  CÀM ')).toBe(true)
    expect(coincideix('Faldilla', 'camisa')).toBe(false)
  })
  it('amb el cercador buit, tot coincideix', () => {
    expect(coincideix('Qualsevol cosa', '   ')).toBe(true)
  })
})

describe('contrasenya', () => {
  it('diu quins requisits es compleixen', () => {
    expect(requisitsContrasenya('').every((r) => !r.complert)).toBe(true)
    expect(requisitsContrasenya('abcdefgh').map((r) => r.complert)).toEqual([true, false, true, false, false])
    expect(requisitsContrasenya('Ab1!')[0]).toEqual({ text: `Mínim ${LONGITUD_MINIMA} caràcters`, complert: false })
  })
  it('només és vàlida si els compleix tots', () => {
    expect(contrasenyaValida('Abcdefg1!')).toBe(true)
    expect(contrasenyaValida('Abcdefg1')).toBe(false)
    expect(contrasenyaValida('abcdefg1!')).toBe(false)
  })
})

describe('dates', () => {
  it("text de l'estrena segons la data que hi hagi", () => {
    expect(textEstrena(2024, null, null)).toBe("Estrenat l'any 2024")
    expect(textEstrena(2024, 3, null)).toBe('Estrenat el març de 2024')
    expect(textEstrena(2024, 4, null)).toBe("Estrenat l'abril de 2024")
    expect(textEstrena(2024, 3, 12)).toBe('Estrenat el 12 de març de 2024')
    expect(textEstrena(2024, 10, 1)).toBe("Estrenat l'1 d'octubre de 2024")
    expect(textEstrena(2024, 8, 11)).toBe("Estrenat l'11 d'agost de 2024")
  })
  it('data curta', () => {
    expect(dataCurta('2026-12-05')).toBe('05/12/2026')
  })
  it("data i hora, a l'hora local", () => {
    // Es fa amb l'hora local perquè el test passi a qualsevol zona horària
    expect(dataHora(new Date(2026, 11, 5, 9, 7).toISOString())).toBe('05/12/2026 09:07')
    expect(dataHora(new Date(2026, 0, 31, 18, 30).toISOString())).toBe('31/01/2026 18:30')
  })
})

describe('filtraEnter', () => {
  it('deixa només dígits', () => {
    expect(filtraEnter('1a2-3')).toBe('123')
    expect(filtraEnter('-12')).toBe('12')
  })
  it('accepta un menys al principi si es permet', () => {
    expect(filtraEnter('-1-2', true)).toBe('-12')
    expect(filtraEnter('1-2', true)).toBe('12')
  })
})

describe('perfils', () => {
  const atributs = [
    { id: 1, nom: 'Talla', tipus: 'string' as const },
    { id: 2, nom: 'Alçada', tipus: 'integer' as const },
  ]

  it('plantilla a files i tornant', () => {
    const files = filesDePlantilla(atributs)
    expect(files).toEqual([
      { clau: 1, id: 1, nom: 'Talla', tipus: 'string' },
      { clau: 2, id: 2, nom: 'Alçada', tipus: 'integer' },
    ])
    expect(plantillaDeFiles([...files, { clau: 9, nom: 'Nou', tipus: 'string' }])).toEqual([
      { id: 1, nom: 'Talla', tipus: 'string' },
      { id: 2, nom: 'Alçada', tipus: 'integer' },
      { id: null, nom: 'Nou', tipus: 'string' },
    ])
  })

  it('esborrany buit sense permisos', () => {
    expect(esborranyBuit()).toEqual({
      nom: '',
      edat: '',
      genere: '',
      esInterpret: false,
      esAdministrador: false,
      valors: {},
    })
  })

  it("esborrany d'un perfil guardat", () => {
    const perfil = {
      id: 5,
      nom: 'Anna',
      edat: 30,
      genere: 'femeni',
      esInterpret: true,
      esAdministrador: false,
      valors: [{ atributId: 1, nom: 'Talla', valor: 'M' }],
    } as unknown as PerfilDetallDto
    expect(esborranyDePerfil(perfil)).toEqual({
      nom: 'Anna',
      edat: '30',
      genere: 'femeni',
      esInterpret: true,
      esAdministrador: false,
      valors: { 1: 'M' },
    })
    expect(esborranyDePerfil({ ...perfil, edat: null, genere: null, valors: [] })).toMatchObject({
      edat: '',
      genere: '',
      valors: {},
    })
  })

  it("dades per a l'API sense els valors buits", () => {
    const e = { ...esborranyBuit(), nom: 'Pau', edat: '20', genere: 'masculi' as const, valors: { 1: ' L ', 2: '  ' } }
    // L'atribut 3 no té cap valor a l'esborrany
    expect(dadesDEsborrany(e, [...atributs, { id: 3, nom: 'Mida', tipus: 'string' }])).toEqual({
      nom: 'Pau',
      edat: 20,
      genere: 'masculi',
      esAdministrador: false,
      esInterpret: false,
      valors: [{ atributId: 1, valor: 'L' }],
    })
  })
})
