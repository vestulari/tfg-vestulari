// Tests de les regles de validació compartides entre la web i l'API (packages/shared/src/validacio.ts).

import { describe, expect, it } from 'vitest'
import * as v from '@tfg-vestulari/shared'
import {
  ACTUACIO_NOM_MAX,
  ATRIBUTS_MAX,
  COLORS_MAX,
  CORREU_MAX,
  DESCRIPCIO_MAX,
  ESCENES_MAX,
  NOM_MAX,
  VALOR_MAX,
  codiPeca,
  dataAAAAMMDD,
  errorAtributs,
  errorColorNou,
  errorColors,
  errorCorreu,
  errorDataActuacio,
  avuiArreu,
  errorDataCreacio,
  errorDataEstrena,
  errorDescripcio,
  errorEdat,
  errorEscenes,
  errorGenere,
  errorImatge,
  errorNom,
  errorNomActuacio,
  errorNomAtribut,
  errorNomColor,
  errorNomEntitat,
  errorNomEscena,
  errorNomEspectacle,
  errorNomPeca,
  errorNomPerfil,
  errorNomTipusPeca,
  errorPeca,
  errorPerfil,
  errorPermisos,
  errorTipusPeca,
  errorValor,
  errorValorPeca,
  esHex,
  mateixNom,
  primerDiaEstrena,
  validaActuacio,
  validaColorNou,
  validaColors,
  validaEntitatEditada,
  validaEntitatNova,
  validaEspectacle,
  validaPeca,
  validaPerfil,
  validaPlantilla,
  validaTipusPeca,
} from '@tfg-vestulari/shared'

const llarg = (n: number) => 'a'.repeat(n)

describe('errorNom (nom d\'usuari)', () => {
  it('accepta un nom normal', () => expect(errorNom('Marc')).toBeNull())
  it('és obligatori', () => expect(errorNom('')).toBe("El nom d'usuari és obligatori."))
  it('té un màxim i compta bé els emojis', () => {
    expect(errorNom('😀'.repeat(NOM_MAX))).toBeNull()
    expect(errorNom(llarg(NOM_MAX + 1))).toContain(`${NOM_MAX}`)
  })
  it('no pot tenir espais als costats', () => expect(errorNom(' Marc')).toContain('espai'))
})

describe('noms amb errorNomText', () => {
  const casos: [string, (n: string) => string | null, number][] = [
    ["l'entitat", errorNomEntitat, 60],
    ['el perfil', errorNomPerfil, 40],
    ["l'atribut", errorNomAtribut, 30],
    ['el tipus de peça', errorNomTipusPeca, 40],
    ['la peça', errorNomPeca, 60],
    ['el color', errorNomColor, 30],
    ["l'espectacle", errorNomEspectacle, 80],
    ["l'escena", errorNomEscena, 60],
    ["l'actuació", errorNomActuacio, ACTUACIO_NOM_MAX],
  ]
  it.each(casos)('nom de %s', (_q, f, max) => {
    expect(f('Nom')).toBeNull()
    expect(f('   ')).toMatch(/obligatori/)
    expect(f(llarg(max))).toBeNull()
    expect(f(llarg(max + 1))).toContain(`${max} caràcters`)
    expect(f('Nom ')).toMatch(/espai/)
  })
})

describe('errorDescripcio', () => {
  it('és opcional però té un màxim', () => {
    expect(errorDescripcio('')).toBeNull()
    expect(errorDescripcio(llarg(DESCRIPCIO_MAX))).toBeNull()
    expect(errorDescripcio(llarg(DESCRIPCIO_MAX + 1))).toContain(`${DESCRIPCIO_MAX}`)
  })
})

describe('avuiArreu', () => {
  it("és el dia d'avui a UTC+14, sigui quina sigui l'hora", () => {
    // Les 23:30 UTC del 31 de desembre ja són l'1 de gener a UTC+14 (i a les 00:30 d'aquí)
    const d = avuiArreu(new Date(Date.UTC(2026, 11, 31, 23, 30)))
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 0, 1])
    // A les 08:00 UTC ja és el dia següent a UTC+14
    const e = avuiArreu(new Date(Date.UTC(2026, 5, 15, 8, 0)))
    expect([e.getFullYear(), e.getMonth(), e.getDate()]).toEqual([2026, 5, 15])
    const f = avuiArreu(new Date(Date.UTC(2026, 5, 15, 10, 0)))
    expect([f.getFullYear(), f.getMonth(), f.getDate()]).toEqual([2026, 5, 16])
    expect(avuiArreu()).toBeInstanceOf(Date)
  })
})

describe('errorDataCreacio', () => {
  const avui = new Date(2026, 5, 15) // 15 de juny de 2026

  it("l'any és obligatori i ha de ser un enter", () => {
    expect(errorDataCreacio(null, null, null, avui)).toBe("L'any de creació és obligatori.")
    expect(errorDataCreacio(2000.5, null, null, avui)).toBe("L'any de creació és obligatori.")
  })
  it("l'any ha d'estar entre 1000 i l'any actual", () => {
    expect(errorDataCreacio(999, null, null, avui)).toContain('entre 1000 i 2026')
    expect(errorDataCreacio(2027, null, null, avui)).toContain('entre 1000 i 2026')
    expect(errorDataCreacio(1990, null, null, avui)).toBeNull()
  })
  it('el dia exigeix el mes', () => {
    expect(errorDataCreacio(1990, null, 5, avui)).toBe('Per indicar el dia cal indicar també el mes.')
  })
  it('el mes ha de ser entre 1 i 12', () => {
    expect(errorDataCreacio(1990, 0, null, avui)).toContain('entre 1 i 12')
    expect(errorDataCreacio(1990, 13, null, avui)).toContain('entre 1 i 12')
    expect(errorDataCreacio(1990, 1.5, null, avui)).toContain('entre 1 i 12')
    expect(errorDataCreacio(1990, 12, null, avui)).toBeNull()
  })
  it('el dia ha de ser vàlid i existir en aquell mes', () => {
    expect(errorDataCreacio(1990, 2, 0, avui)).toBe('El dia no és vàlid.')
    expect(errorDataCreacio(1990, 2, 1.5, avui)).toBe('El dia no és vàlid.')
    expect(errorDataCreacio(2023, 2, 29, avui)).toBe('Aquest dia no existeix en aquest mes.')
    expect(errorDataCreacio(2024, 2, 29, avui)).toBeNull()
  })
  it('no pot ser futura', () => {
    expect(errorDataCreacio(2026, 7, null, avui)).toBe('La data no pot ser futura.')
    expect(errorDataCreacio(2026, 6, 16, avui)).toBe('La data no pot ser futura.')
    expect(errorDataCreacio(2026, 6, 15, avui)).toBeNull()
    expect(errorDataCreacio(2026, 6, null, avui)).toBeNull()
    expect(errorDataCreacio(2026, 5, 31, avui)).toBeNull()
  })
  it('per defecte fa servir avui', () => {
    expect(errorDataCreacio(2000, 1, 1)).toBeNull()
  })
})

