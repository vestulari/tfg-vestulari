// Regles de validació compartides entre el frontend i l'API.
import { ATRIBUTS_BASICS, GENERES, IMATGE_TIPUS, TIPUS_ATRIBUT_PECA } from './constants'
import type {
  ActuacioDadesDto,
  ComentariNouDto,
  AtributDto,
  EscenaDto,
  EspectacleDadesDto,
  PosicioEscenariDto,
  AtributPecaDto,
  ColorDadesDto,
  ColorDto,
  PecaDadesDto,
  TipusPecaDadesDto,
  ValorPecaDto,
  AtributNouDto,
  AtributPlantillaDto,
  PerfilDadesDto,
  ValorPerfilDto,
  EntitatEditadaDto,
  EntitatNovaDto,
  PerfilNouDto,
  TipusAtribut,
} from './dto'

// ---------- Nom d'usuari ----------
export const NOM_MIN = 1
export const NOM_MAX = 40

// Retorna el missatge d'error, o null si el nom d'usuari és vàlid.
export function errorNom(nom: string): string | null {
  const longitud = Array.from(nom).length
  if (longitud < NOM_MIN) return "El nom d'usuari és obligatori."
  if (longitud > NOM_MAX) return `El nom no pot tenir més de ${NOM_MAX} caràcters.`
  if (nom !== nom.trim()) return 'El nom no pot començar ni acabar amb un espai.'
  return null
}

// ---------- Límits de la creació d'entitats ----------
export const ENTITAT_NOM_MAX = 60
export const DESCRIPCIO_MAX = 2000
export const COMENTARI_MAX = 1000
export const PERFIL_NOM_MAX = 40
export const ATRIBUT_NOM_MAX = 30
export const ATRIBUTS_MAX = 20
export const VALOR_MAX = 200
export const EDAT_MIN = 0
export const EDAT_MAX = 120
export const ANY_MIN = 1000

// Llargada real d'un text (compta bé els accents i els emojis)
const longitud = (s: string) => Array.from(s).length
// Per comparar noms sense distingir majúscules ni accents
const clau = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

// Validació comuna dels noms: obligatori, sense passar del màxim i sense espais al principi ni al final
function errorNomText(
  nom: string,
  obligatori: string,
  nomComplet: string,
  max: number
): string | null {
  if (nom.trim() === '') return obligatori
  if (longitud(nom) > max) return `${nomComplet} no pot tenir més de ${max} caràcters.`
  if (nom !== nom.trim()) return `${nomComplet} no pot començar ni acabar amb un espai.`
  return null
}

// Validació dels noms de l'entitat, del perfil i dels atributs
export const errorNomEntitat = (nom: string) =>
  errorNomText(nom, "El nom de l'entitat és obligatori.", "El nom de l'entitat", ENTITAT_NOM_MAX)

export const errorNomPerfil = (nom: string) =>
  errorNomText(nom, 'El nom del perfil és obligatori.', 'El nom del perfil', PERFIL_NOM_MAX)

export const errorNomAtribut = (nom: string) =>
  errorNomText(nom, "El nom de l'atribut és obligatori.", "El nom de l'atribut", ATRIBUT_NOM_MAX)

// La descripció és opcional, però té un màxim
export function errorDescripcio(text: string): string | null {
  return longitud(text) > DESCRIPCIO_MAX
    ? `La descripció no pot tenir més de ${DESCRIPCIO_MAX} caràcters.`
    : null
}

// Comprovacions comunes d'una data on només l'any és obligatori i el dia exigeix el mes.
// anyMax és l'any més gran que es deixa posar, i quina diu de quina data es tracta (per als missatges).
function errorDataParcial(
  any: number | null,
  mes: number | null,
  dia: number | null,
  anyMax: number,
  quina: string
): string | null {
  if (any === null || !Number.isInteger(any)) return `L'any ${quina} és obligatori.`
  if (any < ANY_MIN || any > anyMax) return `L'any ha d'estar entre ${ANY_MIN} i ${anyMax}.`

  if (mes === null) return dia === null ? null : 'Per indicar el dia cal indicar també el mes.'
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return 'El mes ha de ser un número entre 1 i 12.'

  if (dia !== null) {
    if (!Number.isInteger(dia) || dia < 1) return 'El dia no és vàlid.'
    const diesDelMes = new Date(Date.UTC(any, mes, 0)).getUTCDate()
    if (dia > diesDelMes) return 'Aquest dia no existeix en aquest mes.'
  }
  return null
}

// El dia d'avui a la zona horària que va més avançada del món (UTC+14), com a data local. El servidor el fa
// servir per dir si una data és futura: així el dia d'avui sempre és vàlid, sigui quina sigui l'hora de qui
// l'envia (el servidor compta en UTC, i a les 00:30 d'aquí, en UTC encara és el dia d'abans).
export function avuiArreu(ara: Date = new Date()): Date {
  const mesAvancat = new Date(ara.getTime() + 14 * 60 * 60 * 1000)
  return new Date(mesAvancat.getUTCFullYear(), mesAvancat.getUTCMonth(), mesAvancat.getUTCDate())
}

