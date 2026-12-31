// Tests del PDF d'una actuació sencera (apps/web/src/lib/fitxaActuacio.ts).
// jsPDF és un document fals que apunta què s'hi escriu (i a quina pàgina), i l'API és simulada.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ActuacioDetallDto } from '@tfg-vestulari/shared'
import type { jsPDF } from 'jspdf'
import { ajustaNom, descarregaActuacio, nomFitxerActuacio } from '@web/lib/fitxaActuacio'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { vestuariApi } from '@web/adapters/api/VestuariApi'

vi.mock('@web/adapters/api/EntitatApi', () => ({ entitatApi: { fitxerImatge: vi.fn() } }))
vi.mock('@web/adapters/api/VestuariApi', () => ({ vestuariApi: { fitxerImatgePeca: vi.fn(), peces: vi.fn() } }))

// El document fals: els textos (amb la pàgina on van), les imatges, les línies i el nom amb què es desa
type Doc = { textos: { text: string; pagina: number }[]; imatges: number; linies: number; pagines: number; desat: string | null; propietats: unknown }
let doc: Doc
let pagina = 1
vi.mock('jspdf', () => ({
  jsPDF: class {
    constructor() {
      doc = { textos: [], imatges: 0, linies: 0, pagines: 1, desat: null, propietats: null }
      pagina = 1
    }
    setProperties(p: unknown) {
      doc.propietats = p
    }
    text(t: string | string[]) {
      for (const text of Array.isArray(t) ? t : [t]) doc.textos.push({ text, pagina })
    }
    // Parteix el text en línies de 40 caràcters
    splitTextToSize(t: string) {
      return t.match(/.{1,40}/g) ?? ['']
    }
    getTextWidth(t: string) {
      return t.length
    }
    addImage() {
      doc.imatges++
    }
    line() {
      doc.linies++
    }
    addPage() {
      doc.pagines++
      pagina = doc.pagines
    }
    getNumberOfPages() {
      return doc.pagines
    }
    setPage(i: number) {
      pagina = i
    }
    save(nom: string) {
      doc.desat = nom
    }
    setFillColor() {}
    setDrawColor() {}
    setTextColor() {}
    setFont() {}
    setFontSize() {}
    rect() {}
    roundedRect() {}
    circle() {}
  },
}))

const entitat = { id: 1, nom: 'Esbart', imatgeUrl: null }
const actuacio = (a: Partial<ActuacioDetallDto> = {}): ActuacioDetallDto => ({
  id: 7,
  espectacleId: 3,
  espectacleNom: 'Rondalla',
  nom: 'Festa Major',
  data: '2024-08-05',
  escenes: [
    {
      escenaId: 1,
      nom: 'Jota',
      posicions: [
        { perfilId: 11, x: 700, y: 500, peces: [21], descripcio: '', comentaris: 0 },
        { perfilId: 10, x: 200, y: 500, peces: [20, 99], descripcio: 'Amb el mocador lligat', comentaris: 3 },
        { perfilId: 12, x: 450, y: 300, peces: [], descripcio: '', comentaris: 0 },
        // Una persona que ja no actua no hi surt
        { perfilId: 50, x: 900, y: 800, peces: [], descripcio: '', comentaris: 0 },
      ],
    },
    { escenaId: 2, nom: 'Final', posicions: [{ perfilId: 12, x: 500, y: 500, peces: [], descripcio: 'Descalça', comentaris: 0 }] },
    { escenaId: 3, nom: 'Bis', posicions: [] },
  ],
  persones: [
    { perfilId: 11, nom: 'Laia' },
    { perfilId: 10, nom: 'Lioba' },
    { perfilId: 12, nom: 'Anna' },
  ],
  ...a,
})
const inventari = [
  { id: 20, nom: 'Faldilla vermella', tipusId: 1, imatgeUrl: 'https://img/20' },
  { id: 21, nom: 'Mocador', tipusId: 2, imatgeUrl: null },
  { id: 22, nom: 'Gipó', tipusId: 2, imatgeUrl: 'https://img/22' },
]
const textos = () => doc.textos.map((t) => t.text)
const paginaDe = (text: string) => doc.textos.find((t) => t.text === text)?.pagina
// La pàgina de l'última vegada que surt un text (els noms surten a l'escenari i després a la llista)
const ultimaPaginaDe = (text: string) => doc.textos.findLast((t) => t.text === text)?.pagina
// Els textos que van després d'un altre (per exemple, la llista després del seu títol)
const despresDe = (text: string) => textos().slice(textos().indexOf(text) + 1)

beforeEach(() => {
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 800, height: 400, close: vi.fn() })))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: vi.fn(), drawImage: vi.fn() } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,xx')
  vi.mocked(vestuariApi.fitxerImatgePeca).mockResolvedValue(new Blob(['f']))
  vi.mocked(vestuariApi.peces).mockResolvedValue(inventari)
  vi.mocked(entitatApi.fitxerImatge).mockResolvedValue(new Blob(['l']))
})

