// L'apartat "Informació addicional" de sota de l'escenari, quan s'hi selecciona una persona: la descripció del seu
// figurí i els comentaris, en dues pestanyes (comença a la descripció). Editant, la descripció s'hi escriu
// directament; només mirant, es llegeix. Les peces es veuen al costat de l'escenari (VestuariPersona).

import { useId, useState, type ReactNode } from "react";
import { DESCRIPCIO_MAX } from "@tfg-vestulari/shared";
import "./Formulari.css";
import "./InformacioFiguri.css";

type Props = {
  nom: string;
  descripcio: string;
  // Si hi és, la descripció es pot escriure
  onDescripcio?: (descripcio: string) => void;
  // Quants comentaris hi ha i el que s'hi veu. null si encara no se'n poden escriure (el figurí no està guardat).
  comentaris: { nombre: number; contingut: ReactNode } | null;
};

type Pestanya = "descripcio" | "comentaris";

// El títol diu de qui és; a sota, les pestanyes i el que toca
export default function InformacioFiguri({ nom, descripcio, onDescripcio, comentaris }: Props) {
  const idCamp = useId();
  const [pestanya, setPestanya] = useState<Pestanya>("descripcio");
  const pestanyes: [Pestanya, string][] = [
    ["descripcio", "Descripció"],
    ["comentaris", comentaris ? `Comentaris (${comentaris.nombre})` : "Comentaris"],
  ];

  return (
    <section className="informacio-figuri" aria-labelledby="informacio-figuri-titol">
      <h2 id="informacio-figuri-titol" className="informacio-figuri__titol">Informació addicional · {nom}</h2>

      <div className="informacio-figuri__pestanyes" role="group" aria-label="Què es veu de la informació addicional">
        {pestanyes.map(([valor, text]) => (
          <button
            key={valor}
            type="button"
            className="informacio-figuri__pestanya"
            aria-pressed={pestanya === valor}
            onClick={() => setPestanya(valor)}
          >
            {text}
          </button>
        ))}
      </div>

      {pestanya === "descripcio" &&
        (onDescripcio ? (
          <div className="informacio-figuri__camp">
            <label className="informacio-figuri__etiqueta" htmlFor={idCamp}>Descripció del figurí</label>
            <textarea
              id={idCamp}
              className="formulari__textarea"
              placeholder="Com es porta, què s'hi ha d'afegir…"
              maxLength={DESCRIPCIO_MAX}
              value={descripcio}
              onChange={(e) => onDescripcio(e.target.value)}
            />
          </div>
        ) : descripcio ? (
          <p className="informacio-figuri__descripcio">{descripcio}</p>
        ) : (
          <p className="informacio-figuri__buit">Encara no hi ha cap descripció.</p>
        ))}

      {pestanya === "comentaris" &&
        (comentaris ? (
          comentaris.contingut
        ) : (
          <p className="informacio-figuri__buit">Podràs comentar quan hagis guardat l'actuació.</p>
        ))}
    </section>
  );
}