// Només l'any és obligatori. El dia exigeix el mes. No pot ser una data futura (avui sí que val).
export function errorDataCreacio(
  any: number | null,
  mes: number | null,
  dia: number | null,
  avui: Date = new Date()
): string | null {
  const anyActual = avui.getFullYear()
  const error = errorDataParcial(any, mes, dia, anyActual, 'de creació')
  if (error || any === null || mes === null) return error

  const mesActual = avui.getMonth() + 1
  if (any === anyActual && mes > mesActual) return 'La data no pot ser futura.'
  if (any === anyActual && mes === mesActual && dia !== null && dia > avui.getDate()) {
    return 'La data no pot ser futura.'
  }
  return null
}

// La data d'estrena d'un espectacle: com la de creació (només l'any és obligatori),
// però pot ser futura, perquè hi ha espectacles que encara no s'han estrenat.
export const errorDataEstrena = (any: number | null, mes: number | null, dia: number | null) =>
  errorDataParcial(any, mes, dia, 9999, "d'estrena")

// L'edat és obligatòria i ha de ser un enter dins dels límits
export function errorEdat(edat: number | null): string | null {
  if (edat === null || !Number.isInteger(edat)) {
    return "L'edat és obligatòria i ha de ser un número enter."
  }
  if (edat < EDAT_MIN || edat > EDAT_MAX) {
    return `L'edat ha d'estar entre ${EDAT_MIN} i ${EDAT_MAX}.`
  }
  return null
}

// El gènere ha de ser un dels de GENERES
export function errorGenere(genere: string): string | null {
  return GENERES.some((g) => g.valor === genere) ? null : 'Cal triar un gènere.'
}

// Els valors dels atributs addicionals són opcionals.
export function errorValor(nomAtribut: string, tipus: TipusAtribut, valor: string): string | null {
  const v = valor.trim()
  if (v === '') return null
  if (longitud(v) > VALOR_MAX) {
    return `El valor de «${nomAtribut}» no pot tenir més de ${VALOR_MAX} caràcters.`
  }
  if (tipus === 'integer' && !/^-?\d{1,9}$/.test(v)) {
    return `«${nomAtribut}» ha de ser un número enter.`
  }
  return null
}

// Comprova els atributs de la plantilla: que no n'hi hagi massa, que els noms i els tipus
// siguin vàlids i que no se'n repeteixi cap (ni amb els bàsics, sense mirar majúscules ni accents)
export function errorAtributs(atributs: { nom: string; tipus: string }[]): string | null {
  if (atributs.length > ATRIBUTS_MAX) {
    return `No pots tenir més de ${ATRIBUTS_MAX} atributs addicionals.`
  }
  return errorLlistaAtributs(atributs, ['string', 'integer'], ATRIBUTS_BASICS, 'ja existeix o és un atribut bàsic')
}

// La part comuna de comprovar atributs: noms vàlids, tipus dels permesos i cap nom repetit
// (ni amb els reservats, sense mirar majúscules ni accents)
function errorLlistaAtributs(
  atributs: { nom: string; tipus: string }[],
  tipusValids: readonly string[],
  reservats: readonly string[],
  textRepetit: string
): string | null {
  const vistos = new Set<string>(reservats.map(clau))
  for (const a of atributs) {
    const err = errorNomAtribut(a.nom)
    if (err) return err
    if (!tipusValids.includes(a.tipus)) return `Cal triar el tipus de l'atribut «${a.nom}».`
    const k = clau(a.nom)
    if (vistos.has(k)) return `L'atribut «${a.nom}» ${textRepetit}.`
    vistos.add(k)
  }
  return null
}

// Diu si dos noms són el mateix sense mirar majúscules, accents ni espais dels costats
export const mateixNom = (a: string, b: string) => clau(a) === clau(b)

// Comprova el perfil i que els seus valors encaixin amb els atributs de la plantilla
export function errorPerfil(p: PerfilNouDto, atributs: AtributNouDto[]): string | null {
  const err = errorNomPerfil(p.nom) ?? errorEdat(p.edat) ?? errorGenere(p.genere)
  if (err) return err

  const vistos = new Set<string>()
  for (const v of p.valors) {
    const def = atributs.find((a) => a.nom === v.atribut)
    if (!def) return `L'atribut «${v.atribut}» no existeix.`
    if (vistos.has(v.atribut)) return `El valor de «${v.atribut}» està repetit.`
    vistos.add(v.atribut)
    const e = errorValor(def.nom, def.tipus, v.valor)
    if (e) return e
  }
  return null
}

// ---------- Validació completa del cos d'una petició (l'API no es fia del navegador) ----------
type Resultat<T> = { ok: true; dades: T } | { ok: false; error: string }

// Petites ajudes per validar el cos
const invalid = (error: string): { ok: false; error: string } => ({ ok: false, error })

const esObjecte = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

// Retorna null si no hi és, el número si és un enter, o undefined si no és vàlid
function enterOpcional(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null
  return typeof v === 'number' && Number.isInteger(v) ? v : undefined
}