describe('errorDataEstrena', () => {
  it('pot ser futura, fins al 9999', () => {
    expect(errorDataEstrena(2999, 12, 31)).toBeNull()
    expect(errorDataEstrena(10000, null, null)).toContain('entre 1000 i 9999')
    expect(errorDataEstrena(null, null, null)).toBe("L'any d'estrena és obligatori.")
  })
})

describe('errorEdat i errorGenere', () => {
  it("l'edat és obligatòria, entera i entre 0 i 120", () => {
    expect(errorEdat(null)).toContain('obligatòria')
    expect(errorEdat(3.5)).toContain('obligatòria')
    expect(errorEdat(-1)).toContain('entre 0 i 120')
    expect(errorEdat(121)).toContain('entre 0 i 120')
    expect(errorEdat(0)).toBeNull()
    expect(errorEdat(120)).toBeNull()
  })
  it('el gènere ha de ser un dels permesos', () => {
    expect(errorGenere('femeni')).toBeNull()
    expect(errorGenere('x')).toBe('Cal triar un gènere.')
  })
})

describe('errorValor', () => {
  it('els valors buits són vàlids', () => expect(errorValor('Talla', 'string', '   ')).toBeNull())
  it('té un màxim de llargada', () => {
    expect(errorValor('Talla', 'string', llarg(VALOR_MAX))).toBeNull()
    expect(errorValor('Talla', 'string', llarg(VALOR_MAX + 1))).toContain('«Talla»')
  })
  it('els números han de ser enters', () => {
    expect(errorValor('Alçada', 'integer', '-12')).toBeNull()
    expect(errorValor('Alçada', 'integer', '1.5')).toBe('«Alçada» ha de ser un número enter.')
    expect(errorValor('Alçada', 'integer', '1234567890')).toContain('enter')
  })
})

describe('errorAtributs', () => {
  it('accepta atributs vàlids', () => {
    expect(errorAtributs([{ nom: 'Talla', tipus: 'string' }, { nom: 'Alçada', tipus: 'integer' }])).toBeNull()
  })
  it('té un màxim', () => {
    const molts = Array.from({ length: ATRIBUTS_MAX + 1 }, (_, i) => ({ nom: `a${i}`, tipus: 'string' }))
    expect(errorAtributs(molts)).toContain(`${ATRIBUTS_MAX}`)
  })
  it('comprova el nom i el tipus', () => {
    expect(errorAtributs([{ nom: '', tipus: 'string' }])).toMatch(/obligatori/)
    expect(errorAtributs([{ nom: 'Talla', tipus: 'color' }])).toBe("Cal triar el tipus de l'atribut «Talla».")
  })
  it('no es poden repetir ni amb els bàsics (sense accents ni majúscules)', () => {
    expect(errorAtributs([{ nom: 'genere', tipus: 'string' }])).toContain('atribut bàsic')
    expect(errorAtributs([{ nom: 'Talla', tipus: 'string' }, { nom: 'TALLA', tipus: 'integer' }])).toContain('«TALLA»')
  })
})

describe('mateixNom', () => {
  it('ignora majúscules, accents i espais dels costats', () => {
    expect(mateixNom(' Pantaló', 'pantalo ')).toBe(true)
    expect(mateixNom('Pantaló', 'Camisa')).toBe(false)
  })
})

describe('errorPerfil', () => {
  const atributs = [{ nom: 'Talla', tipus: 'string' as const }, { nom: 'Pes', tipus: 'integer' as const }]
  const perfil = { nom: 'Anna', edat: 20, genere: 'femeni' as const, esInterpret: true, valors: [] as { atribut: string; valor: string }[] }

  it('accepta un perfil vàlid', () => {
    expect(errorPerfil({ ...perfil, valors: [{ atribut: 'Talla', valor: 'M' }] }, atributs)).toBeNull()
  })
  it('comprova nom, edat i gènere', () => {
    expect(errorPerfil({ ...perfil, nom: '' }, atributs)).toMatch(/obligatori/)
    expect(errorPerfil({ ...perfil, edat: 200 }, atributs)).toContain('edat')
    expect(errorPerfil({ ...perfil, genere: 'x' as never }, atributs)).toBe('Cal triar un gènere.')
  })
  it('els valors han de ser d\'atributs existents, sense repetir, i del tipus correcte', () => {
    expect(errorPerfil({ ...perfil, valors: [{ atribut: 'Color', valor: 'x' }] }, atributs)).toContain('no existeix')
    expect(
      errorPerfil({ ...perfil, valors: [{ atribut: 'Talla', valor: 'M' }, { atribut: 'Talla', valor: 'L' }] }, atributs)
    ).toContain('repetit')
    expect(errorPerfil({ ...perfil, valors: [{ atribut: 'Pes', valor: 'molt' }] }, atributs)).toContain('enter')
  })
})

