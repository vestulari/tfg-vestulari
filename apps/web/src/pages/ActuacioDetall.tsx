// Detall d'una actuació: el nom, la data, el botó per veure les persones que actuen i les escenes (amb
// quantes persones hi ha a l'escenari de cadascuna). Tothom la pot mirar i descarregar-ne el PDF (amb el
// vestuari o sense) des del menú ⋯. Els administradors també la poden editar o eliminar.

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
import { useDadaPassada, useRefresc } from "../lib/navegacio";
import "./EspectacleDetall.css";
import "./ActuacioDetall.css";

type Estat =
  | { tipus: "carregant" }
  | { tipus: "no_disponible" }
  | { tipus: "error" }
  | { tipus: "ok"; actuacio: ActuacioDetallDto };

// L'actuació sempre es demana a l'API, també en tornar a l'aplicació; mentrestant es veu la que ha passat la
// pantalla anterior, si n'hi ha (per exemple, en tornar d'editar-la).
// Cada escena porta al seu escenari, on es veu on surt cada persona (només per mirar: es canvia editant l'actuació).
// Eliminar es confirma abans, perquè es perden les posicions i el vestuari de totes les escenes.
export default function ActuacioDetall() {
  const entitat = useEntitat();
  const navega = useNavigate();
  const { espectacleId, actuacioId } = useParams();
  const idEspectacle = Number(espectacleId);
  const id = Number(actuacioId);
  const esAdmin = entitat.perfil.esAdministrador;
  const refresc = useRefresc();
  const passada = useDadaPassada<ActuacioDetallDto>("actuacio", id);

  const [estat, setEstat] = useState<Estat>(passada ? { tipus: "ok", actuacio: passada } : { tipus: "carregant" });
  const [menuObert, setMenuObert] = useState(false);
  const [eliminant, setEliminant] = useState(false);
  const [enviant, setEnviant] = useState(false);
  const [errorAccio, setErrorAccio] = useState<string | null>(null);
  // La finestra del PDF: si és oberta, si porta vestuari, si s'està generant i l'error
  const [pdfObert, setPdfObert] = useState(false);
  const [ambVestuari, setAmbVestuari] = useState(false);
  const [generant, setGenerant] = useState(false);
  const [errorPdf, setErrorPdf] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Demana l'actuació (en entrar i cada cop que es torna a l'aplicació)
  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setEstat({ tipus: "no_disponible" });
      return;
    }
    let cancelat = false;
    // Mentre arriba, es continua veient el que ja hi havia (al principi, el que ha passat la pantalla anterior)
    setEstat((ara) => (ara.tipus === "ok" ? ara : { tipus: "carregant" }));
    actuacioApi
      .detall(entitat.id, idEspectacle, id)
      .then((actuacio) => {
        if (!cancelat) setEstat({ tipus: "ok", actuacio });
      })
      .catch((e) => {
        if (cancelat) return;
        // Si ja no hi és, es diu; si és un altre error i ja hi havia dades, es continuen veient
        setEstat((ara) =>
          e instanceof ApiError && e.status === 404 ? { tipus: "no_disponible" } : ara.tipus === "ok" ? ara : { tipus: "error" }
        );
      });
    return () => {
      cancelat = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitat.id, idEspectacle, id, refresc]);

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

  // Genera el PDF de l'actuació (jsPDF es carrega només ara) i, si va bé, tanca la finestra
  async function descarregaPdf() {
    if (!a) return;
    setGenerant(true);
    setErrorPdf(null);
    try {
      const { descarregaActuacio } = await import("../lib/fitxaActuacio");
      await descarregaActuacio({ entitat, actuacio: a, ambVestuari });
      setPdfObert(false);
    } catch (e) {
      console.error("Error generant el PDF de l'actuació", e);
      setErrorPdf("No s'ha pogut generar el PDF. Torna-ho a provar.");
    } finally {
      setGenerant(false);
    }
  }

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

          {a && (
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
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuObert(false);
                      setErrorPdf(null);
                      setPdfObert(true);
                    }}
                  >
                    Descarregar PDF
                  </button>
                  {esAdmin && (
                    <>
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
                    </>
                  )}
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
        obert={pdfObert}
        titol="Descarregar el PDF de l'actuació"
        missatge={
          <fieldset className="actuacio__pdf">
            <legend className="actuacio__pdf-llegenda">Què vols que hi surti?</legend>
            <label className="actuacio__pdf-opcio">
              <input type="radio" name="pdf-vestuari" checked={!ambVestuari} onChange={() => setAmbVestuari(false)} />
              <span>
                <strong>Sense vestuari</strong>
                <span className="actuacio__pdf-nota">L'escenari de cada escena i qui hi surt.</span>
              </span>
            </label>
            <label className="actuacio__pdf-opcio">
              <input type="radio" name="pdf-vestuari" checked={ambVestuari} onChange={() => setAmbVestuari(true)} />
              <span>
                <strong>Amb vestuari</strong>
                <span className="actuacio__pdf-nota">A més, les peces i la descripció del figurí de cadascú.</span>
              </span>
            </label>
          </fieldset>
        }
        textAccepta="Descarregar"
        enviant={generant}
        error={errorPdf}
        onAccepta={() => void descarregaPdf()}
        onCancela={() => setPdfObert(false)}
      />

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