describe('descarregaActuacio', () => {
  it("sense vestuari: cada escena en una pàgina, amb l'escenari i la llista de persones per ordre alfabètic", async () => {
    await descarregaActuacio({ entitat, actuacio: actuacio(), ambVestuari: false })
    expect(doc.desat).toBe('festa-major-2024-08-05.pdf')
    expect(doc.propietats).toEqual({ title: 'Rondalla - Festa Major', creator: 'Vestulari' })
    expect(textos()).toEqual(expect.arrayContaining(['Esbart', 'Actuació', 'Festa Major', 'Rondalla  ·  05/08/2024', 'PÚBLIC']))
    // No es baixa res del vestuari
    expect(vestuariApi.peces).not.toHaveBeenCalled()
    expect(doc.imatges).toBe(0)

    // La Jota, a la primera pàgina; el Final i el Bis, cadascun a la seva
    expect(doc.pagines).toBe(3)
    expect(paginaDe('Jota')).toBe(1)
    expect(paginaDe('Final')).toBe(2)
    expect(paginaDe('Bis')).toBe(3)
    expect(textos()).toContain('3 persones')
    expect(textos()).toContain('1 persona')
    expect(textos()).toContain("Encara no hi ha ningú a l'escenari.")
    // A l'escenari, el número i el nom de cadascú, per ordre alfabètic (qui ja no actua no hi és): l'Anna és l'1
    const jota = doc.textos.filter((x) => x.pagina === 1).map((x) => x.text)
    const escenari = jota.slice(jota.indexOf('3 persones') + 1, jota.indexOf('PÚBLIC'))
    expect(escenari).toEqual(['1', 'Anna', '2', 'Laia', '3', 'Lioba'])
    // A la llista, els mateixos números
    expect(despresDe("Persones a l'escena").slice(0, 6)).toEqual(['1', 'Anna', '2', 'Laia', '3', 'Lioba'])
    expect(textos().filter((t) => t === 'Persones a l\'escena')).toHaveLength(2)
    expect(textos().some((t) => t.includes('Faldilla'))).toBe(false)
    expect(textos()).toContain('3/3')
  })

  it('amb vestuari: el figurí de cadascú (peces amb foto, nom i codi, i la descripció)', async () => {
    await descarregaActuacio({ entitat: { ...entitat, imatgeUrl: 'https://img/e' }, actuacio: actuacio(), ambVestuari: true })
    expect(doc.desat).toBe('festa-major-2024-08-05-vestuari.pdf')
    expect(textos()).toContain('Actuació amb vestuari')
    expect(vestuariApi.peces).toHaveBeenCalledWith(1)
    // Només es baixen les fotos de les peces que hi surten (la 22 no hi és, i la 21 no en té)
    expect(vestuariApi.fitxerImatgePeca).toHaveBeenCalledTimes(1)
    expect(vestuariApi.fitxerImatgePeca).toHaveBeenCalledWith(1, 20)
    expect(doc.imatges).toBe(2) // el logo i la faldilla
    // El mocador no té foto: hi va el penjador
    expect(doc.linies).toBeGreaterThan(0)

    // Per ordre alfabètic: l'Anna (sense res), la Laia (el mocador) i la Lioba (la faldilla i la descripció)
    const t = textos()
    const primera = doc.textos.filter((x) => x.pagina === 1).map((x) => x.text)
    const figurins = primera.slice(primera.indexOf('PÚBLIC') + 1)
    expect(figurins.slice(0, 3)).toEqual(['1', 'Anna', 'Sense vestuari assignat'])
    expect(figurins.slice(3, 5)).toEqual(['2', 'Laia'])
    expect(figurins.indexOf('Lioba')).toBeGreaterThan(figurins.indexOf('Mocador'))
    expect(t).toContain('Sense vestuari assignat')
    expect(t).toEqual(expect.arrayContaining(['Mocador', '#02021', 'Faldilla vermella', '#01020', 'Descripció', 'Amb el mocador lligat']))
    // Una peça que ja no és a l'inventari no hi surt
    expect(t.some((x) => x.includes('99'))).toBe(false)
    // Al Final, l'Anna només té descripció
    expect(paginaDe('Descalça')).toBe(2)
    expect(t).not.toContain('Persones a l\'escena')
  })

  it('les fotos que no es poden baixar no aturen el PDF; i un figurí llarg passa de pàgina', async () => {
    vi.mocked(vestuariApi.fitxerImatgePeca).mockRejectedValue(new Error('xarxa'))
    const moltes = Array.from({ length: 20 }, (_, i) => ({ id: 100 + i, nom: `Peça ${i}`, tipusId: 1, imatgeUrl: null }))
    vi.mocked(vestuariApi.peces).mockResolvedValue([...inventari, ...moltes])
    await descarregaActuacio({
      entitat,
      actuacio: actuacio({
        escenes: [
          {
            escenaId: 1,
            nom: 'Jota',
            posicions: [{ perfilId: 10, x: 500, y: 500, peces: [20, ...moltes.map((p) => p.id)], descripcio: 'x'.repeat(40 * 30), comentaris: 0 }],
          },
        ],
      }),
      ambVestuari: true,
    })
    expect(doc.imatges).toBe(0)
    expect(doc.pagines).toBeGreaterThan(1)
    expect(paginaDe('Peça 19')).toBeGreaterThan(1)
    expect(doc.desat).not.toBeNull()
  })

  it('una actuació sense escenes, i una llista de persones que no hi cap en una pàgina', async () => {
    await descarregaActuacio({ entitat, actuacio: actuacio({ escenes: [] }), ambVestuari: false })
    expect(textos().join('')).toContain('Aquesta actuació encara no té cap escena.')
    expect(doc.pagines).toBe(1)

    const persones = Array.from({ length: 40 }, (_, i) => ({ perfilId: 200 + i, nom: `Persona ${String(i).padStart(2, '0')}` }))
    await descarregaActuacio({
      entitat,
      actuacio: actuacio({
        persones,
        escenes: [{ escenaId: 1, nom: 'Jota', posicions: persones.map((p, i) => ({ perfilId: p.perfilId, x: 50 + (i % 10) * 100, y: 100 + Math.floor(i / 10) * 200, peces: [], descripcio: '', comentaris: 0 })) }],
      }),
      ambVestuari: false,
    })
    expect(doc.pagines).toBe(2)
    expect(paginaDe('Persona 39')).toBe(1) // a l'escenari
    expect(ultimaPaginaDe('Persona 39')).toBe(2) // a la llista
    expect(textos()).toContain('40')
  })
})