describe('validaEntitatEditada', () => {
  const avui = new Date(2026, 5, 15)
  const bona = { nom: 'Esbart', descripcio: ' Hola ', anyCreacio: 1990, mesCreacio: 3, diaCreacio: 4 }

  it('retorna les dades netes', () => {
    expect(validaEntitatEditada(bona, avui)).toEqual({
      ok: true,
      dades: { nom: 'Esbart', descripcio: 'Hola', anyCreacio: 1990, mesCreacio: 3, diaCreacio: 4 },
    })
  })
  it('la descripció, el mes i el dia són opcionals', () => {
    const r = validaEntitatEditada({ nom: 'Esbart', anyCreacio: 1990, descripcio: null }, avui)
    expect(r).toEqual({ ok: true, dades: { nom: 'Esbart', descripcio: '', anyCreacio: 1990, mesCreacio: null, diaCreacio: null } })
  })
  it('rebutja cossos mal formats', () => {
    expect(validaEntitatEditada(null, avui)).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(validaEntitatEditada([], avui)).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(validaEntitatEditada({ ...bona, nom: 3 }, avui)).toEqual({ ok: false, error: "Falta el nom de l'entitat." })
    expect(validaEntitatEditada({ ...bona, descripcio: 3 }, avui)).toEqual({ ok: false, error: 'La descripció no és vàlida.' })
    expect(validaEntitatEditada({ ...bona, anyCreacio: '1990' }, avui)).toEqual({ ok: false, error: "Falta l'any de creació." })
    expect(validaEntitatEditada({ ...bona, mesCreacio: 'x' }, avui)).toEqual({ ok: false, error: 'La data de creació no és vàlida.' })
    expect(validaEntitatEditada({ ...bona, diaCreacio: 2.5 }, avui)).toEqual({ ok: false, error: 'La data de creació no és vàlida.' })
  })
  it('passa els errors de les regles', () => {
    expect(validaEntitatEditada({ ...bona, nom: '' }, avui)).toEqual({ ok: false, error: "El nom de l'entitat és obligatori." })
    expect(validaEntitatEditada({ ...bona, anyCreacio: 2030 }, avui).ok).toBe(false)
  })
  it('per defecte fa servir avui', () => expect(validaEntitatEditada(bona).ok).toBe(true))
})

describe('validaEntitatNova', () => {
  const avui = new Date(2026, 5, 15)
  const bona = {
    nom: 'Esbart',
    anyCreacio: 1990,
    atributs: [{ nom: 'Talla', tipus: 'string' }],
    perfil: { nom: 'Anna', edat: 30, genere: 'femeni', esInterpret: false, valors: [{ atribut: 'Talla', valor: ' M ' }, { atribut: 'Talla', valor: '  ' }] },
  }

  it('retorna l\'entitat, els atributs i el perfil nets (sense valors buits)', () => {
    const r = validaEntitatNova(bona, avui)
    expect(r.ok && r.dades.perfil.valors).toEqual([{ atribut: 'Talla', valor: 'M' }])
    expect(r.ok && r.dades.atributs).toEqual([{ nom: 'Talla', tipus: 'string' }])
  })
  it('passa els errors de l\'entitat', () => {
    expect(validaEntitatNova({ ...bona, nom: '' }, avui).ok).toBe(false)
  })
  it('comprova els atributs', () => {
    expect(validaEntitatNova({ ...bona, atributs: 'x' }, avui)).toEqual({ ok: false, error: 'Els atributs no són vàlids.' })
    expect(validaEntitatNova({ ...bona, atributs: [3] }, avui)).toEqual({ ok: false, error: 'Algun atribut no és vàlid.' })
    expect(validaEntitatNova({ ...bona, atributs: [{ nom: 'X', tipus: 'color' }] }, avui)).toEqual({ ok: false, error: 'Algun atribut no és vàlid.' })
  })
  it('comprova el perfil', () => {
    expect(validaEntitatNova({ ...bona, perfil: null }, avui)).toEqual({ ok: false, error: 'Falta el perfil.' })
    expect(validaEntitatNova({ ...bona, perfil: { ...bona.perfil, esInterpret: 'si' } }, avui)).toEqual({ ok: false, error: 'El perfil no és vàlid.' })
    expect(validaEntitatNova({ ...bona, perfil: { ...bona.perfil, valors: [{ atribut: 1 }] } }, avui)).toEqual({ ok: false, error: 'Algun valor no és vàlid.' })
    expect(validaEntitatNova({ ...bona, perfil: { ...bona.perfil, edat: 300 } }, avui).ok).toBe(false)
  })
  it('per defecte fa servir avui', () => expect(validaEntitatNova(bona).ok).toBe(true))
})

describe('validaPlantilla', () => {
  const existents = [{ id: 1, nom: 'Talla', tipus: 'string' as const }]

  it('accepta atributs nous i existents', () => {
    const r = validaPlantilla({ atributs: [{ id: 1, nom: 'Talla gran', tipus: 'string' }, { nom: 'Pes', tipus: 'integer' }] }, existents)
    expect(r).toEqual({ ok: true, dades: [{ id: 1, nom: 'Talla gran', tipus: 'string' }, { id: null, nom: 'Pes', tipus: 'integer' }] })
  })
  it('rebutja cossos i atributs mal formats', () => {
    expect(validaPlantilla({}, existents)).toEqual({ ok: false, error: 'Els atributs no són vàlids.' })
    expect(validaPlantilla({ atributs: [null] }, existents)).toEqual({ ok: false, error: 'Algun atribut no és vàlid.' })
    expect(validaPlantilla({ atributs: [{ nom: 'X', tipus: 'color' }] }, existents)).toEqual({ ok: false, error: 'Algun atribut no és vàlid.' })
  })
  it("l'id ha de ser d'un atribut existent, sense repetir ni canviar de tipus", () => {
    expect(validaPlantilla({ atributs: [{ id: 9, nom: 'X', tipus: 'string' }] }, existents).ok).toBe(false)
    expect(validaPlantilla({ atributs: [{ id: '1', nom: 'X', tipus: 'string' }] }, existents).ok).toBe(false)
    expect(validaPlantilla({ atributs: [{ id: 1, nom: 'A', tipus: 'string' }, { id: 1, nom: 'B', tipus: 'string' }] }, existents).ok).toBe(false)
    expect(validaPlantilla({ atributs: [{ id: 1, nom: 'Talla', tipus: 'integer' }] }, existents)).toEqual({
      ok: false,
      error: "No es pot canviar el tipus de l'atribut «Talla».",
    })
  })
  it('passa els errors de les regles dels atributs', () => {
    expect(validaPlantilla({ atributs: [{ nom: 'Nom', tipus: 'string' }] }, existents).ok).toBe(false)
  })
})

