// Tests del formulari d'una peça (apps/web/src/components/PecaForm.tsx): el tipus i els seus atributs,
// els colors (i "Afegir color"), validar i la foto. La compressió, el triador i DialegColorNou són simulats.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AtributPecaDto } from '@tfg-vestulari/shared'
import PecaForm, { valorsDEsborrany, type PecaEsborrany } from '@web/components/PecaForm'
import { comprimeix } from '@web/lib/imatges'

vi.mock('@web/lib/imatges', () => ({ comprimeix: vi.fn() }))
vi.mock('@web/components/TriaImatge', () => ({
  useTriaImatge: ({ onImatge }: { onImatge: (f: File) => void }) => ({
    obre: vi.fn(),
    elements: <button type="button" onClick={() => onImatge(new File(['x'], 'original.jpg'))}>tria fitxer</button>,
  }),
}))
// La finestra de color fals: diu si és oberta, i deixa "afegir" l'Ocre (id 9) o cancel·lar
vi.mock('@web/components/DialegColorNou', () => ({
  default: ({ obert, onAfegit, onCancela }: { obert: boolean; onAfegit: (c: unknown) => void; onCancela: () => void }) =>
    obert ? (
      <div>
        finestra color
        <button onClick={() => onAfegit({ id: 9, nom: 'Ocre', hex: '#CC7722' })}>afegeix ocre</button>
        <button onClick={onCancela}>cancel·la color</button>
      </div>
    ) : null,
}))

const BUIT: PecaEsborrany = { nom: '', descripcio: '', tipusId: '', valors: {}, imatge: null }
const tipus = [
  { id: 1, nom: 'Camisa' },
  { id: 2, nom: 'Faldilla' },
]
// Els atributs de cada tipus
const atributsDe: Record<string, AtributPecaDto[]> = {
  '1': [
    { id: 11, nom: 'Color', tipus: 'color' },
    { id: 12, nom: 'Talla', tipus: 'string' },
    { id: 13, nom: 'Mànigues', tipus: 'integer' },
  ],
  '2': [{ id: 21, nom: 'Llargada', tipus: 'string' }],
}
const colors = [{ id: 3, nom: 'Vermell', hex: '#D32F2F' }]

// Guarda la peça com faria la pantalla, i dona els atributs del tipus triat (o null si es "carreguen")
function Prova(props: Partial<Parameters<typeof PecaForm>[0]> & { inicial?: Partial<PecaEsborrany>; carregant?: boolean }) {
  const [dades, setDades] = useState<PecaEsborrany>({ ...BUIT, ...props.inicial })
  const atributs = props.carregant || dades.tipusId === '' ? null : atributsDe[dades.tipusId]
  return (
    <PecaForm
      dades={dades}
      onCanvi={(c) => setDades((d) => ({ ...d, ...c }))}
      tipus={tipus}
      atributs={atributs}
      colors={colors}
      tipusFix={false}
      onConfirma={vi.fn()}
      {...props}
    />
  )
}

const guarda = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
const triaDe = async (etiqueta: string, opcio: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: etiqueta }))
  await userEvent.click(screen.getByRole('option', { name: opcio }))
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:foto')
  URL.revokeObjectURL = vi.fn()
  vi.mocked(comprimeix).mockResolvedValue({ ok: true, fitxer: new File(['c'], 'imatge.webp') })
})

describe('valorsDEsborrany', () => {
  it("només els valors escrits, sense espais", () => {
    const e = { ...BUIT, valors: { 11: ' 3 ', 12: '  ' } }
    expect(valorsDEsborrany(e, atributsDe['1'])).toEqual([{ atributId: 11, valor: '3' }])
  })
})