// Comprova el nom, la descripció i la data de creació de l'entitat.
// És el cos d'un PATCH /entitats/:id, i també la primera part del POST /entitats.
export function validaEntitatEditada(
  cos: unknown,
  avui: Date = new Date()
): Resultat<EntitatEditadaDto> {
  if (!esObjecte(cos)) return invalid('Dades no vàlides.')

  const nom = cos.nom
  const descripcio = cos.descripcio === undefined || cos.descripcio === null ? '' : cos.descripcio
  const anyCreacio = cos.anyCreacio
  const mes = enterOpcional(cos.mesCreacio)
  const dia = enterOpcional(cos.diaCreacio)

  if (typeof nom !== 'string') return invalid("Falta el nom de l'entitat.")
  if (typeof descripcio !== 'string') return invalid('La descripció no és vàlida.')
  if (typeof anyCreacio !== 'number') return invalid("Falta l'any de creació.")
  if (mes === undefined || dia === undefined) return invalid('La data de creació no és vàlida.')

  const error =
    errorNomEntitat(nom) ??
    errorDescripcio(descripcio) ??
    errorDataCreacio(anyCreacio, mes, dia, avui)
  if (error) return invalid(error)

  return {
    ok: true,
    dades: { nom, descripcio: descripcio.trim(), anyCreacio, mesCreacio: mes, diaCreacio: dia },
  }
}

// Comprova tot el cos d'un POST /entitats. Retorna les dades netes, o el primer error que troba.
export function validaEntitatNova(cos: unknown, avui: Date = new Date()): Resultat<EntitatNovaDto> {
  const entitat = validaEntitatEditada(cos, avui)
  if (!entitat.ok) return entitat
  const c = cos as Record<string, unknown> // ja sabem que és un objecte

  if (!Array.isArray(c.atributs)) return invalid('Els atributs no són vàlids.')
  const atributs: AtributNouDto[] = []
  for (const a of c.atributs) {
    if (!esObjecte(a)) return invalid('Algun atribut no és vàlid.')
    const nomAtribut = a.nom
    const tipus = a.tipus
    if (typeof nomAtribut !== 'string' || (tipus !== 'string' && tipus !== 'integer')) {
      return invalid('Algun atribut no és vàlid.')
    }
    atributs.push({ nom: nomAtribut, tipus })
  }

  const p = c.perfil
  if (!esObjecte(p)) return invalid('Falta el perfil.')
  const nomPerfil = p.nom
  const edat = p.edat
  const genere = p.genere
  const esInterpret = p.esInterpret
  if (
    typeof nomPerfil !== 'string' ||
    typeof edat !== 'number' ||
    typeof genere !== 'string' ||
    typeof esInterpret !== 'boolean' ||
    !Array.isArray(p.valors)
  ) {
    return invalid('El perfil no és vàlid.')
  }

  const valors: PerfilNouDto['valors'] = []
  for (const v of p.valors) {
    if (!esObjecte(v) || typeof v.atribut !== 'string' || typeof v.valor !== 'string') {
      return invalid('Algun valor no és vàlid.')
    }
    const valor = v.valor.trim()
    if (valor !== '') valors.push({ atribut: v.atribut, valor })
  }

  const perfil: PerfilNouDto = {
    nom: nomPerfil,
    edat,
    genere: genere as PerfilNouDto['genere'],
    esInterpret,
    valors,
  }

  const error = errorAtributs(atributs) ?? errorPerfil(perfil, atributs)
  if (error) return invalid(error)

  return { ok: true, dades: { ...entitat.dades, atributs, perfil } }
}

// ---------- Plantilla de perfil ----------
// Comprova el cos d'un PUT /entitats/:id/plantilla.
// Els atributs amb id han de ser dels que ja existeixen, i no poden canviar de tipus.
export function validaPlantilla(
  cos: unknown,
  existents: AtributDto[]
): Resultat<AtributPlantillaDto[]> {
  if (!esObjecte(cos) || !Array.isArray(cos.atributs)) return invalid('Els atributs no són vàlids.')

  const atributs: AtributPlantillaDto[] = []
  const idsVistos = new Set<number>()
  for (const a of cos.atributs) {
    if (!esObjecte(a)) return invalid('Algun atribut no és vàlid.')
    const { id, nom, tipus } = a
    if (typeof nom !== 'string' || (tipus !== 'string' && tipus !== 'integer')) {
      return invalid('Algun atribut no és vàlid.')
    }
    if (id === null || id === undefined) {
      atributs.push({ id: null, nom, tipus })
      continue
    }

    const vell = typeof id === 'number' ? existents.find((e) => e.id === id) : undefined
    if (!vell || idsVistos.has(vell.id)) return invalid('Algun atribut no és vàlid.')
    if (vell.tipus !== tipus) return invalid(`No es pot canviar el tipus de l'atribut «${vell.nom}».`)
    idsVistos.add(vell.id)
    atributs.push({ id: vell.id, nom, tipus })
  }

  const error = errorAtributs(atributs)
  if (error) return invalid(error)
  return { ok: true, dades: atributs }
}

// ---------- Perfils ----------
// Un perfil ha de ser intèrpret, administrador o les dues coses
export function errorPermisos(esAdministrador: boolean, esInterpret: boolean): string | null {
  return esAdministrador || esInterpret ? null : 'Cal triar almenys un tipus de permís.'
}

