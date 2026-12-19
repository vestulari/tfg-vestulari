// Finestra per triar elements d'una llista: un de sol (es tria clicant-lo) o uns quants (amb caselles i
// el botó d'afegir). La fan servir les actuacions per afegir escenes i per triar de quina
// actuació se'n copia una de nova.

import { useEffect, useId, useRef, useState } from "react";
import "./Confirmacio.css";
import "./DialegTria.css";

export type OpcioTria = { valor: number; etiqueta: string; detall?: string };

type Props = {
  obert: boolean;
  titol: string;
  missatge?: string;
  opcions: OpcioTria[];
  // Si és true, es poden triar uns quants i es confirmen amb textAccepta
  multiple?: boolean;
  textAccepta?: string;
  // El que es mostra si no hi ha cap opció per triar
  textBuit: string;
  onTria: (valors: number[]) => void;
  onCancela: () => void;
};

// Com Confirmacio, fa servir el <dialog> del navegador: mentre és obert no es pot tocar res més,
// i amb Escape es tanca. Cada cop que s'obre, comença sense res triat, i amb el focus a Cancel·lar
// (com Confirmacio), perquè no quedi cap opció marcada de blau.
export default function DialegTria({
  obert,
  titol,
  missatge,
  opcions,
  multiple = false,
  textAccepta = "Afegir",
  textBuit,
  onTria,
  onCancela,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [triats, setTriats] = useState<number[]>([]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (obert && !d.open) {
      setTriats([]);
      d.showModal();
    }
    if (!obert && d.open) d.close();
  }, [obert]);

  // Marca o desmarca una opció (en el mode de triar-ne uns quants)
  function commuta(valor: number) {
    setTriats((t) => (t.includes(valor) ? t.filter((x) => x !== valor) : [...t, valor]));
  }

  return (
    <dialog
      ref={ref}
      className="confirmacio dialeg-tria"
      aria-labelledby={`${id}-titol`}
      onCancel={(e) => {
        e.preventDefault();
        onCancela();
      }}
    >
      <h2 id={`${id}-titol`} className="confirmacio__titol">{titol}</h2>
      {missatge && <p className="confirmacio__missatge">{missatge}</p>}

      {opcions.length === 0 ? (
        <p className="dialeg-tria__buit">{textBuit}</p>
      ) : (
        <ul className="dialeg-tria__llista">
          {opcions.map((o) => (
            <li key={o.valor}>
              {multiple ? (
                <label className="dialeg-tria__opcio">
                  <input type="checkbox" checked={triats.includes(o.valor)} onChange={() => commuta(o.valor)} />
                  <span>{o.etiqueta}</span>
                  {o.detall && <span className="dialeg-tria__detall">{o.detall}</span>}
                </label>
              ) : (
                <button type="button" className="dialeg-tria__opcio" onClick={() => onTria([o.valor])}>
                  <span>{o.etiqueta}</span>
                  {o.detall && <span className="dialeg-tria__detall">{o.detall}</span>}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="confirmacio__accions">
        <button type="button" className="confirmacio__boto confirmacio__boto--cancela" onClick={onCancela} autoFocus>
          Cancel·lar
        </button>
        {multiple && opcions.length > 0 && (
          <button
            type="button"
            className="confirmacio__boto confirmacio__boto--accepta"
            disabled={triats.length === 0}
            onClick={() => onTria(triats)}
          >
            {textAccepta}
          </button>
        )}
      </div>
    </dialog>
  );
}
