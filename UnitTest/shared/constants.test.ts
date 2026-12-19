// Tests de les constants compartides (packages/shared/src/constants.ts).

import { describe, expect, it } from 'vitest'
import {
  ATRIBUTS_BASICS,
  GENERES,
  IMATGE_PERFILS,
  IMATGE_TIPUS,
  TIPUS_ATRIBUT,
  TIPUS_ATRIBUT_PECA,
} from '@tfg-vestulari/shared'

describe('constants', () => {
  it('els atributs bàsics del perfil', () => expect(ATRIBUTS_BASICS).toEqual(['Nom', 'Edat', 'Gènere']))

  it('els gèneres coincideixen amb els de la base de dades', () => {
    expect(GENERES.map((g) => g.valor)).toEqual(['masculi', 'femeni', 'altres'])
  })

  it('els tipus de peça tenen els dels perfils més el color', () => {
    expect(TIPUS_ATRIBUT.map((t) => t.valor)).toEqual(['string', 'integer'])
    expect(TIPUS_ATRIBUT_PECA.map((t) => t.valor)).toEqual(['string', 'integer', 'color'])
  })

  it('les imatges: formats acceptats i el vestuari amb més qualitat que la resta', () => {
    expect(IMATGE_TIPUS).toEqual(['image/jpeg', 'image/png', 'image/webp'])
    expect(IMATGE_PERFILS.vestuari.costatMax).toBeGreaterThan(IMATGE_PERFILS.entitat.costatMax)
    expect(IMATGE_PERFILS.entitat.costatMax).toBeGreaterThan(IMATGE_PERFILS.usuari.costatMax)
  })
})
