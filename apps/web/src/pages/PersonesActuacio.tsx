// Persones que actuen en una actuació. Des del detall de l'actuació només es miren; mentre es crea o
// s'edita (dins de l'esborrany), s'hi poden afegir intèrprets i treure'n, i Guardar torna al formulari.
// No es desa res a l'API fins que es guarda el formulari de l'actuació.

import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ActuacioDetallDto, PersonaActuacioDto, PerfilResumDto } from "@tfg-vestulari/shared";
import { ApiError } from "../adapters/api/ApiClient";
import { actuacioApi } from "../adapters/api/ActuacioApi";
import { perfilApi } from "../adapters/api/PerfilApi";
import BotoEnrere from "../components/BotoEnrere";
import Capcalera from "../components/Capcalera";
import Cercador from "../components/Cercador";
import Confirmacio from "../components/Confirmacio";
import IconaPersona from "../components/IconaPersona";
import { useEntitat } from "../context/EntitatContext";
import { useEsborranyActuacioOpcional } from "../context/EsborranyActuacioContext";
import { coincideix } from "../lib/cerca";
import { useDadaPassada, useRefresc } from "../lib/navegacio";
import "../components/Formulari.css";
import "./EditaEspectacle.css";
import "./Interprets.css";
import "./PersonesActuacio.css";

// Dins de l'esborrany, s'edita; fora, només es mira
export default function PersonesActuacio() {
  const esborrany = useEsborranyActuacioOpcional();
  return esborrany ? <Edicio /> : <Lectura />;
}

// La graella de persones. En el mode de seleccionar, cada persona es pot marcar o desmarcar.
function Graella({
  persones,
  seleccionant = false,
  triades = [],
  onCommuta,
}: {
  persones: PersonaActuacioDto[];
  seleccionant?: boolean;
  triades?: number[];
  onCommuta?: (perfilId: number) => void;
}) {
  if (persones.length === 0) return <p className="persones-actuacio__buit">Encara no actua ningú en aquesta actuació.</p>;
  return (
    <ul className="persones-actuacio__graella">
      {persones.map((p) =>
        seleccionant ? (
          <li key={p.perfilId}>
            <button
              type="button"
              className="persones-actuacio__persona"
              aria-pressed={triades.includes(p.perfilId)}
              onClick={() => onCommuta?.(p.perfilId)}
            >
              <IconaPersona className="persones-actuacio__icona" />
              <span className="persones-actuacio__nom">{p.nom}</span>
            </button>
          </li>
        ) : (
          <li key={p.perfilId} className="persones-actuacio__persona">
            <IconaPersona className="persones-actuacio__icona" />
            <span className="persones-actuacio__nom">{p.nom}</span>
          </li>
        )
      )}
    </ul>
  );
}

