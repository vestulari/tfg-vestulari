// Tests de la fitxa tècnica en PDF (apps/web/src/lib/fitxaTecnica.ts).
// jsPDF és un document fals que apunta què s'hi escriu, i les imatges es baixen d'una API simulada.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PecaDetallDto } from '@tfg-vestulari/shared'
import { descarregaFitxa } from '@web/lib/fitxaTecnica'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { vestuariApi } from '@web/adapters/api/VestuariApi'

vi.mock('@web/adapters/api/EntitatApi', () => ({ entitatApi: { fitxerImatge: vi.fn() } }))
vi.mock('@web/adapters/api/VestuariApi', () => ({ vestuariApi: { fitxerImatgePeca: vi.fn() } }))

// El document fals: guarda els textos, les imatges i el nom amb què es desa
type Doc = { textos: string[]; imatges: number; pagines: number; desat: string | null; propietats: unknown }
let doc: Doc
vi.mock('jspdf', () => ({
  jsPDF: class {
    constructor() {
      doc = { textos: [], imatges: 0, pagines: 1, desat: null, propietats: null }
    }
    setProperties(p: unknown) {
      doc.propietats = p
    }
    text(t: string | string[]) {
      doc.textos.push(...(Array.isArray(t) ? t : [t]))
    }
    // Parteix el text en línies de 40 caràcters
    splitTextToSize(t: string) {
      return t.match(/.{1,40}/g) ?? ['']
    }
    addImage() {
      doc.imatges++
    }
    addPage() {
      doc.pagines++
    }
    getNumberOfPages() {
      return doc.pagines
    }
    save(nom: string) {
      doc.desat = nom
    }
    setFillColor() {}
    setDrawColor() {}
    setTextColor() {}
    setFont() {}
    setFontSize() {}
    setPage() {}
    rect() {}
    roundedRect() {}
    circle() {}
  },
}))

const peca: PecaDetallDto = {
  id: 7,
  nom: 'Faldilla vermella',
  tipusId: 3,
  tipusNom: 'Faldilla',
  imatgeUrl: null,
  descripcio: 'De llana.',
  creadaPer: 'Anna',
  valors: [
    { atributId: 1, valor: '2' },
    { atributId: 2, valor: 'M' },
  ],
}
const atributs = [
  { id: 1, nom: 'Color', tipus: 'color' as const },
  { id: 2, nom: 'Talla', tipus: 'string' as const },
  { id: 3, nom: 'Folre', tipus: 'color' as const },
  { id: 4, nom: 'Llargada', tipus: 'string' as const },
]
const colors = [{ id: 2, nom: 'Vermell', hex: '#D32F2F' }]
const entitat = { id: 1, nom: 'Esbart', imatgeUrl: null }

beforeEach(() => {
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 800, height: 400, close: vi.fn() })))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: vi.fn(), drawImage: vi.fn() } as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,xx')
  vi.mocked(vestuariApi.fitxerImatgePeca).mockResolvedValue(new Blob(['f']))
  vi.mocked(entitatApi.fitxerImatge).mockResolvedValue(new Blob(['l']))
})

describe('descarregaFitxa', () => {
  it('escriu la peça, els atributs i els colors, i la desa amb el codi', async () => {
    await descarregaFitxa({ entitat, peca, atributs, colors })
    expect(doc.desat).toBe('Fitxa 03007 - Faldilla vermella.pdf')
    expect(doc.propietats).toEqual({ title: 'Fitxa tècnica #03007 - Faldilla vermella', creator: 'Vestulari' })
    expect(doc.textos).toEqual(
      expect.arrayContaining(['Esbart', 'Fitxa tècnica', '#03007  ·  Faldilla', 'Vermell (#D32F2F)', 'M', 'Anna', 'De llana.', '1/1'])
    )
    // Els atributs sense valor surten amb un guió
    expect(doc.textos.filter((t) => t === '—')).toHaveLength(2)
    expect(doc.imatges).toBe(0)
    expect(vestuariApi.fitxerImatgePeca).not.toHaveBeenCalled()
  })

  it("hi posa la foto de la peça i la imatge de l'entitat", async () => {
    await descarregaFitxa({
      entitat: { ...entitat, imatgeUrl: 'https://img/e' },
      peca: { ...peca, imatgeUrl: 'https://img/p' },
      atributs,
      colors,
    })
    expect(vestuariApi.fitxerImatgePeca).toHaveBeenCalledWith(1, 7)
    expect(entitatApi.fitxerImatge).toHaveBeenCalledWith(1)
    expect(doc.imatges).toBe(2)
  })

  it('es fa igualment si les imatges no es poden baixar o llegir', async () => {
    vi.mocked(vestuariApi.fitxerImatgePeca).mockRejectedValue(new Error('xarxa'))
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
    await descarregaFitxa({
      entitat: { ...entitat, imatgeUrl: 'https://img/e' },
      peca: { ...peca, imatgeUrl: 'https://img/p' },
      atributs,
      colors,
    })
    expect(doc.imatges).toBe(0)
    expect(doc.desat).not.toBeNull()

    vi.mocked(createImageBitmap).mockRejectedValue(new Error('no és una imatge'))
    vi.mocked(vestuariApi.fitxerImatgePeca).mockResolvedValue(new Blob(['f']))
    await descarregaFitxa({ entitat, peca: { ...peca, imatgeUrl: 'https://img/p' }, atributs, colors })
    expect(doc.imatges).toBe(0)
  })

  it('sense descripció ni autor, i amb una descripció llarga que ocupa més pàgines', async () => {
    await descarregaFitxa({ entitat, peca: { ...peca, descripcio: null, creadaPer: null }, atributs: [], colors })
    expect(doc.textos).toContain('Sense descripció.')

    await descarregaFitxa({ entitat, peca: { ...peca, descripcio: 'x'.repeat(40 * 60) }, atributs: [], colors })
    expect(doc.pagines).toBe(2)
    expect(doc.textos).toContain('2/2')
  })

  it('treu del nom del fitxer els caràcters que no hi poden anar', async () => {
    await descarregaFitxa({ entitat, peca: { ...peca, nom: 'Camisa 1/2: "nova"' }, atributs: [], colors })
    expect(doc.desat).toBe('Fitxa 03007 - Camisa 12 nova.pdf')
  })
})