describe('validaPerfil', () => {
  const atributs = [{ id: 1, nom: 'Talla', tipus: 'string' as const }, { id: 2, nom: 'Pes', tipus: 'integer' as const }]
  const bo = { nom: 'Anna', edat: 20, genere: 'femeni', esAdministrador: true, esInterpret: false, valors: [{ atributId: 1, valor: ' M ' }, { atributId: 2, valor: '' }] }

  it('errorPermisos exigeix algun permís', () => {
    expect(errorPermisos(false, false)).toBe('Cal triar almenys un tipus de permís.')
    expect(errorPermisos(false, true)).toBeNull()
  })
  it('retorna el perfil net, sense valors buits', () => {
    expect(validaPerfil(bo, atributs)).toEqual({
      ok: true,
      dades: { nom: 'Anna', edat: 20, genere: 'femeni', esAdministrador: true, esInterpret: false, valors: [{ atributId: 1, valor: 'M' }] },
    })
  })
  it('rebutja cossos mal formats', () => {
    expect(validaPerfil('x', atributs)).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(validaPerfil({ ...bo, valors: null }, atributs)).toEqual({ ok: false, error: 'El perfil no és vàlid.' })
    expect(validaPerfil({ ...bo, valors: [{ atributId: '1', valor: 'x' }] }, atributs)).toEqual({ ok: false, error: 'Algun valor no és vàlid.' })
  })
  it('passa els errors de les regles', () => {
    expect(validaPerfil({ ...bo, esAdministrador: false }, atributs)).toEqual({ ok: false, error: 'Cal triar almenys un tipus de permís.' })
    expect(validaPerfil({ ...bo, valors: [{ atributId: 9, valor: 'x' }] }, atributs).ok).toBe(false)
    expect(validaPerfil({ ...bo, valors: [{ atributId: 1, valor: 'a' }, { atributId: 1, valor: 'b' }] }, atributs)).toEqual({
      ok: false,
      error: 'El valor de «Talla» està repetit.',
    })
    expect(validaPerfil({ ...bo, valors: [{ atributId: 2, valor: 'molt' }] }, atributs).ok).toBe(false)
  })
})

describe('tipus de peça', () => {
  const existents = [{ id: 1, nom: 'Color', tipus: 'color' as const }]

  it('errorTipusPeca comprova el nom, el màxim i els atributs', () => {
    expect(errorTipusPeca('Camisa', [{ nom: 'Color', tipus: 'color' }])).toBeNull()
    expect(errorTipusPeca('', [])).toMatch(/obligatori/)
    const molts = Array.from({ length: ATRIBUTS_MAX + 1 }, (_, i) => ({ nom: `a${i}`, tipus: 'string' }))
    expect(errorTipusPeca('Camisa', molts)).toContain(`${ATRIBUTS_MAX}`)
    expect(errorTipusPeca('Camisa', [{ nom: 'Talla', tipus: 'string' }, { nom: 'talla', tipus: 'string' }])).toBe(
      "L'atribut «talla» està repetit."
    )
  })
  it('validaTipusPeca retorna les dades netes', () => {
    expect(validaTipusPeca({ nom: 'Camisa', atributs: [{ id: 1, nom: 'Color', tipus: 'color' }, { nom: 'Talla', tipus: 'string' }] }, existents)).toEqual({
      ok: true,
      dades: { nom: 'Camisa', atributs: [{ id: 1, nom: 'Color', tipus: 'color' }, { id: null, nom: 'Talla', tipus: 'string' }] },
    })
  })
  it('validaTipusPeca rebutja dades mal formades', () => {
    expect(validaTipusPeca({ nom: 3, atributs: [] }, existents)).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(validaTipusPeca({ nom: 'C', atributs: [1] }, existents)).toEqual({ ok: false, error: 'Algun atribut no és vàlid.' })
    expect(validaTipusPeca({ nom: 'C', atributs: [{ nom: 'X', tipus: 'data' }] }, existents)).toEqual({ ok: false, error: 'Algun atribut no és vàlid.' })
    expect(validaTipusPeca({ nom: 'C', atributs: [{ id: 5, nom: 'X', tipus: 'color' }] }, existents).ok).toBe(false)
    expect(validaTipusPeca({ nom: 'C', atributs: [{ id: 'a', nom: 'X', tipus: 'color' }] }, existents).ok).toBe(false)
    expect(validaTipusPeca({ nom: 'C', atributs: [{ id: 1, nom: 'A', tipus: 'color' }, { id: 1, nom: 'B', tipus: 'color' }] }, existents).ok).toBe(false)
    expect(validaTipusPeca({ nom: 'C', atributs: [{ id: 1, nom: 'Color', tipus: 'string' }] }, existents)).toEqual({
      ok: false,
      error: "No es pot canviar el tipus de l'atribut «Color».",
    })
    expect(validaTipusPeca({ nom: '', atributs: [] }, existents).ok).toBe(false)
  })
})

