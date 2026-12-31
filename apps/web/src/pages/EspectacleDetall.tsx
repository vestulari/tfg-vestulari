// Detall d'un espectacle: el nom, la data d'estrena, la descripció, i les actuacions o les escenes
// (es tria amb el toggle). Les actuacions es poden cercar pel nom o per la data. Tothom el pot mirar. Els administradors el poden editar o eliminar des del menú ⋯.

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { EspectacleDetallDto } from "@tfg-vestulari/shared";
import { ApiError } from "../adapters/api/ApiClient";
import { espectacleApi } from "../adapters/api/EspectacleApi";
import BotoEnrere from "../components/BotoEnrere";
import Capcalera from "../components/Capcalera";
import Cercador from "../components/Cercador";
import Confirmacio from "../components/Confirmacio";
import DialegTria from "../components/DialegTria";
import { useEntitat } from "../context/EntitatContext";
import { coincideix } from "../lib/cerca";
import { dataCurta, textEstrena } from "../lib/dates";
import { useDadaPassada, useRefresc } from "../lib/navegacio";
import "./EspectacleDetall.css";

type Estat =
  | { tipus: "carregant" }
  | { tipus: "no_disponible" }
  | { tipus: "error" }
  | { tipus: "ok"; espectacle: EspectacleDetallDto };

type Vista = "actuacions" | "escenes";

