// Detall d'una actuació: el nom, la data, el botó per veure les persones que actuen i les escenes (amb
// quantes persones hi ha a l'escenari de cadascuna). Tothom la pot mirar. Els administradors la poden
// editar o eliminar des del menú ⋯.

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { ActuacioDetallDto } from "@tfg-vestulari/shared";
import { ApiError } from "../adapters/api/ApiClient";
import { actuacioApi } from "../adapters/api/ActuacioApi";
import BotoEnrere from "../components/BotoEnrere";
import Capcalera from "../components/Capcalera";
import Confirmacio from "../components/Confirmacio";
import { useEntitat } from "../context/EntitatContext";
import { textPersones } from "../lib/actuacions";
import { useDadaPassada } from "../lib/navegacio";
import "./EspectacleDetall.css";
import "./ActuacioDetall.css";

type Estat =
  | { tipus: "carregant" }
  | { tipus: "no_disponible" }
  | { tipus: "error" }
  | { tipus: "ok"; actuacio: ActuacioDetallDto };

// L'actuació només es demana a l'API si la pantalla anterior no l'ha passada (per exemple, en tornar d'editar-la).
// Cada escena porta al seu escenari, on es veu on surt cada persona (només per mirar: es canvia editant l'actuació).
// Eliminar es confirma abans, perquè es perden les posicions i el vestuari de totes les escenes.
export default function ActuacioDetall() {
  const entitat = useEntitat();
  const navega = useNavigate();
  const { espectacleId, actuacioId } = useParams();
  const idEspectacle = Number(espectacleId);
  const id = Number(actuacioId);
  const esAdmin = entitat.perfil.esAdministrador;
  const passada = useDadaPassada<ActuacioDetallDto>("actuacio", id);

  const [estat, setEstat] = useState<Estat>(passada ? { tipus: "ok", actuacio: passada } : { tipus: "carregant" });
  const [menuObert, setMenuObert] = useState(false);
  const [eliminant, setEliminant] = useState(false);
  const [enviant, setEnviant] = useState(false);
  const [errorAccio, setErrorAccio] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Demana l'actuació, si no l'ha passada la pantalla anterior
  useEffect(() => {
    if (passada) {
      setEstat({ tipus: "ok", actuacio: passada });
      return;
    }
    if (!Number.isInteger(id) || id <= 0) {
      setEstat({ tipus: "no_disponible" });
      return;
    }
    let cancelat = false;
    setEstat({ tipus: "carregant" });
    actuacioApi
      .detall(entitat.id, idEspectacle, id)
      .then((actuacio) => {
        if (!cancelat) setEstat({ tipus: "ok", actuacio });
      })
      .catch((e) => {
        if (cancelat) return;
        setEstat(e instanceof ApiError && e.status === 404 ? { tipus: "no_disponible" } : { tipus: "error" });
      });
    return () => {
      cancelat = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitat.id, idEspectacle, id]);

  // El menú es tanca en clicar fora o amb Escape
  useEffect(() => {
    if (!menuObert) return;
    const fora = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuObert(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuObert(false);
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", escape);
    };
  }, [menuObert]);

  const espectacle = `/entitat/${entitat.id}/espectacles/${idEspectacle}`;
  const base = `${espectacle}/actuacions/${id}`;

  // Elimina l'actuació i torna a l'espectacle
  async function elimina() {
    setEnviant(true);
    setErrorAccio(null);
    try {
      await actuacioApi.elimina(entitat.id, idEspectacle, id);
      navega(espectacle, { replace: true });
    } catch (e) {
      setErrorAccio(e instanceof ApiError ? e.message : "No s'ha pogut eliminar l'actuació.");
      setEnviant(false);
    }
  }

  const a = estat.tipus === "ok" ? estat.actuacio : null;
  const [any, mes, dia] = a ? a.data.split("-") : ["", "", ""];

  return (
    <div className="espectacle">
      <Capcalera entitat={entitat} seccio={a?.espectacleNom ?? "Actuació"} mostraInvitacions={false} />

      <main className="espectacle__targeta">
        <div className="espectacle__cap">
          <BotoEnrere to={espectacle} />
          {a && (
            <div className="espectacle__titol">
              <h1 className="espectacle__nom">{a.nom}</h1>
            </div>
          )}

          {a && esAdmin && (
            <div className="espectacle__menu" ref={menuRef}>
              <button
                type="button"
                className="espectacle__punts"
                aria-label="Més accions"
                aria-haspopup="menu"
                aria-expanded={menuObert}
                onClick={() => setMenuObert((o) => !o)}
              >
                <span aria-hidden="true">•••</span>
              </button>
              {menuObert && (
                <div className="espectacle__opcions" role="menu">
                  <Link role="menuitem" to={`${base}/editar`} state={{ actuacio: a }}>
                    Editar actuació
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    className="espectacle__opcio--perill"
                    onClick={() => {
                      setMenuObert(false);
                      setErrorAccio(null);
                      setEliminant(true);
                    }}
                  >
                    Eliminar actuació
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {estat.tipus === "carregant" && <p className="espectacle__missatge">Carregant…</p>}
        {estat.tipus === "no_disponible" && <p className="espectacle__missatge">Aquesta actuació no existeix.</p>}
        {estat.tipus === "error" && (
          <p className="espectacle__missatge" role="alert">No s'ha pogut carregar l'actuació.</p>
        )}

        {a && (
          <>
            <div className="actuacio__fila">
              <Link className="actuacio__persones" to={`${base}/persones`} state={{ actuacio: a }}>
                Persones que actuen ({a.persones.length})
              </Link>
              <div className="actuacio__data">
                <span id="etiqueta-data">Data de l'actuació</span>
                <span className="actuacio__dates" role="group" aria-labelledby="etiqueta-data">
                  <span className="actuacio__part">{dia}</span>
                  <span className="actuacio__part">{mes}</span>
                  <span className="actuacio__part actuacio__part--any">{any}</span>
                </span>
              </div>
            </div>

            <section className="actuacio__escenes" aria-labelledby="titol-escenes">
              <h2 id="titol-escenes" className="actuacio__subtitol">Escenes</h2>
              {a.escenes.length === 0 ? (
                <p className="espectacle__buit">Aquesta actuació encara no té cap escena.</p>
              ) : (
                <ul className="espectacle__llista">
                  {a.escenes.map((e) => (
                    <li key={e.escenaId}>
                      <Link
                        className="espectacle__element espectacle__element--enllac"
                        to={`${base}/escenes/${e.escenaId}`}
                        state={{ actuacio: a }}
                      >
                        <span>{e.nom}</span>
                        <span className="espectacle__data">{textPersones(e.posicions.length)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>

      <Confirmacio
        obert={eliminant}
        titol={`Vols eliminar «${a?.nom ?? ""}»?`}
        missatge="S'esborrarà per sempre l'actuació, amb on surt cada persona, el vestuari que porta a cada escena i els comentaris. Aquesta acció no es pot desfer."
        textAccepta="Eliminar l'actuació"
        perillosa
        enviant={enviant}
        error={errorAccio}
        onAccepta={() => void elimina()}
        onCancela={() => setEliminant(false)}
      />
    </div>
  );
}