describe('peces de roba', () => {
  const colors = [{ id: 7, nom: 'Blanc', hex: '#FFFFFF' }]
  const atributs = [
    { id: 1, nom: 'Color', tipus: 'color' as const },
    { id: 2, nom: 'Talla', tipus: 'string' as const },
    { id: 3, nom: 'Mida', tipus: 'integer' as const },
  ]

  it('codiPeca omple amb zeros i no talla mai', () => {
    expect(codiPeca(3, 7)).toBe('#03007')
    expect(codiPeca(123, 45678)).toBe('#12345678')
  })
  it('errorValorPeca: colors de la paleta, i la resta com errorValor', () => {
    expect(errorValorPeca(atributs[0], '7', colors)).toBeNull()
    expect(errorValorPeca(atributs[0], '', colors)).toBeNull()
    expect(errorValorPeca(atributs[0], '8', colors)).toContain('ja no existeix')
    expect(errorValorPeca(atributs[2], 'x', colors)).toContain('enter')
  })
  it('errorPeca comprova nom, descripció i valors', () => {
    const p = { nom: 'Camisa', descripcio: '', valors: [{ atributId: 1, valor: '7' }] }
    expect(errorPeca(p, atributs, colors)).toBeNull()
    expect(errorPeca({ ...p, nom: '' }, atributs, colors)).toMatch(/obligatori/)
    expect(errorPeca({ ...p, descripcio: llarg(DESCRIPCIO_MAX + 1) }, atributs, colors)).toContain('descripció')
    expect(errorPeca({ ...p, valors: [{ atributId: 9, valor: 'x' }] }, atributs, colors)).toContain('ja no existeix')
    expect(errorPeca({ ...p, valors: [{ atributId: 2, valor: 'a' }, { atributId: 2, valor: 'b' }] }, atributs, colors)).toContain('repetit')
    expect(errorPeca({ ...p, valors: [{ atributId: 1, valor: '99' }] }, atributs, colors)).toContain('ja no existeix')
  })
  it('validaPeca retorna les dades netes, sense valors buits', () => {
    const r = validaPeca(
      { nom: 'Camisa', descripcio: ' x ', tipusId: 4, valors: [{ atributId: 2, valor: ' M ' }, { atributId: 3, valor: ' ' }] },
      atributs,
      colors
    )
    expect(r).toEqual({ ok: true, dades: { nom: 'Camisa', descripcio: 'x', tipusId: 4, valors: [{ atributId: 2, valor: 'M' }] } })
    expect(validaPeca({ nom: 'Camisa', descripcio: null, tipusId: 4, valors: [] }, atributs, colors).ok).toBe(true)
  })
  it('validaPeca rebutja dades mal formades', () => {
    expect(validaPeca(null, atributs, colors)).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(validaPeca({ nom: 'C', tipusId: '4', valors: [] }, atributs, colors)).toEqual({ ok: false, error: 'La peça no és vàlida.' })
    expect(validaPeca({ nom: 'C', tipusId: 4, valors: [{ atributId: 1 }] }, atributs, colors)).toEqual({ ok: false, error: 'Algun valor no és vàlid.' })
    expect(validaPeca({ nom: '', tipusId: 4, valors: [] }, atributs, colors).ok).toBe(false)
  })
})

describe('colors del vestuari', () => {
  const existents = [{ id: 1, nom: 'Vermell', hex: '#D32F2F' }]

  it('esHex només accepta #RRGGBB', () => {
    expect(esHex('#a1B2c3')).toBe(true)
    expect(esHex('#abc')).toBe(false)
    expect(esHex('a1b2c3')).toBe(false)
  })
  it('errorColors comprova el màxim, els noms, els codis i les repeticions', () => {
    expect(errorColors([{ nom: 'Blanc', hex: '#FFFFFF' }])).toBeNull()
    expect(errorColors(Array.from({ length: COLORS_MAX + 1 }, (_, i) => ({ nom: `c${i}`, hex: '#000000' })))).toContain(`${COLORS_MAX}`)
    expect(errorColors([{ nom: '', hex: '#FFFFFF' }])).toMatch(/obligatori/)
    expect(errorColors([{ nom: 'Blanc', hex: 'blanc' }])).toBe('El codi del color «Blanc» no és vàlid.')
    expect(errorColors([{ nom: 'Blanc', hex: '#FFFFFF' }, { nom: 'blanc', hex: '#FFFFFE' }])).toBe('El color «blanc» està repetit.')
  })
  it('validaColors retorna la paleta amb els codis en majúscules', () => {
    expect(validaColors({ colors: [{ id: 1, nom: 'Vermell', hex: '#d32f2f' }, { nom: 'Blau', hex: '#0000ff' }] }, existents)).toEqual({
      ok: true,
      dades: [{ id: 1, nom: 'Vermell', hex: '#D32F2F' }, { id: null, nom: 'Blau', hex: '#0000FF' }],
    })
  })
  it('validaColors rebutja dades mal formades', () => {
    expect(validaColors({}, existents)).toEqual({ ok: false, error: 'Els colors no són vàlids.' })
    expect(validaColors({ colors: [{ nom: 'X' }] }, existents)).toEqual({ ok: false, error: 'Algun color no és vàlid.' })
    expect(validaColors({ colors: [{ id: 2, nom: 'X', hex: '#000000' }] }, existents)).toEqual({ ok: false, error: 'Algun color no és vàlid.' })
    expect(validaColors({ colors: [{ id: 'a', nom: 'X', hex: '#000000' }] }, existents).ok).toBe(false)
    expect(validaColors({ colors: [{ id: 1, nom: 'A', hex: '#000000' }, { id: 1, nom: 'B', hex: '#000000' }] }, existents).ok).toBe(false)
    expect(validaColors({ colors: [{ nom: 'X', hex: 'x' }] }, existents).ok).toBe(false)
  })
  it('errorColorNou comprova el màxim, el nom, el codi i que no hi sigui', () => {
    expect(errorColorNou({ nom: 'Verd', hex: '#00FF00' }, existents)).toBeNull()
    expect(errorColorNou({ nom: 'Verd', hex: '#00FF00' }, Array.from({ length: COLORS_MAX }, (_, i) => ({ id: i, nom: `c${i}`, hex: '#000000' })))).toContain(`${COLORS_MAX}`)
    expect(errorColorNou({ nom: '', hex: '#00FF00' }, existents)).toMatch(/obligatori/)
    expect(errorColorNou({ nom: 'Verd', hex: 'verd' }, existents)).toBe('El codi del color no és vàlid.')
    expect(errorColorNou({ nom: 'vérmell', hex: '#00FF00' }, existents)).toBe('Ja hi ha un color que es diu «vérmell».')
  })
  it('validaColorNou retorna el color en majúscules o l\'error', () => {
    expect(validaColorNou({ nom: 'Verd', hex: '#aabbcc' }, existents)).toEqual({ ok: true, dades: { nom: 'Verd', hex: '#AABBCC' } })
    expect(validaColorNou({ nom: 3 }, existents)).toEqual({ ok: false, error: 'El color no és vàlid.' })
    expect(validaColorNou({ nom: 'Vermell', hex: '#000000' }, existents).ok).toBe(false)
  })
})