// L'espectacle sempre es demana a l'API, també en tornar a l'aplicació; mentrestant es veu el que ha passat la
// pantalla anterior, si n'hi ha (per exemple, en tornar d'editar-lo).
// Amb les actuacions surten el cercador i el botó de crear-ne una; amb les escenes, no.
// Eliminar es confirma abans, perquè s'esborren també les escenes i les actuacions.
export default function EspectacleDetall() {
  const entitat = useEntitat();
  const navega = useNavigate();
  const { espectacleId } = useParams();
  const id = Number(espectacleId);
  const esAdmin = entitat.perfil.esAdministrador;
  const refresc = useRefresc();
  const passat = useDadaPassada<EspectacleDetallDto>("espectacle", id);

  const [estat, setEstat] = useState<Estat>(passat ? { tipus: "ok", espectacle: passat } : { tipus: "carregant" });
  const [vista, setVista] = useState<Vista>("actuacions");
  const [cerca, setCerca] = useState("");
  const [menuObert, setMenuObert] = useState(false);
  const [eliminant, setEliminant] = useState(false);
  const [enviant, setEnviant] = useState(false);
  const [errorAccio, setErrorAccio] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // El menú de "Nova actuació" (crear de zero o a partir d'una que ja existeix)
  const [menuNova, setMenuNova] = useState(false);
  const [triantCopia, setTriantCopia] = useState(false);
  const novaRef = useRef<HTMLDivElement>(null);

  // El menú de "Nova actuació" es tanca en clicar fora o amb Escape
  useEffect(() => {
    if (!menuNova) return;
    const fora = (ev: MouseEvent) => {
      if (!novaRef.current?.contains(ev.target as Node)) setMenuNova(false);
    };
    const escape = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setMenuNova(false);
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", escape);
    };
  }, [menuNova]);

  // Demana l'espectacle (en entrar i cada cop que es torna a l'aplicació)
  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      setEstat({ tipus: "no_disponible" });
      return;
    }
    let cancelat = false;
    // Mentre arriba, es continua veient el que ja hi havia (al principi, el que ha passat la pantalla anterior)
    setEstat((ara) => (ara.tipus === "ok" ? ara : { tipus: "carregant" }));
    espectacleApi
      .detall(entitat.id, id)
      .then((espectacle) => {
        if (!cancelat) setEstat({ tipus: "ok", espectacle });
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
  }, [entitat.id, id, refresc]);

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

  const base = `/entitat/${entitat.id}/espectacles`;

  // Elimina l'espectacle i torna a la llista
  async function elimina() {
    setEnviant(true);
    setErrorAccio(null);
    try {
      await espectacleApi.elimina(entitat.id, id);
      navega(base, { replace: true });
    } catch (e) {
      setErrorAccio(e instanceof ApiError ? e.message : "No s'ha pogut eliminar l'espectacle.");
      setEnviant(false);
    }
  }

  const e = estat.tipus === "ok" ? estat.espectacle : null;
  // Les actuacions que coincideixen amb la cerca, pel nom o per la data tal com es veu (DD/MM/AAAA)
  const actuacions = (e?.actuacions ?? []).filter((a) => coincideix(a.nom, cerca) || coincideix(dataCurta(a.data), cerca));

  return (
    <div className="espectacle">
      <Capcalera entitat={entitat} seccio="Espectacle" mostraInvitacions={false} />

      <main className="espectacle__targeta">
        <div className="espectacle__cap">
          <BotoEnrere to={base} />
          {e && (
            <div className="espectacle__titol">
              <h1 className="espectacle__nom">{e.nom}</h1>
              <p className="espectacle__estrena">{textEstrena(e.anyEstrena, e.mesEstrena, e.diaEstrena)}</p>
            </div>
          )}

          {e && esAdmin && (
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
                  <Link role="menuitem" to={`${base}/${id}/editar`} state={{ espectacle: e }}>
                    Editar espectacle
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
                    Eliminar espectacle
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {estat.tipus === "carregant" && <p className="espectacle__missatge">Carregant…</p>}
        {estat.tipus === "no_disponible" && <p className="espectacle__missatge">Aquest espectacle no existeix.</p>}
        {estat.tipus === "error" && (
          <p className="espectacle__missatge" role="alert">No s'ha pogut carregar l'espectacle.</p>
        )}

        {e && (
          <>
            <div className="espectacle__fila">
              <span className="espectacle__etiqueta">Descripció</span>
              <p className={`espectacle__descripcio${e.descripcio ? "" : " espectacle__descripcio--buida"}`}>
                {e.descripcio || "Aquest espectacle encara no té descripció."}
              </p>
            </div>

            <div className="espectacle__vistes" role="group" aria-label="Què es veu de l'espectacle">
              <button
                type="button"
                className="espectacle__vista"
                aria-pressed={vista === "actuacions"}
                onClick={() => setVista("actuacions")}
              >
                Actuacions
              </button>
              <button
                type="button"
                className="espectacle__vista"
                aria-pressed={vista === "escenes"}
                onClick={() => setVista("escenes")}
              >
                Escenes
              </button>
            </div>

            {vista === "actuacions" ? (
              <>
                {e.actuacions.length > 0 && (
                  <div className="espectacle__cerca">
                    <Cercador
                      valor={cerca}
                      onCanvi={setCerca}
                      placeholder="Cerca per actuació o data…"
                      etiqueta="Cerca actuacions per nom o data"
                    />
                  </div>
                )}
                {e.actuacions.length === 0 ? (
                  <p className="espectacle__buit">Aquest espectacle encara no té cap actuació.</p>
                ) : actuacions.length === 0 ? (
                  <p className="espectacle__buit">Cap actuació coincideix amb la cerca.</p>
                ) : (
                  <ul className="espectacle__llista">
                    {actuacions.map((a) => (
                      <li key={a.id}>
                        <Link className="espectacle__element espectacle__element--enllac" to={`${base}/${id}/actuacions/${a.id}`}>
                          <span>{a.nom}</span>
                          <span className="espectacle__data">{dataCurta(a.data)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {esAdmin && (
                  <div className="espectacle__accions" ref={novaRef}>
                    {menuNova && (
                      <div className="espectacle__nova" role="menu">
                        <button
                          type="button"
                          role="menuitem"
                          disabled={e.actuacions.length === 0}
                          onClick={() => {
                            setMenuNova(false);
                            setTriantCopia(true);
                          }}
                        >
                          Crear a partir d'una actuació existent
                        </button>
                        <button type="button" role="menuitem" onClick={() => navega(`${base}/${id}/actuacions/nova`)}>
                          Crear de zero
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="espectacle__boto"
                      aria-haspopup="menu"
                      aria-expanded={menuNova}
                      onClick={() => setMenuNova((o) => !o)}
                    >
                      <span className="espectacle__mes" aria-hidden="true">+</span>
                      Nova actuació
                    </button>
                  </div>
                )}
              </>
            ) : e.escenes.length === 0 ? (
              <p className="espectacle__buit">
                Aquest espectacle encara no té cap escena.{esAdmin && " Les pots afegir editant-lo."}
              </p>
            ) : (
              <ol className="espectacle__llista espectacle__llista--escenes">
                {e.escenes.map((s) => (
                  <li key={s.id} className="espectacle__element">{s.nom}</li>
                ))}
              </ol>
            )}
          </>
        )}
      </main>

      <DialegTria
        obert={triantCopia}
        titol="A partir de quina actuació?"
        missatge="Es copiarà tot menys la data (escenes, persones, posicions i vestuari, però no els comentaris), i no es desarà res fins que no guardis."
        opcions={(e?.actuacions ?? []).map((a) => ({ valor: a.id, etiqueta: a.nom, detall: dataCurta(a.data) }))}
        textBuit="Aquest espectacle encara no té cap actuació."
        onTria={([de]) => navega(`${base}/${id}/actuacions/nova?de=${de}`)}
        onCancela={() => setTriantCopia(false)}
      />

      <Confirmacio
        obert={eliminant}
        titol={`Vols eliminar «${e?.nom ?? ""}»?`}
        missatge="S'esborraran per sempre l'espectacle, les seves escenes i totes les actuacions (amb on surt cada intèrpret i el vestuari que porta). Aquesta acció no es pot desfer."
        textAccepta="Eliminar l'espectacle"
        perillosa
        enviant={enviant}
        error={errorAccio}
        onAccepta={() => void elimina()}
        onCancela={() => setEliminant(false)}
      />
    </div>
  );
}