// Comprova el cos d'un POST o PUT d'un perfil, amb els atributs de la plantilla de l'entitat.
// Els valors buits no es guarden.
export function validaPerfil(cos: unknown, atributs: AtributDto[]): Resultat<PerfilDadesDto> {
  if (!esObjecte(cos)) return invalid('Dades no vàlides.')
  const { nom, edat, genere, esAdministrador, esInterpret } = cos
  if (
    typeof nom !== 'string' ||
    typeof edat !== 'number' ||
    typeof genere !== 'string' ||
    typeof esAdministrador !== 'boolean' ||
    typeof esInterpret !== 'boolean' ||
    !Array.isArray(cos.valors)
  ) {
    return invalid('El perfil no és vàlid.')
  }

  const err =
    errorNomPerfil(nom) ??
    errorEdat(edat) ??
    errorGenere(genere) ??
    errorPermisos(esAdministrador, esInterpret)
  if (err) return invalid(err)

  const valors: ValorPerfilDto[] = []
  const vistos = new Set<number>()
  for (const v of cos.valors) {
    if (!esObjecte(v) || typeof v.atributId !== 'number' || typeof v.valor !== 'string') {
      return invalid('Algun valor no és vàlid.')
    }
    const def = atributs.find((a) => a.id === v.atributId)
    if (!def) return invalid('Algun atribut ja no existeix. Torna a carregar la pàgina.')
    if (vistos.has(def.id)) return invalid(`El valor de «${def.nom}» està repetit.`)
    vistos.add(def.id)

    const e = errorValor(def.nom, def.tipus, v.valor)
    if (e) return invalid(e)
    const valor = v.valor.trim()
    if (valor !== '') valors.push({ atributId: def.id, valor })
  }

  return {
    ok: true,
    dades: { nom, edat, genere: genere as PerfilDadesDto['genere'], esAdministrador, esInterpret, valors },
  }
}

// ---------- Vestuari ----------
export const TIPUS_PECA_NOM_MAX = 40

export const errorNomTipusPeca = (nom: string) =>
  errorNomText(nom, 'El nom del tipus de peça és obligatori.', 'El nom del tipus de peça', TIPUS_PECA_NOM_MAX)

// Comprova el nom i els atributs d'un tipus de peça (sense els ids: això ho mira validaTipusPeca)
export function errorTipusPeca(nom: string, atributs: { nom: string; tipus: string }[]): string | null {
  const err = errorNomTipusPeca(nom)
  if (err) return err
  if (atributs.length > ATRIBUTS_MAX) return `Un tipus de peça no pot tenir més de ${ATRIBUTS_MAX} atributs.`
  return errorLlistaAtributs(
    atributs,
    TIPUS_ATRIBUT_PECA.map((t) => t.valor),
    [],
    'està repetit'
  )
}

// Comprova el cos d'un POST o PUT d'un tipus de peça. existents són els atributs que ja té
// (cap, si és nou): els atributs amb id han de ser d'aquests, i no poden canviar de tipus.
export function validaTipusPeca(
  cos: unknown,
  existents: AtributPecaDto[]
): Resultat<TipusPecaDadesDto> {
  if (!esObjecte(cos) || typeof cos.nom !== 'string' || !Array.isArray(cos.atributs)) {
    return invalid('Dades no vàlides.')
  }

  const tipusValids: readonly unknown[] = TIPUS_ATRIBUT_PECA.map((t) => t.valor)
  const atributs: TipusPecaDadesDto['atributs'] = []
  const idsVistos = new Set<number>()
  for (const a of cos.atributs) {
    if (!esObjecte(a)) return invalid('Algun atribut no és vàlid.')
    const { id, nom, tipus } = a
    if (typeof nom !== 'string' || !tipusValids.includes(tipus)) {
      return invalid('Algun atribut no és vàlid.')
    }
    const t = tipus as AtributPecaDto['tipus']
    if (id === null || id === undefined) {
      atributs.push({ id: null, nom, tipus: t })
      continue
    }

    const vell = typeof id === 'number' ? existents.find((e) => e.id === id) : undefined
    if (!vell || idsVistos.has(vell.id)) return invalid('Algun atribut no és vàlid.')
    if (vell.tipus !== t) return invalid(`No es pot canviar el tipus de l'atribut «${vell.nom}».`)
    idsVistos.add(vell.id)
    atributs.push({ id: vell.id, nom, tipus: t })
  }

  const error = errorTipusPeca(cos.nom, atributs)
  if (error) return invalid(error)
  return { ok: true, dades: { nom: cos.nom, atributs } }
}

// ---------- Peces de roba ----------
export const PECA_NOM_MAX = 60

// Codi d'una peça: #TTPPP, l'id del tipus de peça (2 xifres com a mínim) i el de la peça (3 com a mínim).
// Si els ids són més grans, el codi s'allarga: mai es talla res. Com que el tipus d'una peça no canvia,
// el codi tampoc.
export function codiPeca(tipusId: number, pecaId: number): string {
  return `#${String(tipusId).padStart(2, '0')}${String(pecaId).padStart(3, '0')}`
}

export const errorNomPeca = (nom: string) =>
  errorNomText(nom, 'El nom de la peça és obligatori.', 'El nom de la peça', PECA_NOM_MAX)

// El valor d'un atribut d'una peça. És opcional, però si hi és ha d'encaixar amb el tipus de l'atribut:
// els números han de ser enters, i els colors, l'id d'un color de la paleta de l'entitat.
export function errorValorPeca(
  atribut: { nom: string; tipus: AtributPecaDto['tipus'] },
  valor: string,
  colors: ColorDto[]
): string | null {
  if (atribut.tipus !== 'color') return errorValor(atribut.nom, atribut.tipus, valor)
  const v = valor.trim()
  if (v === '' || colors.some((c) => String(c.id) === v)) return null
  return `El color de «${atribut.nom}» ja no existeix. Torna'l a triar.`
}