describe('errorCorreu', () => {
  it('és obligatori i ha de tenir forma de correu', () => {
    expect(errorCorreu(' anna@exemple.cat ')).toBeNull()
    expect(errorCorreu('  ')).toBe('Cal escriure un correu.')
    expect(errorCorreu('anna@exemple')).toBe('El correu no és vàlid.')
    expect(errorCorreu(`${llarg(CORREU_MAX)}@a.cat`)).toBe('El correu no és vàlid.')
  })
})

describe('errorImatge', () => {
  it('comprova el format, la mida i que no sigui buida', () => {
    expect(errorImatge('image/png', 10, 100)).toBeNull()
    expect(errorImatge('image/gif', 10, 100)).toBe('La imatge ha de ser JPG, PNG o WEBP.')
    expect(errorImatge('image/png', 3 * 1024 * 1024, 2 * 1024 * 1024)).toBe('La imatge no pot ocupar més de 2 MB.')
    expect(errorImatge('image/webp', 300 * 1024, 200 * 1024)).toBe('La imatge no pot ocupar més de 200 KB.')
    expect(errorImatge('image/jpeg', 0, 100)).toBe('La imatge està buida.')
  })
})

describe('espectacles', () => {
  const existents = [{ id: 1, nom: 'Inici', ordre: 1 }]
  const bo = { nom: 'Espectacle', descripcio: ' d ', anyEstrena: 2027, mesEstrena: 5, diaEstrena: null, escenes: [{ id: 1, nom: 'Inici' }, { nom: 'Final' }] }

  it('errorEscenes comprova el màxim, els noms i les repeticions', () => {
    expect(errorEscenes([{ nom: 'A' }, { nom: 'B' }])).toBeNull()
    expect(errorEscenes(Array.from({ length: ESCENES_MAX + 1 }, (_, i) => ({ nom: `e${i}` })))).toContain(`${ESCENES_MAX}`)
    expect(errorEscenes([{ nom: '' }])).toMatch(/obligatori/)
    expect(errorEscenes([{ nom: 'Dansa' }, { nom: 'dansa' }])).toBe('Hi ha dues escenes que es diuen «dansa».')
  })
  it('validaEspectacle retorna les dades netes', () => {
    expect(validaEspectacle(bo, existents)).toEqual({
      ok: true,
      dades: { nom: 'Espectacle', descripcio: 'd', anyEstrena: 2027, mesEstrena: 5, diaEstrena: null, escenes: [{ id: 1, nom: 'Inici' }, { id: null, nom: 'Final' }] },
    })
    expect(validaEspectacle({ ...bo, descripcio: undefined }, existents).ok).toBe(true)
  })
  it('validaEspectacle rebutja dades mal formades', () => {
    expect(validaEspectacle({ nom: 'x' }, existents)).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(validaEspectacle({ ...bo, nom: 1 }, existents)).toEqual({ ok: false, error: "Falta el nom de l'espectacle." })
    expect(validaEspectacle({ ...bo, descripcio: 1 }, existents)).toEqual({ ok: false, error: 'La descripció no és vàlida.' })
    expect(validaEspectacle({ ...bo, anyEstrena: null }, existents)).toEqual({ ok: false, error: "Falta l'any d'estrena." })
    expect(validaEspectacle({ ...bo, mesEstrena: 'x' }, existents)).toEqual({ ok: false, error: "La data d'estrena no és vàlida." })
    expect(validaEspectacle({ ...bo, escenes: [{ nom: 3 }] }, existents)).toEqual({ ok: false, error: 'Alguna escena no és vàlida.' })
    expect(validaEspectacle({ ...bo, escenes: [{ id: 9, nom: 'X' }] }, existents)).toEqual({ ok: false, error: 'Alguna escena no és vàlida.' })
    expect(validaEspectacle({ ...bo, escenes: [{ id: 'a', nom: 'X' }] }, existents).ok).toBe(false)
    expect(validaEspectacle({ ...bo, escenes: [{ id: 1, nom: 'A' }, { id: 1, nom: 'B' }] }, existents).ok).toBe(false)
    expect(validaEspectacle({ ...bo, nom: '' }, existents).ok).toBe(false)
  })
})

