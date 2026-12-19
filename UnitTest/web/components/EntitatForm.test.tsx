// Tests del formulari d'una entitat (apps/web/src/components/EntitatForm.tsx): validar, la imatge
// (triar-la, comprimir-la, treure-la) i els números de la data. La compressió i el triador són simulats.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import EntitatForm, { aEnter, type DadesEntitat } from '@web/components/EntitatForm'
import { comprimeix } from '@web/lib/imatges'

vi.mock('@web/lib/imatges', () => ({ comprimeix: vi.fn() }))
// El triador fals: obre() no fa res i hi ha un botó per "triar" una imatge
vi.mock('@web/components/TriaImatge', () => ({
  useTriaImatge: ({ onImatge }: { onImatge: (f: File) => void }) => ({
    obre: vi.fn(),
    elements: <button type="button" onClick={() => onImatge(new File(['x'], 'original.jpg'))}>tria fitxer</button>,
  }),
}))

const BUIDES: DadesEntitat = { nom: '', descripcio: '', any: '', mes: '', dia: '', imatge: null }
const onConfirma = vi.fn()
const comprimida = new File(['c'], 'imatge.webp', { type: 'image/webp' })

// Guarda les dades com faria la pantalla, perquè es pugui escriure al formulari
function Prova(props: Partial<Parameters<typeof EntitatForm>[0]> & { inicials?: Partial<DadesEntitat> }) {
  const [dades, setDades] = useState<DadesEntitat>({ ...BUIDES, ...props.inicials })
  return <EntitatForm dades={dades} onCanvi={(p) => setDades((d) => ({ ...d, ...p }))} onConfirma={onConfirma} {...props} />
}

const confirma = () => userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:previsualitzacio')
  URL.revokeObjectURL = vi.fn()
  vi.mocked(comprimeix).mockResolvedValue({ ok: true, fitxer: comprimida })
})

describe('aEnter', () => {
  it('text buit a null, i la resta a número', () => {
    expect(aEnter('  ')).toBeNull()
    expect(aEnter('12')).toBe(12)
  })
})

describe('EntitatForm', () => {
  it('valida el nom, la data i la descripció, i confirma si tot està bé', async () => {
    render(<Prova />)
    await confirma()
    expect(screen.getByRole('alert')).toHaveTextContent("El nom de l'entitat és obligatori.")
    await userEvent.type(screen.getByLabelText("Nom de l'entitat"), 'Esbart')
    expect(screen.queryByRole('alert')).toBeNull()
    await confirma()
    expect(screen.getByRole('alert')).toHaveTextContent("L'any de creació és obligatori.")

    // Els camps de la data només deixen escriure números
    await userEvent.type(screen.getByLabelText('Any (obligatori)'), '19a90')
    await userEvent.type(screen.getByLabelText('Mes'), '5')
    await userEvent.type(screen.getByLabelText('Dia'), '3')
    expect(screen.getByLabelText('Any (obligatori)')).toHaveValue('1990')
    await userEvent.type(screen.getByLabelText("Descripció de l'entitat"), 'Hola')
    expect(screen.getByText('4 / 2000')).toBeInTheDocument()
    await confirma()
    expect(onConfirma).toHaveBeenCalledTimes(1)
  })

  it('una descripció massa llarga no es pot confirmar', async () => {
    render(<Prova inicials={{ nom: 'E', any: '1990', descripcio: 'x'.repeat(2001) }} />)
    await confirma()
    expect(screen.getByRole('alert')).toHaveTextContent('La descripció no pot tenir més de 2000 caràcters.')
    expect(onConfirma).not.toHaveBeenCalled()
  })

  it("l'error del servidor, el text del botó i mentre s'envia", () => {
    const { rerender } = render(<Prova errorServidor="Ja existeix" textBoto="Crear" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Ja existeix')
    expect(screen.getByRole('button', { name: 'Crear' })).toBeEnabled()
    rerender(<Prova enviant />)
    expect(screen.getByRole('button', { name: 'Un moment…' })).toBeDisabled()
  })

  it('tria una imatge, la comprimeix i la previsualitza; després es pot treure', async () => {
    let acaba: (v: unknown) => void = () => {}
    vi.mocked(comprimeix).mockReturnValueOnce(new Promise((r) => (acaba = r)) as never)
    render(<Prova />)
    expect(screen.getByText('Insereix imatge')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'tria fitxer' }))
    expect(screen.getByText('Preparant la imatge…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled()

    await vi.waitFor(() => acaba({ ok: true, fitxer: comprimida }))
    expect(await screen.findByRole('img', { name: "Imatge de l'entitat" })).toHaveAttribute('src', 'blob:previsualitzacio')
    expect(comprimeix).toHaveBeenCalledWith(expect.objectContaining({ name: 'original.jpg' }), 'entitat')

    // Sense imatge guardada, treure-la la deixa sense canvi
    await userEvent.click(screen.getByRole('button', { name: 'Treure la imatge' }))
    expect(screen.queryByRole('img')).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:previsualitzacio')
  })

  it('si la imatge no és vàlida, avisa i no la canvia', async () => {
    vi.mocked(comprimeix).mockResolvedValueOnce({ ok: false, error: 'La imatge ha de ser JPG, PNG o WEBP.' })
    render(<Prova />)
    await userEvent.click(screen.getByRole('button', { name: 'tria fitxer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('La imatge ha de ser JPG, PNG o WEBP.')
    expect(screen.getByText('Insereix imatge')).toBeInTheDocument()
  })

  it("mostra la imatge guardada i, en treure-la, marca que s'ha d'esborrar", async () => {
    const onCanvi = vi.fn()
    const { rerender } = render(<EntitatForm dades={BUIDES} imatgeActual="https://img/e" onCanvi={onCanvi} onConfirma={onConfirma} />)
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://img/e')
    await userEvent.click(screen.getByRole('button', { name: 'Treure la imatge' }))
    expect(onCanvi).toHaveBeenCalledWith({ imatge: 'treu' })
    rerender(<EntitatForm dades={{ ...BUIDES, imatge: 'treu' }} imatgeActual="https://img/e" onCanvi={onCanvi} onConfirma={onConfirma} />)
    expect(screen.queryByRole('img')).toBeNull()
  })
})
