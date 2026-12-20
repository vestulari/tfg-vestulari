// Escenari d'una escena dins d'una actuació: on és cada persona que hi surt. Des del detall de l'actuació
// només es mira; mentre es crea o s'edita l'actuació (dins de l'esborrany), s'hi arrosseguen les persones i
// Guardar torna al formulari. No es desa res a l'API fins que es guarda el formulari de l'actuació.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ActuacioDetallDto, PosicioEscenariDto } from "@tfg-vestulari/shared";
import { ApiError } from "../adapters/api/ApiClient";
import { actuacioApi } from "../adapters/api/ActuacioApi";
import BotoEnrere from "../components/BotoEnrere";
import Capcalera from "../components/Capcalera";
import Confirmacio from "../components/Confirmacio";
import Escenari from "../components/Escenari";
import { useEntitat } from "../context/EntitatContext";
import { useEsborranyActuacioOpcional } from "../context/EsborranyActuacioContext";
import { useDadaPassada } from "../lib/navegacio";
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

// Només per mirar: l'actuació la passa el detall (si no, es demana a l'API)
function Lectura() {
  const entitat = useEntitat();
  const { espectacleId, actuacioId, escenaId } = useParams();
  const idEspectacle = Number(espectacleId);
  const id = Number(actuacioId);
  const passada = useDadaPassada<ActuacioDetallDto>("actuacio", id);
  const [actuacio, setActuacio] = useState<ActuacioDetallDto | null>(passada);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (passada) return;
    let cancelat = false;
    actuacioApi
      .detall(entitat.id, idEspectacle, id)
      .then((a) => {
        if (!cancelat) setActuacio(a);
      })
      .catch((e) => {
        if (!cancelat) setError(e instanceof ApiError && e.status === 404 ? NO_HI_ES : "No s'ha pogut carregar l'escena.");
      });
    return () => {
      cancelat = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitat.id, idEspectacle, id]);

  const escena = actuacio?.escenes.find((e) => String(e.escenaId) === escenaId);
  const tornada = `/entitat/${entitat.id}/espectacles/${idEspectacle}/actuacions/${id}`;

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
        {actuacio && escena && <Escenari persones={actuacio.persones} posicions={escena.posicions} editable={false} />}
      </main>
    </div>
  );
}

// Unes posicions en un ordre fix, per saber si han canviat
const clau = (posicions: PosicioEscenariDto[]) =>
  JSON.stringify([...posicions].sort((a, b) => a.perfilId - b.perfilId));

// Editant l'esborrany: els canvis es fan en una còpia, i només passen a l'esborrany en donar a Guardar.
// Si se surt amb la fletxa amb canvis sense guardar, primer es pregunta.
function Edicio() {
  const entitat = useEntitat();
  const navega = useNavigate();
  const { escenaId } = useParams();
  const { espectacle, esborrany, actualitza, rutaFormulari } = useEsborranyActuacioOpcional()!;

  const escena = esborrany.escenes.find((e) => String(e.escenaId) === escenaId);
  // Només hi surten les persones que actuen (si se n'ha tret alguna, ja no hi és)
  const inicials = (escena?.posicions ?? []).filter((p) => esborrany.persones.some((q) => q.perfilId === p.perfilId));
  const [posicions, setPosicions] = useState<PosicioEscenariDto[]>(inicials);
  const [sortint, setSortint] = useState(false);

  // Passa les posicions a l'esborrany i torna al formulari
  function guarda() {
    actualitza({ escenes: esborrany.escenes.map((e) => (e === escena ? { ...e, posicions } : e)) });
    navega(rutaFormulari);
  }

  const canviat = clau(posicions) !== clau(inicials);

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
            <Escenari persones={esborrany.persones} posicions={posicions} editable onCanvi={setPosicions} />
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