describe('actuacions', () => {
  it('dataAAAAMMDD només passa dates que existeixen', () => {
    expect(dataAAAAMMDD(5, 3, 2026)).toBe('2026-03-05')
    expect(dataAAAAMMDD(null, 3, 2026)).toBeNull()
    expect(dataAAAAMMDD(1.5, 3, 2026)).toBeNull()
    expect(dataAAAAMMDD(1, 13, 2026)).toBeNull()
    expect(dataAAAAMMDD(1, 1, 999)).toBeNull()
    expect(dataAAAAMMDD(0, 1, 2026)).toBeNull()
    expect(dataAAAAMMDD(30, 2, 2026)).toBeNull()
  })
  it('primerDiaEstrena posa l\'1 on no se sap el mes o el dia', () => {
    expect(primerDiaEstrena(2026, null, null)).toBe('2026-01-01')
    expect(primerDiaEstrena(2026, 5, 9)).toBe('2026-05-09')
  })
  it('errorDataActuacio', () => {
    expect(errorDataActuacio(null, 1, 2026, '2026-01-01')).toBe('És obligatori tenir una data.')
    expect(errorDataActuacio(31, 2, 2026, '2026-01-01')).toBe('Aquesta data no és vàlida.')
    expect(errorDataActuacio(1, 1, 2025, '2026-01-01')).toBe("No es pot fer una actuació abans de l'estrena.")
    expect(errorDataActuacio(1, 1, 2026, '2026-01-01')).toBeNull()
  })
  const escenes = [{ id: 1, nom: 'Jota' }, { id: 2, nom: 'Final' }]
  const interprets = [{ id: 5, nom: 'Anna' }, { id: 6, nom: 'Pau' }]
  const escena = (escenaId: number, posicions: unknown[] = []) => ({ escenaId, posicions })
  // Una posició amb el figurí buit (es pot canviar el que calgui)
  const pos = (perfilId: number, x: number, y: number, figuri: object = {}) => ({ perfilId, x, y, peces: [], descripcio: '', ...figuri })
  const peces = [{ id: 20, nom: 'Faldilla' }, { id: 21, nom: 'Mocador' }]

  it('validaActuacio retorna les dades netes (amb les posicions de cada escena)', () => {
    const cos = {
      nom: 'Festa',
      data: '2026-06-01',
      escenes: [escena(1, [{ ...pos(5, 500, 500, { peces: [20], descripcio: '  Amb barretina ' }), z: 1 }])],
      persones: [5],
      copiaDe: 3,
    }
    expect(validaActuacio(cos, escenes, interprets, '2026-01-01', peces)).toEqual({
      ok: true,
      dades: {
        nom: 'Festa',
        data: '2026-06-01',
        escenes: [escena(1, [pos(5, 500, 500, { peces: [20], descripcio: 'Amb barretina' })])],
        persones: [5],
        copiaDe: 3,
      },
    })
  })
  it('validaActuacio rebutja dades mal formades', () => {
    const bo = { nom: 'Festa', data: '2026-06-01', escenes: [escena(1)], persones: [5] }
    const v = (cos: unknown) => validaActuacio(cos, escenes, interprets, '2026-01-01')
    expect(v({ nom: 'x' })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, nom: 1 })).toEqual({ ok: false, error: "Falta el nom de l'actuació." })
    expect(v({ ...bo, copiaDe: 'x' })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [1] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [{ escenaId: '1', posicions: [] }] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [{ escenaId: 1 }] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [escena(1, [pos(5, 1.5, 500)])] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [escena(1, [{ perfilId: 5, x: 500, y: 500 }])] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [escena(1, [pos(5, 500, 500, { peces: ['20'] })])] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [escena(1, [pos(5, 500, 500, { peces: 20 })])] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [escena(1, [pos(5, 500, 500, { descripcio: null })])] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [escena(1, [null])] })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v({ ...bo, escenes: [escena(3)] })).toEqual({ ok: false, error: "Alguna escena no és d'aquest espectacle." })
    expect(v({ ...bo, escenes: [escena(1), escena(1)] })).toEqual({ ok: false, error: "Alguna escena no és d'aquest espectacle." })
    expect(v({ ...bo, persones: ['5'] })).toEqual({ ok: false, error: "Alguna persona no és un intèrpret de l'entitat." })
    expect(v({ ...bo, data: '01/06/2026' })).toEqual({ ok: false, error: 'És obligatori tenir una data.' })
    expect(v({ ...bo, data: 3 })).toEqual({ ok: false, error: 'És obligatori tenir una data.' })
    expect(v({ ...bo, nom: '' }).ok).toBe(false)
  })
  it("validaActuacio comprova l'escenari de cada escena", () => {
    const v = (posicions: unknown[]) =>
      validaActuacio({ nom: 'Festa', data: '2026-06-01', escenes: [escena(1), escena(2, posicions)], persones: [5, 6] }, escenes, interprets, '2026-01-01', peces)
    expect(v([pos(7, 500, 500)])).toEqual({ ok: false, error: "A l'escenari hi ha alguna persona que no actua en aquesta actuació." })
    expect(v([pos(5, 500, 500), pos(6, 520, 500)])).toEqual({
      ok: false,
      error: "Anna i Pau estan una sobre l'altra a l'escena «Final».",
    })
    expect(v([pos(5, 0, 500)])).toEqual({ ok: false, error: "Anna queda fora de l'escenari a l'escena «Final»." })
    expect(v([pos(5, 500, 500), pos(6, 600, 500)]).ok).toBe(true)
  })
  it('validaActuacio comprova el vestuari de cada escena (una peça no es comparteix dins d\'una escena)', () => {
    const v = (posicions: unknown[]) =>
      validaActuacio({ nom: 'Festa', data: '2026-06-01', escenes: [escena(1), escena(2, posicions)], persones: [5, 6] }, escenes, interprets, '2026-01-01', peces)
    expect(v([pos(5, 500, 500, { peces: [99] })])).toEqual({ ok: false, error: "Alguna peça no és del vestuari de l'entitat." })
    expect(v([pos(5, 500, 500, { peces: [20] }), pos(6, 700, 500, { peces: [20] })])).toEqual({
      ok: false,
      error: "«Faldilla» la porten Anna i Pau a l'escena «Final».",
    })
    expect(v([pos(5, 500, 500, { peces: [20, 21] }), pos(6, 700, 500, { peces: [] , descripcio: 'Res' })]).ok).toBe(true)
    // La mateixa peça en escenes diferents sí que es pot
    const duesEscenes = validaActuacio(
      { nom: 'Festa', data: '2026-06-01', escenes: [escena(1, [pos(5, 500, 500, { peces: [20] })]), escena(2, [pos(6, 500, 500, { peces: [20] })])], persones: [5, 6] },
      escenes,
      interprets,
      '2026-01-01',
      peces
    )
    expect(duesEscenes.ok).toBe(true)
    // Sense inventari, cap peça és de l'entitat
    expect(
      validaActuacio({ nom: 'Festa', data: '2026-06-01', escenes: [escena(1, [pos(5, 500, 500, { peces: [20] })])], persones: [5] }, escenes, interprets, '2026-01-01').ok
    ).toBe(false)
  })
})

