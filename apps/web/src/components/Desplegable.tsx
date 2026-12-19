// Desplegable propi, en lloc del <select> del navegador: es veu igual a tot arreu
// i es pot fer servir amb el teclat.

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import "./Desplegable.css";

// color (#RRGGBB) és opcional: si hi és, es mostra una rodona d'aquell color davant del text
export type OpcioDesplegable<T extends string> = { valor: T; etiqueta: string; color?: string };

type Props<T extends string> = {
  // Identificador del botó: perquè un <label htmlFor> el pugui etiquetar.
  id: string;
  valor: T | "";
  opcions: OpcioDesplegable<T>[];
  onCanvi: (valor: T) => void;
  // Text mentre encara no hi ha cap valor triat.
  placeholder?: string;
  className?: string;
  // Es veu el valor però no es pot canviar
  disabled?: boolean;
  // Opció especial que surt la primera de la llista i, en triar-la, fa una acció en lloc de canviar el valor
  // (per exemple, "Afegir color")
  accio?: { etiqueta: string; onTria: () => void };
};

// Llista d'opcions on se'n tria una. Es tanca en triar o en clicar fora.
export default function Desplegable<T extends string>({
  id,
  valor,
  opcions,
  onCanvi,
  placeholder = "Escull…",
  className = "",
  disabled = false,
  accio,
}: Props<T>) {
  const [obert, setObert] = useState(false);
  const [actiu, setActiu] = useState(0);
  const arrelRef = useRef<HTMLDivElement>(null);
  const llistaId = useId();

  const indexTriat = opcions.findIndex((o) => o.valor === valor);
  // Si hi ha acció, ocupa la posició 0 i les opcions van després
  const desplaca = accio ? 1 : 0;
  const total = opcions.length + desplaca;
  const etiquetaTriada = indexTriat >= 0 ? opcions[indexTriat].etiqueta : "";
  const colorTriat = indexTriat >= 0 ? opcions[indexTriat].color : undefined;

  // Es tanca en clicar fora
  useEffect(() => {
    if (!obert) return;
    const fora = (e: MouseEvent) => {
      if (!arrelRef.current?.contains(e.target as Node)) setObert(false);
    };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [obert]);

  // Obre la llista amb l'opció triada marcada
  function obre() {
    setActiu(indexTriat >= 0 ? indexTriat + desplaca : 0);
    setObert(true);
  }

  // Tria una opció (o fa l'acció, si és la primera) i tanca la llista
  function tria(i: number) {
    setObert(false);
    if (accio && i === 0) accio.onTria();
    else onCanvi(opcions[i - desplaca].valor);
  }

  // Perquè es pugui fer servir només amb el teclat (fletxes, Inici, Fi, Enter i Escape)
  function onTecla(e: KeyboardEvent<HTMLButtonElement>) {
    if (!obert) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        obre();
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiu((i) => (i + 1) % total);
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiu((i) => (i - 1 + total) % total);
        break;
      case "Home":
        e.preventDefault();
        setActiu(0);
        break;
      case "End":
        e.preventDefault();
        setActiu(total - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        tria(actiu);
        break;
      case "Escape":
        e.preventDefault();
        setObert(false);
        break;
      case "Tab":
        setObert(false);
        break;
    }
  }

  return (
    <div
      ref={arrelRef}
      className={`desplegable${obert ? " desplegable--obert" : ""} ${className}`.trim()}
    >
      <div className="desplegable__targeta">
        <button
          id={id}
          type="button"
          role="combobox"
          className="desplegable__boto"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={obert}
          aria-controls={obert ? llistaId : undefined}
          aria-activedescendant={obert ? `${llistaId}-${actiu}` : undefined}
          onClick={() => (obert ? setObert(false) : obre())}
          onKeyDown={onTecla}
        >
          <span
            className={`desplegable__valor${etiquetaTriada ? "" : " desplegable__valor--buit"}`}
          >
            {colorTriat && <Mostra color={colorTriat} />}
            {etiquetaTriada || placeholder}
          </span>
          <svg className="desplegable__fletxa" viewBox="0 0 20 12" aria-hidden="true" focusable="false">
            <polyline
              points="2,2 10,10 18,2"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {obert && (
          <ul id={llistaId} role="listbox" className="desplegable__llista">
            {accio && (
              <li
                id={`${llistaId}-0`}
                role="option"
                aria-selected={false}
                className={`desplegable__opcio desplegable__opcio--accio${actiu === 0 ? " desplegable__opcio--activa" : ""}`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiu(0)}
                onClick={() => tria(0)}
              >
                <span className="desplegable__mes" aria-hidden="true">+</span>
                {accio.etiqueta}
              </li>
            )}
            {opcions.map((o, j) => {
              const i = j + desplaca;
              return (
              <li
                key={o.valor}
                id={`${llistaId}-${i}`}
                role="option"
                aria-selected={o.valor === valor}
                className={`desplegable__opcio${i === actiu ? " desplegable__opcio--activa" : ""}`}
                // Perquè el focus es quedi al botó en clicar una opció
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiu(i)}
                onClick={() => tria(i)}
              >
                {o.color && <Mostra color={o.color} />}
                {o.etiqueta}
              </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

// Rodona del color d'una opció
function Mostra({ color }: { color: string }) {
  return <span className="desplegable__mostra" style={{ background: color }} aria-hidden="true" />;
}
