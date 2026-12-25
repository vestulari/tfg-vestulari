// Editar el vestuari (figurí) d'una persona en una escena, amb tres pestanyes: la informació del seu perfil
// (per triar la talla), el vestuari que ja porta (es pot treure, i hi ha la descripció del figurí) i el
// vestuari disponible (les peces que no porta ningú en aquesta escena, per afegir-n'hi).
// No és una ruta: és un mode de la pantalla de l'escenari, i els canvis passen directament a l'escenari.

import { useEffect, useState } from "react";
import {
  DESCRIPCIO_MAX,
  GENERES,
  type PecaResumDto,
  type PerfilDetallDto,
  type PersonaActuacioDto,
} from "@tfg-vestulari/shared";
import { perfilApi } from "../adapters/api/PerfilApi";
import BotoEnrere from "./BotoEnrere";
import Capcalera from "./Capcalera";
import Cercador from "./Cercador";
import Desplegable from "./Desplegable";
import IconaPenjador from "./IconaPenjador";
import { usePlantilla, useTipusPeca } from "../context/CatalegsContext";
import { useEntitat } from "../context/EntitatContext";
import { coincideix } from "../lib/cerca";
import "../pages/Vestuari.css";
import "./Formulari.css";
import "./EditaVestuari.css";

export type Figuri = { peces: number[]; descripcio: string };

type Pestanya = "info" | "utilitzat" | "disponible";

type Props = {
  escena: string;
  persona: PersonaActuacioDto;
  figuri: Figuri;
  // Les peces que ja porten les altres persones de l'escena (no es poden compartir)
  ocupades: number[];
  // Tot l'inventari de l'entitat (null mentre es carrega)
  inventari: PecaResumDto[] | null;
  errorInventari: boolean;
  onCanvi: (figuri: Figuri) => void;
  onTorna: () => void;
};

// Valor del desplegable quan no es filtra per cap tipus
const TOTS = "tots";