// Comprova el nom, la descripció i els valors d'una peça amb els atributs del seu tipus
export function errorPeca(
  p: { nom: string; descripcio: string; valors: ValorPecaDto[] },
  atributs: AtributPecaDto[],
  colors: ColorDto[]
): string | null {
  const err = errorNomPeca(p.nom) ?? errorDescripcio(p.descripcio)
  if (err) return err

  const vistos = new Set<number>()
  for (const v of p.valors) {
    const def = atributs.find((a) => a.id === v.atributId)
    if (!def) return 'Algun atribut ja no existeix. Torna a carregar la pàgina.'
    if (vistos.has(def.id)) return `El valor de «${def.nom}» està repetit.`
    vistos.add(def.id)
    const e = errorValorPeca(def, v.valor, colors)
    if (e) return e
  }
  return null
}

// Comprova el cos d'un POST o PUT d'una peça, amb els atributs del seu tipus i la paleta de l'entitat.
// Qui la crida ja ha comprovat que el tipus (tipusId) existeix. Els valors buits no es guarden.
export function validaPeca(
  cos: unknown,
  atributs: AtributPecaDto[],
  colors: ColorDto[]
): Resultat<PecaDadesDto> {
  if (!esObjecte(cos)) return invalid('Dades no vàlides.')
  const { nom, tipusId } = cos
  const descripcio = cos.descripcio === undefined || cos.descripcio === null ? '' : cos.descripcio
  if (
    typeof nom !== 'string' ||
    typeof descripcio !== 'string' ||
    typeof tipusId !== 'number' ||
    !Array.isArray(cos.valors)
  ) {
    return invalid('La peça no és vàlida.')
  }

  const valors: ValorPecaDto[] = []
  for (const v of cos.valors) {
    if (!esObjecte(v) || typeof v.atributId !== 'number' || typeof v.valor !== 'string') {
      return invalid('Algun valor no és vàlid.')
    }
    valors.push({ atributId: v.atributId, valor: v.valor })
  }

  const error = errorPeca({ nom, descripcio, valors }, atributs, colors)
  if (error) return invalid(error)

  return {
    ok: true,
    dades: {
      nom,
      descripcio: descripcio.trim(),
      tipusId,
      valors: valors.filter((v) => v.valor.trim() !== '').map((v) => ({ ...v, valor: v.valor.trim() })),
    },
  }
}

// ---------- Colors del vestuari ----------
export const COLOR_NOM_MAX = 30
export const COLORS_MAX = 60

export const errorNomColor = (nom: string) =>
  errorNomText(nom, 'El nom del color és obligatori.', 'El nom del color', COLOR_NOM_MAX)

// Un color ha de ser #RRGGBB
export const esHex = (hex: string) => /^#[0-9a-fA-F]{6}$/.test(hex)

// Comprova la paleta: que no hi hagi massa colors, que els noms i els codis siguin vàlids i que no
// se'n repeteixi cap nom (sense mirar majúscules ni accents)
export function errorColors(colors: { nom: string; hex: string }[]): string | null {
  if (colors.length > COLORS_MAX) return `No pots tenir més de ${COLORS_MAX} colors.`
  const vistos = new Set<string>()
  for (const c of colors) {
    const err = errorNomColor(c.nom)
    if (err) return err
    if (!esHex(c.hex)) return `El codi del color «${c.nom}» no és vàlid.`
    const k = clau(c.nom)
    if (vistos.has(k)) return `El color «${c.nom}» està repetit.`
    vistos.add(k)
  }
  return null
}

// Comprova el cos d'un PUT de la paleta. Els colors amb id han de ser dels que ja existeixen.
// Els codis es guarden en majúscules.
export function validaColors(cos: unknown, existents: ColorDto[]): Resultat<ColorDadesDto[]> {
  if (!esObjecte(cos) || !Array.isArray(cos.colors)) return invalid('Els colors no són vàlids.')

  const colors: ColorDadesDto[] = []
  const idsVistos = new Set<number>()
  for (const c of cos.colors) {
    if (!esObjecte(c) || typeof c.nom !== 'string' || typeof c.hex !== 'string') {
      return invalid('Algun color no és vàlid.')
    }
    let id: number | null = null
    if (c.id !== null && c.id !== undefined) {
      const vell = typeof c.id === 'number' ? existents.find((e) => e.id === c.id) : undefined
      if (!vell || idsVistos.has(vell.id)) return invalid('Algun color no és vàlid.')
      idsVistos.add(vell.id)
      id = vell.id
    }
    colors.push({ id, nom: c.nom, hex: c.hex.toUpperCase() })
  }

  const error = errorColors(colors)
  if (error) return invalid(error)
  return { ok: true, dades: colors }
}

// Comprova un sol color que s'afegeix a la paleta: el nom, el codi, que no n'hi hagi cap amb el mateix
// nom (sense mirar majúscules ni accents) i que no se superi el màxim de colors
export function errorColorNou(nou: { nom: string; hex: string }, existents: ColorDto[]): string | null {
  if (existents.length >= COLORS_MAX) return `No pots tenir més de ${COLORS_MAX} colors.`
  const err = errorNomColor(nou.nom)
  if (err) return err
  if (!esHex(nou.hex)) return 'El codi del color no és vàlid.'
  if (existents.some((c) => clau(c.nom) === clau(nou.nom))) return `Ja hi ha un color que es diu «${nou.nom}».`
  return null
}

