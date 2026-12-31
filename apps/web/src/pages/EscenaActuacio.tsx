// Escenari d'una escena dins d'una actuació: on és cada persona que hi surt i quin vestuari (figurí) porta.
// Des del detall de l'actuació només es mira (clicant una persona es veu el seu vestuari, i s'hi poden llegir
// i escriure comentaris, que es desen a l'instant); mentre es crea o
// s'edita l'actuació (dins de l'esborrany), s'hi arrosseguen les persones, se'ls edita el vestuari i Guardar
// torna al formulari. No es desa res a l'API fins que es guarda el formulari de l'actuació.

import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import type { ActuacioDetallDto, PecaResumDto, PosicioEscenariDto } from "@tfg-vestulari/shared";
import { ApiError } from "../adapters/api/ApiClient";
import { actuacioApi } from "../adapters/api/ActuacioApi";
import { vestuariApi } from "../adapters/api/VestuariApi";
import BotoEnrere from "../components/BotoEnrere";
import Capcalera from "../components/Capcalera";
import Confirmacio from "../components/Confirmacio";
import ComentarisFiguri from "../components/ComentarisFiguri";
import EditaVestuari, { type Figuri } from "../components/EditaVestuari";
import Escenari from "../components/Escenari";
import InformacioFiguri from "../components/InformacioFiguri";
import VestuariPersona from "../components/VestuariPersona";
import { useEntitat } from "../context/EntitatContext";
import { useEsborranyActuacioOpcional } from "../context/EsborranyActuacioContext";
import { useDadaPassada, useRefresc } from "../lib/navegacio";
import "../components/Formulari.css";
import "./EditaEspectacle.css";
import "./EscenaActuacio.css";

const NO_HI_ES = "Aquesta escena no es fa en aquesta actuació.";

// Dins de l'esborrany, s'edita; fora, només es mira
export default function EscenaActuacio() {
  const esborrany = useEsborranyActuacioOpcional();
  return esborrany ? <Edicio /> : <Lectura />;
}

// El títol de la pantalla: el nom de l'escena i, a sota, el de l'actuació
function Titol({ escena, actuacio }: { escena: string; actuacio: string }) {
  return (
    <div className="escena-actuacio__titol">
      <h1 className="escena-actuacio__nom">{escena}</h1>
      <p className="escena-actuacio__actuacio">{actuacio}</p>
    </div>
  );
}

// Tot l'inventari de l'entitat, per trobar el nom i la foto de cada peça dels figurins
function useInventari(entitatId: number) {
  const [inventari, setInventari] = useState<PecaResumDto[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelat = false;
    vestuariApi
      .peces(entitatId)
      .then((p) => {
        if (!cancelat) setInventari(p);
      })
      .catch(() => {
        if (!cancelat) setError(true);
      });
    return () => {
      cancelat = true;
    };
  }, [entitatId]);

  return { inventari, error };
}

// Les peces d'un figurí, trobades a l'inventari (null mentre es carrega)
function pecesDe(ids: number[], inventari: PecaResumDto[] | null): PecaResumDto[] | null {
  if (!inventari) return null;
  return ids.flatMap((id) => inventari.filter((p) => p.id === id));
}