// Comença a la pestanya del vestuari disponible. "Afegir N peces" les afegeix i torna a l'escenari.
export default function EditaVestuari({ escena, persona, figuri, ocupades, inventari, errorInventari, onCanvi, onTorna }: Props) {
  const entitat = useEntitat();
  const [pestanya, setPestanya] = useState<Pestanya>("disponible");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const porta = (inventari ?? []).filter((p) => figuri.peces.includes(p.id));
  const lliures = (inventari ?? []).filter((p) => !figuri.peces.includes(p.id) && !ocupades.includes(p.id));

  return (
    <div className="vestuari">
      <Capcalera entitat={entitat} seccio={`Vestuari per ${escena}`} mostraInvitacions={false} />

      <div className="edita-vestuari__barra">
        <BotoEnrere onClick={onTorna} etiqueta="Torna a l'escenari" />
        <div className="edita-vestuari__pestanyes" role="group" aria-label="Què es veu">
          {(
            [
              ["info", `Informació ${persona.nom}`],
              ["utilitzat", "Vestuari utilitzat"],
              ["disponible", "Vestuari disponible"],
            ] as const
          ).map(([valor, text]) => (
            <button
              key={valor}
              type="button"
              className="edita-vestuari__pestanya"
              aria-pressed={pestanya === valor}
              onClick={() => setPestanya(valor)}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {errorInventari && (
        <p className="vestuari__missatge edita-vestuari__avis" role="alert">No s'ha pogut carregar el vestuari.</p>
      )}
      {!errorInventari && inventari === null && pestanya !== "info" && (
        <p className="vestuari__missatge edita-vestuari__avis">Carregant…</p>
      )}

      {pestanya === "info" && <Informacio perfilId={persona.perfilId} />}
      {pestanya === "utilitzat" && inventari && (
        <Utilitzat
          nom={persona.nom}
          peces={porta}
          descripcio={figuri.descripcio}
          onTreu={(id) => onCanvi({ ...figuri, peces: figuri.peces.filter((x) => x !== id) })}
          onDescripcio={(descripcio) => onCanvi({ ...figuri, descripcio })}
        />
      )}
      {pestanya === "disponible" && inventari && (
        <Disponible
          peces={lliures}
          onAfegeix={(ids) => {
            onCanvi({ ...figuri, peces: [...figuri.peces, ...ids] });
            onTorna();
          }}
        />
      )}
    </div>
  );
}

// Les dades del perfil de la persona: l'edat, el gènere i els atributs de la plantilla (com la talla)
function Informacio({ perfilId }: { perfilId: number }) {
  const entitat = useEntitat();
  const plantilla = usePlantilla();
  const [perfil, setPerfil] = useState<PerfilDetallDto | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelat = false;
    perfilApi
      .detall(entitat.id, perfilId)
      .then((p) => {
        if (!cancelat) setPerfil(p);
      })
      .catch(() => {
        if (!cancelat) setError(true);
      });
    return () => {
      cancelat = true;
    };
  }, [entitat.id, perfilId]);

  if (error || plantilla.error) {
    return <p className="vestuari__missatge edita-vestuari__avis" role="alert">No s'ha pogut carregar el perfil.</p>;
  }
  if (!perfil || !plantilla.dades) return <p className="vestuari__missatge edita-vestuari__avis">Carregant…</p>;

  const mostra = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? "—" : String(v));
  const camps = [
    { etiqueta: "Edat", valor: mostra(perfil.edat) },
    { etiqueta: "Gènere", valor: mostra(GENERES.find((g) => g.valor === perfil.genere)?.etiqueta) },
    ...plantilla.dades.map((a) => ({
      etiqueta: a.nom,
      valor: mostra(perfil.valors.find((v) => v.atributId === a.id)?.valor),
    })),
  ];

  return (
    <main className="edita-vestuari__contingut">
      <dl className="edita-vestuari__camps">
        {camps.map((c) => (
          <div key={c.etiqueta} className="edita-vestuari__camp">
            <dt>{c.etiqueta}</dt>
            <dd>{c.valor}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}

// Una peça de la graella, com a l'inventari: la foto (o el penjador) i el nom
function Fitxa({ peca }: { peca: PecaResumDto }) {
  return (
    <>
      <span className="vestuari__foto">
        {peca.imatgeUrl ? <img src={peca.imatgeUrl} alt="" loading="lazy" /> : <IconaPenjador />}
      </span>
      <span className="vestuari__nom">{peca.nom}</span>
    </>
  );
}

// El que ja porta: cada peça amb el botó per treure-la, i la descripció del figurí
function Utilitzat({
  nom,
  peces,
  descripcio,
  onTreu,
  onDescripcio,
}: {
  nom: string;
  peces: PecaResumDto[];
  descripcio: string;
  onTreu: (pecaId: number) => void;
  onDescripcio: (descripcio: string) => void;
}) {
  return (
    <main className="edita-vestuari__contingut">
      {peces.length === 0 ? (
        <p className="vestuari__missatge">{nom} encara no porta cap peça en aquesta escena.</p>
      ) : (
        <ul className="vestuari__graella">
          {peces.map((p) => (
            <li key={p.id} className="vestuari__peca edita-vestuari__peca">
              <Fitxa peca={p} />
              <button type="button" className="edita-vestuari__treu" onClick={() => onTreu(p.id)}>
                Treure <span className="edita-vestuari__amagat">{p.nom}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="edita-vestuari__descripcio">
        <label className="formulari__etiqueta" htmlFor="figuri-descripcio">Descripció del figurí</label>
        <textarea
          id="figuri-descripcio"
          className="formulari__textarea"
          placeholder="Com es porta, què s'hi ha d'afegir…"
          maxLength={DESCRIPCIO_MAX}
          value={descripcio}
          onChange={(e) => onDescripcio(e.target.value)}
        />
      </div>
    </main>
  );
}

// El text del botó d'afegir segons quantes peces hi ha marcades
export function textAfegir(n: number): string {
  if (n === 0) return "Afegir peces";
  return n === 1 ? "Afegir 1 peça" : `Afegir ${n} peces`;
}

// Les peces lliures (que no porta ningú en aquesta escena), amb el cercador, el filtre per tipus i caselles
function Disponible({ peces, onAfegeix }: { peces: PecaResumDto[]; onAfegeix: (ids: number[]) => void }) {
  const tipus = useTipusPeca();
  const [cerca, setCerca] = useState("");
  const [tipusTriat, setTipusTriat] = useState<string>(TOTS);
  const [triades, setTriades] = useState<number[]>([]);

  // Marca o desmarca una peça
  function commuta(id: number) {
    setTriades((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  }

  const opcionsTipus = [
    { valor: TOTS, etiqueta: "Tots els tipus" },
    ...(tipus.dades ?? []).map((t) => ({ valor: String(t.id), etiqueta: t.nom })),
  ];
  const visibles = peces.filter(
    (p) => (tipusTriat === TOTS || String(p.tipusId) === tipusTriat) && coincideix(p.nom, cerca)
  );

  return (
    <>
      <div className="vestuari__barra edita-vestuari__filtres">
        <Cercador valor={cerca} onCanvi={setCerca} placeholder="Buscar vestuari" />
        <div className="vestuari__filtres">
          <Desplegable
            id="vestuari-figuri-tipus"
            className="vestuari__tipus"
            valor={tipusTriat}
            opcions={opcionsTipus}
            placeholder="Tipus"
            onCanvi={setTipusTriat}
          />
        </div>
      </div>

      <main className="edita-vestuari__contingut">
        {peces.length === 0 && (
          <p className="vestuari__missatge">No queda cap peça lliure: totes les porta algú en aquesta escena.</p>
        )}
        {peces.length > 0 && visibles.length === 0 && (
          <p className="vestuari__missatge">Cap peça coincideix amb la cerca.</p>
        )}
        {visibles.length > 0 && (
          <ul className="vestuari__graella">
            {visibles.map((p) => (
              <li key={p.id}>
                <label className="vestuari__peca edita-vestuari__peca edita-vestuari__tria">
                  <Fitxa peca={p} />
                  <input type="checkbox" checked={triades.includes(p.id)} onChange={() => commuta(p.id)} />
                </label>
              </li>
            ))}
          </ul>
        )}
      </main>

      <div className="vestuari__peu edita-vestuari__peu">
        <button
          type="button"
          className="vestuari__boto"
          disabled={triades.length === 0}
          onClick={() => onAfegeix(triades)}
        >
          {textAfegir(triades.length)}
        </button>
      </div>
    </>
  );
}