// Pantalla per afegir persones: com la llista d'Intèrprets (sense el toggle), amb el cercador i els quadrats
// de tots els intèrprets de l'entitat. Els que ja actuen surten en gris clar i no es poden triar.
// Només s'hi entra si queda algun intèrpret per afegir. No canvia de ruta: és un mode de la pantalla de persones, i la fletxa hi torna sense afegir res.
function AfegirPersones({
  seccio,
  interprets,
  jaHiSon,
  onAfegeix,
  onCancela,
}: {
  seccio: string;
  interprets: PerfilResumDto[];
  jaHiSon: number[];
  onAfegeix: (ids: number[]) => void;
  onCancela: () => void;
}) {
  const entitat = useEntitat();
  const [cerca, setCerca] = useState("");
  const [triats, setTriats] = useState<number[]>([]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Marca o desmarca un intèrpret
  function commuta(perfilId: number) {
    setTriats((t) => (t.includes(perfilId) ? t.filter((x) => x !== perfilId) : [...t, perfilId]));
  }

  const visibles = interprets.filter((p) => coincideix(p.nom, cerca));

  return (
    <div className="interprets">
      <Capcalera entitat={entitat} seccio={seccio} mostraInvitacions={false} />

      <div className="interprets__barra">
        <BotoEnrere onClick={onCancela} etiqueta="Torna enrere sense afegir ningú" />
        <Cercador valor={cerca} onCanvi={setCerca} placeholder="Buscar intèrpret" />
      </div>

      <main className="interprets__contingut">
        {visibles.length === 0 && (
          <p className="interprets__missatge">Cap intèrpret coincideix amb la cerca.</p>
        )}

        {visibles.length > 0 && (
          <ul className="interprets__graella">
            {visibles.map((p) => {
              const dins = jaHiSon.includes(p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`interprets__perfil persones-actuacio__tria${dins ? " persones-actuacio__tria--dins" : ""}`}
                    aria-pressed={triats.includes(p.id)}
                    disabled={dins}
                    title={dins ? "Ja actua en aquesta actuació" : undefined}
                    onClick={() => commuta(p.id)}
                  >
                    <IconaPersona className="interprets__icona" />
                    <span className="interprets__nom">{p.nom}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <div className="interprets__peu">
        <button
          type="button"
          className="interprets__boto persones-actuacio__afegeix"
          disabled={triats.length === 0}
          onClick={() => onAfegeix(triats)}
        >
          <span className="interprets__mes" aria-hidden="true">+</span>
          {triats.length > 0 ? `Afegir persones (${triats.length})` : "Afegir persones"}
        </button>
      </div>
    </div>
  );
}

// Només per mirar: l'actuació la passa el detall (si no, es demana a l'API)
function Lectura() {
  const entitat = useEntitat();
  const { espectacleId, actuacioId } = useParams();
  const idEspectacle = Number(espectacleId);
  const id = Number(actuacioId);
  const refresc = useRefresc();
  const passada = useDadaPassada<ActuacioDetallDto>("actuacio", id);
  const [actuacio, setActuacio] = useState<ActuacioDetallDto | null>(passada);
  // Si ja hi ha l'actuació (per saber-ho quan falla una recàrrega)
  const teActuacio = useRef(actuacio !== null);
  useEffect(() => {
    teActuacio.current = actuacio !== null;
  }, [actuacio]);
  const [error, setError] = useState<string | null>(null);

  // Demana sempre l'actuació (en entrar i en tornar a l'aplicació); mentrestant es veu la passada, si n'hi ha
  useEffect(() => {
    let cancelat = false;
    actuacioApi
      .detall(entitat.id, idEspectacle, id)
      .then((a) => {
        if (!cancelat) {
          setActuacio(a);
          setError(null);
        }
      })
      .catch((e) => {
        if (cancelat) return;
        const noHiEs = e instanceof ApiError && e.status === 404;
        // Si és un altre error i ja hi havia l'actuació, es continua veient
        if (!noHiEs && teActuacio.current) return;
        setActuacio(null);
        setError(noHiEs ? "Aquesta actuació no existeix." : "No s'ha pogut carregar l'actuació.");
      });
    return () => {
      cancelat = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitat.id, idEspectacle, id, refresc]);

  const tornada = `/entitat/${entitat.id}/espectacles/${idEspectacle}/actuacions/${id}`;

  return (
    <div className="edita-espectacle">
      <Capcalera entitat={entitat} seccio={actuacio?.espectacleNom ?? "Actuació"} mostraInvitacions={false} />
      <main className="edita-espectacle__targeta persones-actuacio">
        <div className="edita-espectacle__cap">
          <BotoEnrere to={tornada} state={actuacio ? { actuacio } : undefined} />
          <h1 className="persones-actuacio__titol">Persones que actuen</h1>
        </div>
        {error && <p role="alert">{error}</p>}
        {!error && !actuacio && <p>Carregant…</p>}
        {actuacio && <Graella persones={actuacio.persones} />}
      </main>
    </div>
  );
}

// Editant l'esborrany: afegir intèrprets, seleccionar-ne i treure'ls. Els canvis es fan en una còpia,
// i només passen a l'esborrany en donar a Guardar (la fletxa d'enrere els descarta).
function Edicio() {
  const entitat = useEntitat();
  const navega = useNavigate();
  const { espectacle, esborrany, actualitza, rutaFormulari } = useEsborranyActuacioOpcional()!;

  const [persones, setPersones] = useState<PersonaActuacioDto[]>(esborrany.persones);
  const [seleccionant, setSeleccionant] = useState(false);
  const [triades, setTriades] = useState<number[]>([]);
  const [esborrant, setEsborrant] = useState(false);
  const [afegint, setAfegint] = useState(false);
  const [interprets, setInterprets] = useState<PerfilResumDto[] | null>(null);
  const [errorInterprets, setErrorInterprets] = useState(false);
  const [carregant, setCarregant] = useState(false);
  const [senseInterprets, setSenseInterprets] = useState(false);

  // Obre la pantalla d'afegir. Els intèrprets de l'entitat es demanen el primer cop que calen.
  // Si no en queda cap per afegir, en lloc de la pantalla surt un avís.
  async function obreAfegir() {
    setErrorInterprets(false);
    let llista = interprets;
    if (!llista) {
      setCarregant(true);
      try {
        llista = (await perfilApi.llista(entitat.id)).filter((p) => p.esInterpret);
        setInterprets(llista);
      } catch {
        setErrorInterprets(true);
        return;
      } finally {
        setCarregant(false);
      }
    }
    if (llista.some((p) => !persones.some((x) => x.perfilId === p.id))) setAfegint(true);
    else setSenseInterprets(true);
  }

  // Afegeix els intèrprets triats, i torna a ordenar la llista pel nom
  function afegeix(ids: number[]) {
    const nous = (interprets ?? [])
      .filter((p) => ids.includes(p.id))
      .map((p) => ({ perfilId: p.id, nom: p.nom }));
    setPersones([...persones, ...nous].sort((a, b) => a.nom.localeCompare(b.nom, "ca")));
    setAfegint(false);
  }

  // Marca o desmarca una persona en el mode de seleccionar
  function commuta(perfilId: number) {
    setTriades((t) => (t.includes(perfilId) ? t.filter((x) => x !== perfilId) : [...t, perfilId]));
  }

  // Surt del mode de seleccionar, sense res marcat
  function deixaDeSeleccionar() {
    setSeleccionant(false);
    setTriades([]);
  }

  // Treu les persones seleccionades. Confirmar ja és l'acció: es treuen també de l'esborrany (i de l'escenari
  // de totes les escenes), sense haver de donar a Guardar. Les persones afegides i encara no guardades no hi
  // passen (la fletxa les descarta).
  function esborra() {
    setPersones(persones.filter((p) => !triades.includes(p.perfilId)));
    actualitza({
      persones: esborrany.persones.filter((p) => !triades.includes(p.perfilId)),
      escenes: esborrany.escenes.map((e) => ({
        ...e,
        posicions: e.posicions.filter((p) => !triades.includes(p.perfilId)),
      })),
    });
    setEsborrant(false);
    deixaDeSeleccionar();
  }

  // Passa els canvis a l'esborrany i torna al formulari
  function guarda() {
    actualitza({ persones });
    navega(rutaFormulari);
  }

  const nomsTriats = persones.filter((p) => triades.includes(p.perfilId)).map((p) => p.nom).join(", ");

  if (afegint) {
    return (
      <AfegirPersones
        seccio={espectacle.nom}
        interprets={interprets ?? []}
        jaHiSon={persones.map((p) => p.perfilId)}
        onAfegeix={afegeix}
        onCancela={() => setAfegint(false)}
      />
    );
  }

  return (
    <div className="edita-espectacle">
      <Capcalera entitat={entitat} seccio={espectacle.nom} mostraInvitacions={false} />
      <main className="edita-espectacle__targeta persones-actuacio">
        <div className="edita-espectacle__cap">
          <BotoEnrere to={rutaFormulari} etiqueta="Torna enrere sense guardar" />
          <h1 className="persones-actuacio__titol">Persones que actuen</h1>
        </div>

        <div className="persones-actuacio__accions">
          {seleccionant ? (
            <>
              <button type="button" className="persones-actuacio__boto" onClick={deixaDeSeleccionar}>
                Deixar de seleccionar
              </button>
              <button
                type="button"
                className="persones-actuacio__boto persones-actuacio__boto--perill"
                disabled={triades.length === 0}
                onClick={() => setEsborrant(true)}
              >
                Esborrar seleccionats
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="persones-actuacio__boto"
                disabled={persones.length === 0}
                onClick={() => setSeleccionant(true)}
              >
                Seleccionar persones
              </button>
              <button
                type="button"
                className="persones-actuacio__boto"
                disabled={carregant}
                onClick={() => void obreAfegir()}
              >
                <span aria-hidden="true">+</span> {carregant ? "Un moment…" : "Afegir persones"}
              </button>
            </>
          )}
        </div>

        {seleccionant && <p className="formulari__nota">Clica les persones que vols treure de l'actuació.</p>}
        {errorInterprets && (
          <p className="formulari__error" role="alert">No s'han pogut carregar els intèrprets de l'entitat.</p>
        )}

        <Graella persones={persones} seleccionant={seleccionant} triades={triades} onCommuta={commuta} />

        {!seleccionant && (
          <div className="formulari__accions">
            <button type="button" className="formulari__confirma" onClick={guarda}>
              Guardar
            </button>
          </div>
        )}
      </main>

      <Confirmacio
        obert={senseInterprets}
        titol="No hi ha cap intèrpret més per afegir"
        missatge="Tots els intèrprets de l'entitat ja actuen en aquesta actuació. Si en vols afegir algú més, primer l'has de fer intèrpret a la llista de perfils."
        textAccepta="D'acord"
        nomesAvis
        onAccepta={() => setSenseInterprets(false)}
        onCancela={() => setSenseInterprets(false)}
      />

      <Confirmacio
        obert={esborrant}
        titol="Vols treure les persones seleccionades?"
        missatge={`Es trauran de l'actuació ${nomsTriats}. Quan guardis l'actuació, també desapareixeran de totes les escenes, amb la seva posició, el vestuari que hi porten i els seus comentaris.`}
        textAccepta="Esborrar seleccionats"
        perillosa
        onAccepta={esborra}
        onCancela={() => setEsborrant(false)}
      />
    </div>
  );
}