// Només per mirar: l'actuació la passa el detall (si no, es demana a l'API). En tornar de la fitxa d'una peça,
// la persona que estava seleccionada hi torna a ser.
function Lectura() {
  const entitat = useEntitat();
  const { espectacleId, actuacioId, escenaId } = useParams();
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
  const ubicacio = useLocation();
  const [seleccionat, setSeleccionat] = useState<number | null>(
    (ubicacio.state as { seleccionat?: number } | null)?.seleccionat ?? null
  );
  const { inventari, error: errorInventari } = useInventari(entitat.id);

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
        setError(noHiEs ? NO_HI_ES : "No s'ha pogut carregar l'escena.");
      });
    return () => {
      cancelat = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitat.id, idEspectacle, id, refresc]);

  const escena = actuacio?.escenes.find((e) => String(e.escenaId) === escenaId);
  const tornada = `/entitat/${entitat.id}/espectacles/${idEspectacle}/actuacions/${id}`;
  const posicio = escena?.posicions.find((p) => p.perfilId === seleccionat);
  const persona = actuacio?.persones.find((p) => p.perfilId === seleccionat);

  // Apunta quants comentaris té ara el figurí de la persona triada (per al número de la pestanya i per al detall)
  function recompte(nombre: number) {
    setActuacio((a) =>
      a && {
        ...a,
        escenes: a.escenes.map((e) =>
          e.escenaId !== escena?.escenaId
            ? e
            : { ...e, posicions: e.posicions.map((p) => (p.perfilId === seleccionat ? { ...p, comentaris: nombre } : p)) }
        ),
      }
    );
  }

  return (
    <div className="edita-espectacle">
      <Capcalera entitat={entitat} seccio={actuacio?.espectacleNom ?? "Escena"} mostraInvitacions={false} />
      <main className="edita-espectacle__targeta escena-actuacio">
        <div className="edita-espectacle__cap">
          <BotoEnrere to={tornada} state={actuacio ? { actuacio } : undefined} />
          {actuacio && escena && <Titol escena={escena.nom} actuacio={actuacio.nom} />}
        </div>
        {error && <p role="alert">{error}</p>}
        {!error && !actuacio && <p>Carregant…</p>}
        {actuacio && !escena && <p>{NO_HI_ES}</p>}
        {actuacio && escena && (
          <>
            <Escenari
              persones={actuacio.persones}
              posicions={escena.posicions}
              editable={false}
              seleccionat={seleccionat}
              onSelecciona={setSeleccionat}
              panell={
                posicio &&
                persona && (
                  <VestuariPersona
                    nom={persona.nom}
                    peces={pecesDe(posicio.peces, inventari)}
                    errorInventari={errorInventari}
                    rutaPeca={(pecaId) => `/entitat/${entitat.id}/vestuari/peces/${pecaId}`}
                    estatPeca={{ from: { ...ubicacio, state: { actuacio, seleccionat } } }}
                    onTanca={() => setSeleccionat(null)}
                  />
                )
              }
            />
            {posicio && persona && (
              <InformacioFiguri
                key={persona.perfilId}
                nom={persona.nom}
                descripcio={posicio.descripcio}
                comentaris={{
                  nombre: posicio.comentaris,
                  contingut: (
                    <ComentarisFiguri
                      figuri={{
                        entitatId: entitat.id,
                        espectacleId: idEspectacle,
                        actuacioId: id,
                        escenaId: escena.escenaId,
                        perfilId: persona.perfilId,
                      }}
                      onRecompte={recompte}
                    />
                  ),
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

// Unes posicions (amb els figurins) en un ordre fix, per saber si han canviat
const clau = (posicions: PosicioEscenariDto[]) =>
  JSON.stringify([...posicions].sort((a, b) => a.perfilId - b.perfilId));

// Editant l'esborrany: els canvis (posicions i vestuari) es fan en una còpia, i només passen a l'esborrany en
// donar a Guardar. Si se surt amb la fletxa amb canvis sense guardar, primer es pregunta. "Editar vestuari"
// canvia la pantalla per la de triar peces, sense canviar de ruta, i en tornar la persona segueix triada.
// A sota de l'escenari s'escriu la descripció del figurí; els comentaris, que es desen a l'instant, només hi són
// per a qui ja era a l'escenari d'aquesta escena a l'actuació guardada.
function Edicio() {
  const entitat = useEntitat();
  const navega = useNavigate();
  const { escenaId } = useParams();
  const { espectacle, original, esborrany, actualitza, rutaFormulari } = useEsborranyActuacioOpcional()!;

  const escena = esborrany.escenes.find((e) => String(e.escenaId) === escenaId);
  // Només hi surten les persones que actuen (si se n'ha tret alguna, ja no hi és)
  const inicials = (escena?.posicions ?? []).filter((p) => esborrany.persones.some((q) => q.perfilId === p.perfilId));
  const [posicions, setPosicions] = useState<PosicioEscenariDto[]>(inicials);
  const [sortint, setSortint] = useState(false);
  const [seleccionat, setSeleccionat] = useState<number | null>(null);
  const [editantVestuari, setEditantVestuari] = useState(false);
  // Quants comentaris té ara cada figurí (per perfil), un cop se n'han llegit o escrit
  const [recomptes, setRecomptes] = useState<Record<number, number>>({});
  const { inventari, error: errorInventari } = useInventari(entitat.id);

  // Passa les posicions a l'esborrany i torna al formulari
  function guarda() {
    actualitza({ escenes: esborrany.escenes.map((e) => (e === escena ? { ...e, posicions } : e)) });
    navega(rutaFormulari);
  }

  // Canvia el figurí de la persona triada
  function canviaFiguri(figuri: Figuri) {
    setPosicions((ps) => ps.map((p) => (p.perfilId === seleccionat ? { ...p, ...figuri } : p)));
  }

  const canviat = clau(posicions) !== clau(inicials);
  const posicio = posicions.find((p) => p.perfilId === seleccionat);
  const persona = esborrany.persones.find((p) => p.perfilId === seleccionat);
  // El figurí guardat de la persona triada, si n'hi ha (només així s'hi pot comentar)
  const guardada = original?.escenes
    .find((e) => e.escenaId === escena?.escenaId)
    ?.posicions.find((p) => p.perfilId === seleccionat);

  if (escena && editantVestuari && posicio && persona) {
    // Les peces que ja porten els altres en aquesta escena no es poden repetir
    const ocupades = posicions.filter((p) => p !== posicio).flatMap((p) => p.peces);
    return (
      <EditaVestuari
        escena={escena.nom}
        persona={persona}
        figuri={{ peces: posicio.peces, descripcio: posicio.descripcio }}
        ocupades={ocupades}
        inventari={inventari}
        errorInventari={errorInventari}
        onCanvi={canviaFiguri}
        onTorna={() => setEditantVestuari(false)}
      />
    );
  }

  return (
    <div className="edita-espectacle">
      <Capcalera entitat={entitat} seccio={espectacle.nom} mostraInvitacions={false} />
      <main className="edita-espectacle__targeta escena-actuacio">
        <div className="edita-espectacle__cap">
          {canviat ? (
            <BotoEnrere etiqueta="Torna enrere sense guardar" onClick={() => setSortint(true)} />
          ) : (
            <BotoEnrere to={rutaFormulari} etiqueta="Torna enrere sense guardar" />
          )}
          {escena && <Titol escena={escena.nom} actuacio={esborrany.nom.trim() || "Actuació nova"} />}
        </div>

        {!escena && <p>{NO_HI_ES}</p>}
        {escena && (
          <>
            <Escenari
              persones={esborrany.persones}
              posicions={posicions}
              editable
              onCanvi={setPosicions}
              seleccionat={seleccionat}
              onSelecciona={setSeleccionat}
              panell={
                posicio &&
                persona && (
                  <VestuariPersona
                    nom={persona.nom}
                    peces={pecesDe(posicio.peces, inventari)}
                    errorInventari={errorInventari}
                    onEdita={() => setEditantVestuari(true)}
                    onTanca={() => setSeleccionat(null)}
                  />
                )
              }
            />
            {posicio && persona && (
              <InformacioFiguri
                key={persona.perfilId}
                nom={persona.nom}
                descripcio={posicio.descripcio}
                onDescripcio={(descripcio) => canviaFiguri({ peces: posicio.peces, descripcio })}
                comentaris={
                  original && guardada
                    ? {
                        nombre: recomptes[persona.perfilId] ?? guardada.comentaris,
                        contingut: (
                          <ComentarisFiguri
                            figuri={{
                              entitatId: entitat.id,
                              espectacleId: espectacle.id,
                              actuacioId: original.id,
                              escenaId: escena.escenaId,
                              perfilId: persona.perfilId,
                            }}
                            onRecompte={(n) => setRecomptes((r) => ({ ...r, [persona.perfilId]: n }))}
                          />
                        ),
                      }
                    : null
                }
              />
            )}
            <div className="formulari__accions">
              <button type="button" className="formulari__confirma" onClick={guarda}>
                Guardar
              </button>
            </div>
          </>
        )}
      </main>

      <Confirmacio
        obert={sortint}
        titol="Vols sortir sense guardar?"
        missatge="Es perdran els canvis que has fet a l'escenari."
        textAccepta="Sortir sense guardar"
        perillosa
        onAccepta={() => navega(rutaFormulari)}
        onCancela={() => setSortint(false)}
      />
    </div>
  );
}