describe("l'escenari", () => {
  it('dins de l\'escenari: el requadre de la persona sencer', () => {
    expect(v.dinsEscenari({ x: v.X_MIN, y: v.Y_MIN })).toBe(true)
    expect(v.dinsEscenari({ x: v.X_MAX, y: v.Y_MAX })).toBe(true)
    expect(v.dinsEscenari({ x: v.X_MIN - 1, y: 500 })).toBe(false)
    expect(v.dinsEscenari({ x: 500, y: v.Y_MAX + 1 })).toBe(false)
  })

  it('dues persones se solapen si els requadres es trepitgen (tocar-se pels costats no)', () => {
    expect(v.esSolapen({ x: 500, y: 500 }, { x: 599, y: 500 })).toBe(true)
    expect(v.esSolapen({ x: 500, y: 500 }, { x: 600, y: 500 })).toBe(false)
    expect(v.esSolapen({ x: 500, y: 500 }, { x: 500, y: 700 })).toBe(false)
    expect(v.esSolapen({ x: 500, y: 500 }, { x: 550, y: 650 })).toBe(true)
  })

  it('errorPosicions: repetits, fora i solapats, amb el nom (o "Una persona")', () => {
    const noms = new Map([[3, 'Anna'], [4, 'Pau']])
    expect(v.errorPosicions([{ perfilId: 3, x: 500, y: 500 }, { perfilId: 4, x: 700, y: 500 }], noms)).toBeNull()
    expect(v.errorPosicions([{ perfilId: 3, x: 500, y: 500 }, { perfilId: 3, x: 700, y: 500 }], noms)).toBe("Anna surt dos cops a l'escenari.")
    expect(v.errorPosicions([{ perfilId: 3, x: 0, y: 500 }], noms)).toBe("Anna queda fora de l'escenari.")
    expect(v.errorPosicions([{ perfilId: 3, x: 500, y: 500 }, { perfilId: 4, x: 520, y: 500 }], noms)).toBe("Anna i Pau estan una sobre l'altra.")
    expect(v.errorPosicions([{ perfilId: 9, x: 0, y: 0 }])).toBe("Una persona queda fora de l'escenari.")
  })

  it('errorComentari i validaComentari: el text (net) i, si és una resposta, a quin comentari respon', () => {
    expect(v.errorComentari('  ')).toBe('El comentari no pot estar buit.')
    expect(v.errorComentari('x'.repeat(v.COMENTARI_MAX))).toBeNull()
    expect(v.errorComentari('x'.repeat(v.COMENTARI_MAX + 1))).toBe(`El comentari no pot tenir més de ${v.COMENTARI_MAX} caràcters.`)
    expect(v.validaComentari({ cos: '  Va per sobre  ' })).toEqual({ ok: true, dades: { cos: 'Va per sobre', respostaA: null } })
    expect(v.validaComentari({ cos: 'Gràcies', respostaA: 4 })).toEqual({ ok: true, dades: { cos: 'Gràcies', respostaA: 4 } })
    expect(v.validaComentari({ cos: 'Gràcies', respostaA: null })).toEqual({ ok: true, dades: { cos: 'Gràcies', respostaA: null } })
    expect(v.validaComentari(null)).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v.validaComentari({ cos: 3 })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v.validaComentari({ cos: 'x', respostaA: '4' })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v.validaComentari({ cos: 'x', respostaA: 0 })).toEqual({ ok: false, error: 'Dades no vàlides.' })
    expect(v.validaComentari({ cos: '' })).toEqual({ ok: false, error: 'El comentari no pot estar buit.' })
  })

  it('errorFigurins: peces repetides (a la mateixa persona o entre persones) i descripció massa llarga', () => {
    const persones = new Map([[3, 'Anna'], [4, 'Pau']])
    const peces = new Map([[20, 'Faldilla']])
    const f = (perfilId: number, pecesIds: number[], descripcio = '') => ({ perfilId, peces: pecesIds, descripcio })
    expect(v.errorFigurins([f(3, [20]), f(4, [21])], persones, peces)).toBeNull()
    expect(v.errorFigurins([f(3, [20, 20])], persones, peces)).toBe('Anna porta dos cops «Faldilla».')
    expect(v.errorFigurins([f(3, [20]), f(4, [20])], persones, peces)).toBe('«Faldilla» la porten Anna i Pau.')
    expect(v.errorFigurins([f(9, [21]), f(8, [21])])).toBe('«una peça» la porten Una persona i Una persona.')
    expect(v.errorFigurins([f(3, [], 'x'.repeat(v.DESCRIPCIO_MAX))], persones)).toBeNull()
    expect(v.errorFigurins([f(3, [], 'x'.repeat(v.DESCRIPCIO_MAX + 1))], persones)).toBe(
      `Anna: la descripció del figurí no pot tenir més de ${v.DESCRIPCIO_MAX} caràcters.`
    )
  })
})
