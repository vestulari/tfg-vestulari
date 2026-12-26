// El panell "Vestuari de ..." que surt al costat de l'escenari quan s'hi selecciona una persona: les peces que
// porta en aquella escena (amb la foto i el nom). Si es pot editar, hi ha el botó "Editar vestuari"; si només es
// mira, cada peça porta a la seva fitxa. La descripció i els comentaris van a sota de l'escenari (InformacioFiguri).

import { Link } from "react-router-dom";
import type { PecaResumDto } from "@tfg-vestulari/shared";
import IconaPenjador from "./IconaPenjador";
import "./VestuariPersona.css";

type Props = {
  nom: string;
  // Les peces que porta, ja trobades a l'inventari (null mentre es carrega l'inventari)
  peces: PecaResumDto[] | null;
  errorInventari?: boolean;
  // Si hi és, cada peça és un enllaç a la seva fitxa (amb aquest estat, per poder tornar on érem)
  rutaPeca?: (pecaId: number) => string;
  estatPeca?: unknown;
  onEdita?: () => void;
  onTanca: () => void;
};

// Una peça del panell: la foto (o el penjador si no en té) i el nom
function Peca({ peca }: { peca: PecaResumDto }) {
  return (
    <>
      <span className="vestuari-persona__foto">
        {peca.imatgeUrl ? <img src={peca.imatgeUrl} alt="" loading="lazy" /> : <IconaPenjador />}
      </span>
      <span className="vestuari-persona__nom">{peca.nom}</span>
    </>
  );
}

// El títol diu de qui és, i la creu el tanca (torna a la llista de persones, o deixa només l'escenari)
export default function VestuariPersona({ nom, peces, errorInventari, rutaPeca, estatPeca, onEdita, onTanca }: Props) {
  return (
    <section className="vestuari-persona" aria-labelledby="vestuari-persona-titol">
      <div className="vestuari-persona__cap">
        <h2 id="vestuari-persona-titol" className="vestuari-persona__titol">Vestuari de {nom}</h2>
        <button type="button" className="vestuari-persona__tanca" aria-label="Tanca el vestuari" onClick={onTanca}>
          ×
        </button>
      </div>

      <Peces peces={peces} errorInventari={errorInventari} rutaPeca={rutaPeca} estatPeca={estatPeca} />

      {onEdita && (
        <button type="button" className="vestuari-persona__edita" onClick={onEdita}>
          Editar vestuari
        </button>
      )}
    </section>
  );
}

// Les peces: la llista (amb enllaços a les fitxes si n'hi ha) o per què no n'hi ha
function Peces({ peces, errorInventari, rutaPeca, estatPeca }: Pick<Props, "peces" | "errorInventari" | "rutaPeca" | "estatPeca">) {
  return (
    <>
      {errorInventari && <p role="alert">No s'ha pogut carregar el vestuari.</p>}
      {!errorInventari && peces === null && <p>Carregant…</p>}
      {peces && peces.length === 0 && <p className="vestuari-persona__buit">Encara no porta cap peça en aquesta escena.</p>}
      {peces && peces.length > 0 && (
        <ul className="vestuari-persona__llista">
          {peces.map((p) => (
            <li key={p.id}>
              {rutaPeca ? (
                <Link className="vestuari-persona__peca" to={rutaPeca(p.id)} state={estatPeca}>
                  <Peca peca={p} />
                </Link>
              ) : (
                <span className="vestuari-persona__peca">
                  <Peca peca={p} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