// Comprova el cos d'un POST d'un color nou. El codi es guarda en majúscules.
export function validaColorNou(cos: unknown, existents: ColorDto[]): Resultat<{ nom: string; hex: string }> {
  if (!esObjecte(cos) || typeof cos.nom !== 'string' || typeof cos.hex !== 'string') {
    return invalid('El color no és vàlid.')
  }
  const nou = { nom: cos.nom, hex: cos.hex.toUpperCase() }
  const error = errorColorNou(nou, existents)
  if (error) return invalid(error)
  return { ok: true, dades: nou }
}

// ---------- Correu ----------
export const CORREU_MAX = 254

// Mira que el correu tingui una forma vàlida (alguna cosa @ alguna cosa . alguna cosa)
export function errorCorreu(correu: string): string | null {
  const c = correu.trim()
  if (c === '') return 'Cal escriure un correu.'
  if (c.length > CORREU_MAX || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return 'El correu no és vàlid.'
  return null
}

// ---------- Imatges ----------
// Mira el format i la mida d'una imatge. El frontend la fa servir amb la foto original
// (IMATGE_ORIGINAL_MAX), i l'API amb la ja comprimida (el midaMax de IMATGE_PERFILS).
// L'API, a més, mira els primers bytes del fitxer, perquè el tipus el diu el navegador i es pot falsejar.
export function errorImatge(tipus: string, mida: number, midaMax: number): string | null {
  if (!(IMATGE_TIPUS as readonly string[]).includes(tipus)) {
    return 'La imatge ha de ser JPG, PNG o WEBP.'
  }
  if (mida > midaMax) {
    const text = midaMax >= 1024 * 1024 ? `${midaMax / (1024 * 1024)} MB` : `${midaMax / 1024} KB`
    return `La imatge no pot ocupar més de ${text}.`
  }
  if (mida === 0) return 'La imatge està buida.'
  return null
}

// ---------- Espectacles ----------
export const ESPECTACLE_NOM_MAX = 80
export const ESCENA_NOM_MAX = 60
export const ESCENES_MAX = 100

export const errorNomEspectacle = (nom: string) =>
  errorNomText(nom, "El nom de l'espectacle és obligatori.", "El nom de l'espectacle", ESPECTACLE_NOM_MAX)

export const errorNomEscena = (nom: string) =>
  errorNomText(nom, "El nom de l'escena és obligatori.", "El nom de l'escena", ESCENA_NOM_MAX)

// Comprova les escenes d'un espectacle: que no n'hi hagi massa, que tinguin nom i que no se'n repeteixi cap
// (sense mirar majúscules ni accents)
export function errorEscenes(escenes: { nom: string }[]): string | null {
  if (escenes.length > ESCENES_MAX) return `Un espectacle no pot tenir més de ${ESCENES_MAX} escenes.`
  for (let i = 0; i < escenes.length; i++) {
    const err = errorNomEscena(escenes[i].nom)
    if (err) return err
    if (escenes.slice(0, i).some((e) => mateixNom(e.nom, escenes[i].nom))) {
      return `Hi ha dues escenes que es diuen «${escenes[i].nom}».`
    }
  }
  return null
}

// Comprova el cos d'un POST o PUT d'un espectacle. Les escenes amb id han de ser de les que ja té
// l'espectacle (existents), i l'ordre és el de la llista.
export function validaEspectacle(cos: unknown, existents: EscenaDto[]): Resultat<EspectacleDadesDto> {
  if (!esObjecte(cos) || !Array.isArray(cos.escenes)) return invalid('Dades no vàlides.')

  const nom = cos.nom
  const descripcio = cos.descripcio === undefined || cos.descripcio === null ? '' : cos.descripcio
  const anyEstrena = cos.anyEstrena
  const mes = enterOpcional(cos.mesEstrena)
  const dia = enterOpcional(cos.diaEstrena)
  if (typeof nom !== 'string') return invalid("Falta el nom de l'espectacle.")
  if (typeof descripcio !== 'string') return invalid('La descripció no és vàlida.')
  if (typeof anyEstrena !== 'number') return invalid("Falta l'any d'estrena.")
  if (mes === undefined || dia === undefined) return invalid("La data d'estrena no és vàlida.")

  const escenes: EspectacleDadesDto['escenes'] = []
  const idsVistos = new Set<number>()
  for (const e of cos.escenes) {
    if (!esObjecte(e) || typeof e.nom !== 'string') return invalid('Alguna escena no és vàlida.')
    if (e.id === null || e.id === undefined) {
      escenes.push({ id: null, nom: e.nom })
      continue
    }
    const vella = typeof e.id === 'number' ? existents.find((x) => x.id === e.id) : undefined
    if (!vella || idsVistos.has(vella.id)) return invalid('Alguna escena no és vàlida.')
    idsVistos.add(vella.id)
    escenes.push({ id: vella.id, nom: e.nom })
  }

  const error =
    errorNomEspectacle(nom) ??
    errorDataEstrena(anyEstrena, mes, dia) ??
    errorDescripcio(descripcio) ??
    errorEscenes(escenes)
  if (error) return invalid(error)

  return {
    ok: true,
    dades: { nom, descripcio: descripcio.trim(), anyEstrena, mesEstrena: mes, diaEstrena: dia, escenes },
  }
}

// ---------- Actuacions ----------
export const ACTUACIO_NOM_MAX = 80

export const errorNomActuacio = (nom: string) =>
  errorNomText(nom, "El nom de l'actuació és obligatori.", "El nom de l'actuació", ACTUACIO_NOM_MAX)

// Passa dia, mes i any a una data AAAA-MM-DD. Retorna null si no és una data que existeixi.
export function dataAAAAMMDD(dia: number | null, mes: number | null, any: number | null): string | null {
  if (dia === null || mes === null || any === null) return null
  if (![dia, mes, any].every(Number.isInteger) || any < ANY_MIN || any > 9999 || mes < 1 || mes > 12) return null
  if (dia < 1 || dia > new Date(Date.UTC(any, mes, 0)).getUTCDate()) return null
  return `${any}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

// El primer dia que pot ser l'estrena d'un espectacle (si no se'n sap el dia o el mes, el primer possible)
export function primerDiaEstrena(any: number, mes: number | null, dia: number | null): string {
  return `${any}-${String(mes ?? 1).padStart(2, '0')}-${String(dia ?? 1).padStart(2, '0')}`
}

// La data d'una actuació és obligatòria i sencera, i no pot ser abans de l'estrena de l'espectacle.
// desDe és el primer dia de l'estrena (AAAA-MM-DD).
export function errorDataActuacio(dia: number | null, mes: number | null, any: number | null, desDe: string): string | null {
  if (dia === null || mes === null || any === null) return 'És obligatori tenir una data.'
  const data = dataAAAAMMDD(dia, mes, any)
  if (data === null) return 'Aquesta data no és vàlida.'
  if (data < desDe) return "No es pot fer una actuació abans de l'estrena."
  return null
}

// Comprova el cos d'un POST o PUT d'una actuació. Les escenes han de ser de l'espectacle (escenes), i les
// persones, intèrprets de l'entitat (interprets). desDe és el primer dia de l'estrena de l'espectacle.
// A l'escenari de cada escena només hi poden sortir les persones de l'actuació, amb les regles de l'escenari,
// i cadascuna hi porta peces del vestuari de l'entitat (peces), amb les regles dels figurins.
export function validaActuacio(
  cos: unknown,
  escenes: { id: number; nom: string }[],
  interprets: { id: number; nom: string }[],
  desDe: string,
  peces: { id: number; nom: string }[] = []
): Resultat<ActuacioDadesDto> {
  if (!esObjecte(cos) || !Array.isArray(cos.escenes) || !Array.isArray(cos.persones)) {
    return invalid('Dades no vàlides.')
  }
  const { nom, data } = cos
  const copiaDe = enterOpcional(cos.copiaDe)
  if (typeof nom !== 'string') return invalid("Falta el nom de l'actuació.")
  if (copiaDe === undefined) return invalid('Dades no vàlides.')

  // La data arriba com a AAAA-MM-DD
  const parts = typeof data === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(data) : null
  const [dia, mes, any] = parts ? [Number(parts[3]), Number(parts[2]), Number(parts[1])] : [null, null, null]

  // Cada escena porta l'id i les posicions: cadascuna amb el perfil i les coordenades (enters), i el figurí
  // (els ids de les peces i la descripció)
  const esPosicio = (p: unknown) =>
    esObjecte(p) &&
    Number.isInteger(p.perfilId) &&
    Number.isInteger(p.x) &&
    Number.isInteger(p.y) &&
    Array.isArray(p.peces) &&
    p.peces.every(Number.isInteger) &&
    typeof p.descripcio === 'string'
  const benFormades = cos.escenes.every(
    (e) => esObjecte(e) && typeof e.escenaId === 'number' && Array.isArray(e.posicions) && e.posicions.every(esPosicio)
  )
  if (!benFormades) return invalid('Dades no vàlides.')
  const escenesCos = (cos.escenes as ActuacioDadesDto['escenes']).map((e) => ({
    escenaId: e.escenaId,
    posicions: e.posicions.map(({ perfilId, x, y, peces, descripcio }) => ({
      perfilId,
      x,
      y,
      peces,
      descripcio: descripcio.trim(),
    })),
  }))

  const ids = (llista: unknown[], valids: number[]) =>
    llista.every((x) => typeof x === 'number' && valids.includes(x)) && new Set(llista).size === llista.length
  if (!ids(escenesCos.map((e) => e.escenaId), escenes.map((e) => e.id))) {
    return invalid("Alguna escena no és d'aquest espectacle.")
  }
  if (!ids(cos.persones, interprets.map((p) => p.id))) return invalid("Alguna persona no és un intèrpret de l'entitat.")
  const persones = cos.persones as number[]

  const error = errorNomActuacio(nom) ?? errorDataActuacio(dia, mes, any, desDe)
  if (error) return invalid(error)

  const noms = new Map(interprets.map((p) => [p.id, p.nom]))
  const nomsPeces = new Map(peces.map((p) => [p.id, p.nom]))
  for (const e of escenesCos) {
    if (e.posicions.some((p) => !persones.includes(p.perfilId))) {
      return invalid("A l'escenari hi ha alguna persona que no actua en aquesta actuació.")
    }
    if (e.posicions.some((p) => p.peces.some((id) => !nomsPeces.has(id)))) {
      return invalid("Alguna peça no és del vestuari de l'entitat.")
    }
    const err = errorPosicions(e.posicions, noms) ?? errorFigurins(e.posicions, noms, nomsPeces)
    // El missatge acaba amb punt: s'hi afegeix de quina escena és
    if (err) return invalid(`${err.slice(0, -1)} a l'escena «${escenes.find((x) => x.id === e.escenaId)!.nom}».`)
  }

  return {
    ok: true,
    dades: { nom, data: dataAAAAMMDD(dia, mes, any) as string, escenes: escenesCos, persones, copiaDe },
  }
}