describe('PecaForm', () => {
  it('cal triar el tipus; en triar-lo surten els seus atributs', async () => {
    render(<Prova />)
    await guarda()
    expect(screen.getByRole('alert')).toHaveTextContent('Cal triar el tipus de peça.')
    await triaDe('Tipus de peça', 'Camisa')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByLabelText('Talla')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Color' })).toBeInTheDocument()
  })

  it('valida i confirma amb els valors escrits', async () => {
    const onConfirma = vi.fn()
    render(<Prova onConfirma={onConfirma} inicial={{ tipusId: '1' }} />)
    await guarda()
    expect(screen.getByRole('alert')).toHaveTextContent('El nom de la peça és obligatori.')
    await userEvent.type(screen.getByLabelText('Nom de la peça'), 'Camisa blanca')
    await userEvent.type(screen.getByLabelText('Talla'), 'M')
    await userEvent.type(screen.getByLabelText('Mànigues'), '2a')
    expect(screen.getByLabelText('Mànigues')).toHaveValue('2')
    await triaDe('Color', 'Vermell')
    await userEvent.type(screen.getByLabelText('Descripció:'), 'De lli')
    await guarda()
    expect(onConfirma).toHaveBeenCalledTimes(1)
  })

  it("en canviar de tipus, els valors de l'anterior s'esborren", async () => {
    render(<Prova inicial={{ tipusId: '1', valors: { 12: 'M' } }} />)
    await triaDe('Tipus de peça', 'Faldilla')
    expect(screen.queryByLabelText('Talla')).toBeNull()
    expect(screen.getByLabelText('Llargada')).toHaveValue('')
  })

  it('mentre es carreguen els atributs, ho diu i no confirma', async () => {
    const onConfirma = vi.fn()
    render(<Prova carregant onConfirma={onConfirma} inicial={{ tipusId: '1', nom: 'X' }} />)
    expect(screen.getByText('Carregant els atributs…')).toBeInTheDocument()
    await guarda()
    expect(onConfirma).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('en editar, el tipus no es pot canviar', () => {
    render(<Prova tipusFix inicial={{ tipusId: '2' }} />)
    expect(screen.getByRole('combobox', { name: 'Tipus de peça' })).toBeDisabled()
  })

  it("'Afegir color' obre la finestra i el color nou queda triat", async () => {
    render(<Prova inicial={{ tipusId: '1' }} />)
    await triaDe('Color', 'Afegir color')
    expect(screen.getByText('finestra color')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'cancel·la color' }))
    expect(screen.queryByText('finestra color')).toBeNull()

    await triaDe('Color', 'Afegir color')
    await userEvent.click(screen.getByRole('button', { name: 'afegeix ocre' }))
    expect(screen.queryByText('finestra color')).toBeNull()
    // L'Ocre encara no és a la llista de colors d'aquesta prova: el valor és el seu id
    await guarda()
    expect(screen.getByRole('alert')).toHaveTextContent('El nom de la peça és obligatori.')
  })

  it('un color que ja no existeix no es pot desar', async () => {
    render(<Prova inicial={{ tipusId: '1', nom: 'X', valors: { 11: '99' } }} />)
    await guarda()
    expect(screen.getByRole('alert')).toHaveTextContent("El color de «Color» ja no existeix. Torna'l a triar.")
  })

  it('la foto: es tria, es comprimeix amb la qualitat del vestuari i es pot treure', async () => {
    let acaba: (v: unknown) => void = () => {}
    vi.mocked(comprimeix).mockReturnValueOnce(new Promise((r) => (acaba = r)) as never)
    render(<Prova />)
    await userEvent.click(screen.getByRole('button', { name: 'tria fitxer' }))
    expect(screen.getByText('Preparant la imatge…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await vi.waitFor(() => acaba({ ok: true, fitxer: new File(['c'], 'imatge.webp') }))
    expect(await screen.findByRole('img', { name: 'Foto de la peça' })).toHaveAttribute('src', 'blob:foto')
    expect(comprimeix).toHaveBeenCalledWith(expect.any(File), 'vestuari')
    await userEvent.click(screen.getByRole('button', { name: 'Treure la imatge' }))
    expect(screen.queryByRole('img')).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto')
  })

  it('una foto no vàlida avisa', async () => {
    vi.mocked(comprimeix).mockResolvedValueOnce({ ok: false, error: 'Massa gran' })
    render(<Prova />)
    await userEvent.click(screen.getByRole('button', { name: 'tria fitxer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Massa gran')
  })

  it("la foto guardada es mostra, i treure-la marca que s'ha d'esborrar", async () => {
    render(<Prova imatgeActual="https://img/p" />)
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://img/p')
    await userEvent.click(screen.getByRole('button', { name: 'Treure la imatge' }))
    expect(screen.queryByRole('img')).toBeNull()
  })

  it("l'error del servidor i mentre s'envia", () => {
    render(<Prova errorServidor="Ha fallat" enviant />)
    expect(screen.getByRole('alert')).toHaveTextContent('Ha fallat')
    expect(screen.getByRole('button', { name: 'Un moment…' })).toBeDisabled()
  })
})