describe('ajustaNom', () => {
  // Un document on cada lletra fa 0,17 mm per punt de mida (com l'Helvetica, més o menys). Parteix per paraules i,
  // com jsPDF, talla per la meitat les paraules que no caben en una línia
  const docAmb = () => {
    let mida = 0
    const ample = (t: string) => Math.round(t.length * mida * 17) / 100
    return {
      setFont: vi.fn(),
      setFontSize: (m: number) => (mida = m),
      getTextWidth: ample,
      splitTextToSize: (t: string, max: number) => {
        const linies: string[] = []
        for (let paraula of t.split(' ')) {
          const ultima = linies[linies.length - 1]
          if (ultima !== undefined && ample(`${ultima} ${paraula}`) <= max) {
            linies[linies.length - 1] = `${ultima} ${paraula}`
            continue
          }
          while (ample(paraula) > max) {
            const caben = Math.floor((max * 100) / (mida * 17))
            linies.push(paraula.slice(0, caben))
            paraula = paraula.slice(caben)
          }
          linies.push(paraula)
        }
        return linies
      },
    } as unknown as jsPDF
  }

  it('un nom curt hi cap en una línia amb la lletra més gran', () => {
    expect(ajustaNom(docAmb(), '  Anna  ', 17)).toEqual({ mida: 7, linies: ['Anna'] })
  })

  it('un nom llarg es parteix en dues línies; si una paraula no hi cap, es fa la lletra més petita', () => {
    expect(ajustaNom(docAmb(), 'Maria del Carme', 17)).toEqual({ mida: 7, linies: ['Maria del', 'Carme'] })
    // "Puigdollers-Vilanova" (20 lletres) no hi cap a 7 (14 lletres), però sí a 5 (20 lletres)
    expect(ajustaNom(docAmb(), 'Pere Puigdollers-Vilanova', 17)).toEqual({ mida: 5, linies: ['Pere', 'Puigdollers-Vilanova'] })
    // Amb la més petita encara es talla, però en dues línies hi cap
    expect(ajustaNom(docAmb(), 'Puigdollers-Vilanova-Ros', 17)).toEqual({ mida: 5, linies: ['Puigdollers-Vilanova', '-Ros'] })
  })

  it('si ni amb la lletra més petita no hi cap, la segona línia acaba amb punts suspensius', () => {
    const { mida, linies } = ajustaNom(docAmb(), 'Maria del Carme Puigdollers i Vilanova de la Riera', 17)
    expect(mida).toBe(5)
    // A la segona línia hi va tot el que hi càpiga de la resta
    expect(linies).toEqual(['Maria del Carme', 'Puigdollers i Vilan…'])
  })
})

describe('nomFitxerActuacio', () => {
  it("el nom sense accents ni espais, i la data; si el nom no té lletres, només la data", () => {
    expect(nomFitxerActuacio('Festa Major de Sant Martí!', '2024-11-11', false)).toBe('festa-major-de-sant-marti-2024-11-11.pdf')
    expect(nomFitxerActuacio('L\'Aplec: "nou"', '2025-05-01', true)).toBe('l-aplec-nou-2025-05-01-vestuari.pdf')
    expect(nomFitxerActuacio('***', '2025-05-01', false)).toBe('2025-05-01.pdf')
  })
})