// ---------- Escenari ----------
// Les coordenades van de 0 a ESCENARI_MIDA sobre l'amplada i l'alçada de l'escenari (que fa el doble
// d'ample que d'alt). Cada persona ocupa un requadre de FITXA_AMPLE x FITXA_ALT, centrat a la seva posició,
// que a la pantalla queda quadrat.
export const ESCENARI_MIDA = 1000
export const FITXA_AMPLE = 100
export const FITXA_ALT = 200

// El requadre de la persona ha de quedar sencer dins de l'escenari
export const X_MIN = FITXA_AMPLE / 2
export const X_MAX = ESCENARI_MIDA - FITXA_AMPLE / 2
export const Y_MIN = FITXA_ALT / 2
export const Y_MAX = ESCENARI_MIDA - FITXA_ALT / 2

// Diu si una posició deixa la persona sencera dins de l'escenari
export const dinsEscenari = (p: { x: number; y: number }) =>
  p.x >= X_MIN && p.x <= X_MAX && p.y >= Y_MIN && p.y <= Y_MAX

// Diu si dues persones se solapen a l'escenari (si només es toquen pels costats, no)
export const esSolapen = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) < FITXA_AMPLE && Math.abs(a.y - b.y) < FITXA_ALT

// Comprova unes posicions ja ben formades: tothom dins de l'escenari, ningú repetit i ningú solapat.
// noms serveix per dir qui falla (si no hi és, es diu "Una persona").
export function errorPosicions(
  posicions: Pick<PosicioEscenariDto, 'perfilId' | 'x' | 'y'>[],
  noms: Map<number, string> = new Map()
): string | null {
  const nom = (id: number) => noms.get(id) ?? 'Una persona'
  const vistos = new Set<number>()
  for (const [i, p] of posicions.entries()) {
    if (vistos.has(p.perfilId)) return `${nom(p.perfilId)} surt dos cops a l'escenari.`
    vistos.add(p.perfilId)
    if (!dinsEscenari(p)) return `${nom(p.perfilId)} queda fora de l'escenari.`
    const solapada = posicions.slice(0, i).find((q) => esSolapen(p, q))
    if (solapada) return `${nom(solapada.perfilId)} i ${nom(p.perfilId)} estan una sobre l'altra.`
  }
  return null
}

// ---------- Figurins ----------
// Comprova els figurins d'una escena: cap peça repetida (ni a la mateixa persona ni entre persones, perquè una
// peça no es pot compartir dins d'una escena) i la descripció no massa llarga. persones i peces donen els noms.
export function errorFigurins(
  posicions: Pick<PosicioEscenariDto, 'perfilId' | 'peces' | 'descripcio'>[],
  persones: Map<number, string> = new Map(),
  peces: Map<number, string> = new Map()
): string | null {
  const persona = (id: number) => persones.get(id) ?? 'Una persona'
  const peca = (id: number) => peces.get(id) ?? 'una peça'
  const qui = new Map<number, number>()
  for (const p of posicions) {
    for (const pecaId of p.peces) {
      const altre = qui.get(pecaId)
      if (altre === p.perfilId) return `${persona(p.perfilId)} porta dos cops «${peca(pecaId)}».`
      if (altre !== undefined) return `«${peca(pecaId)}» la porten ${persona(altre)} i ${persona(p.perfilId)}.`
      qui.set(pecaId, p.perfilId)
    }
    if (longitud(p.descripcio) > DESCRIPCIO_MAX) {
      return `${persona(p.perfilId)}: la descripció del figurí no pot tenir més de ${DESCRIPCIO_MAX} caràcters.`
    }
  }
  return null
}

// ---------- Comentaris dels figurins ----------
// El text d'un comentari: no pot estar buit i té un màxim
export function errorComentari(cos: string): string | null {
  if (cos.trim() === '') return 'El comentari no pot estar buit.'
  return longitud(cos.trim()) > COMENTARI_MAX ? `El comentari no pot tenir més de ${COMENTARI_MAX} caràcters.` : null
}

// Valida el cos d'un comentari nou: el text (net d'espais) i, si és una resposta, l'id del comentari que respon
export function validaComentari(cos: unknown): Resultat<ComentariNouDto> {
  if (!esObjecte(cos) || typeof cos.cos !== 'string') return invalid('Dades no vàlides.')
  const respostaA = cos.respostaA ?? null
  if (respostaA !== null && !(Number.isInteger(respostaA) && (respostaA as number) > 0)) return invalid('Dades no vàlides.')
  const error = errorComentari(cos.cos)
  if (error) return invalid(error)
  return { ok: true, dades: { cos: cos.cos.trim(), respostaA: respostaA as number | null } }
}
