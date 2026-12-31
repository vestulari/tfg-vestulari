// Crear o editar una actuació (només administradors), amb el títol "Dades de l'actuació": el nom, la data, les
// persones que actuen i les escenes, cadascuna amb el seu escenari. Treballa sobre l'esborrany compartit amb la
// pantalla de persones i la de l'escenari (EsborranyActuacioContext).

import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ACTUACIO_NOM_MAX,
  dataAAAAMMDD,
  errorDataActuacio,
  errorNomActuacio,
  primerDiaEstrena,
} from "@tfg-vestulari/shared";
import { ApiError } from "../adapters/api/ApiClient";
import { actuacioApi } from "../adapters/api/ActuacioApi";
import BotoEnrere from "../components/BotoEnrere";
import Capcalera from "../components/Capcalera";
import Confirmacio from "../components/Confirmacio";
import DialegTria from "../components/DialegTria";
import { useEsborranyActuacio, type EscenaEsborrany } from "../context/EsborranyActuacioContext";
import { useEntitat } from "../context/EntitatContext";
import { filtraEnter } from "../lib/enters";
import { textPersones } from "../lib/actuacions";
import "../components/Formulari.css";
import "../components/LlistaEscenes.css";
import "./EditaEspectacle.css";
import "./EditaActuacio.css";

// Passa un text a número, o a null si és buit
const aEnter = (s: string): number | null => (s.trim() === "" ? null : Number(s));

// En editar, treure una escena guardada demana confirmació (se'n perden les posicions i el vestuari),
// i en guardar es torna a preguntar amb la llista de les escenes i persones que es treuen.
// Les escenes sempre van en l'ordre de l'espectacle. En guardar, es va al detall de l'actuació.
export default function EditaActuacio() {
  const entitat = useEntitat();
  const navega = useNavigate();
  const { espectacle, original, copiaDe, esborrany, actualitza, rutaPersones, rutaEscena, rutaSortida } =
    useEsborranyActuacio();

  const [afegint, setAfegint] = useState(false);
  const [perTreure, setPerTreure] = useState<EscenaEsborrany | null>(null);
  const [confirmant, setConfirmant] = useState(false);
  const [enviant, setEnviant] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Canvia un o més camps de l'esborrany i treu l'error que hi hagués
  function canvia(parcial: Parameters<typeof actualitza>[0]) {
    actualitza(parcial);
    setError(null);
  }

  const ordre = (escenaId: number) => espectacle.escenes.findIndex((e) => e.id === escenaId);
  const idsPersones = esborrany.persones.map((p) => p.perfilId);

  // Afegeix les escenes triades (buides d'escenari) i les torna a posar en l'ordre de l'espectacle
  function afegeixEscenes(ids: number[]) {
    const noves = ids.map((escenaId) => ({
      escenaId,
      nom: espectacle.escenes.find((e) => e.id === escenaId)?.nom ?? "",
      posicions: [],
    }));
    canvia({ escenes: [...esborrany.escenes, ...noves].sort((a, b) => ordre(a.escenaId) - ordre(b.escenaId)) });
    setAfegint(false);
  }

  // Treu una escena de l'esborrany
  function treu(escenaId: number) {
    canvia({ escenes: esborrany.escenes.filter((e) => e.escenaId !== escenaId) });
  }

  // Si l'escena ja estava guardada (en editar), primer pregunta; si no, la treu directament
  function demanaTreure(e: EscenaEsborrany) {
    if (original?.escenes.some((x) => x.escenaId === e.escenaId)) setPerTreure(e);
    else treu(e.escenaId);
  }

  // El que estava guardat i ja no hi és (només en editar)
  const escenesTretes = (original?.escenes ?? []).filter((o) => !esborrany.escenes.some((e) => e.escenaId === o.escenaId));
  const personesTretes = (original?.persones ?? []).filter((o) => !idsPersones.includes(o.perfilId));

  const [dia, mes, any] = [aEnter(esborrany.dia), aEnter(esborrany.mes), aEnter(esborrany.any)];
  const data = dataAAAAMMDD(dia, mes, any);

  // Valida el formulari i, si està bé, guarda (o abans pregunta, si es treu alguna cosa guardada)
  function envia(e: FormEvent) {
    e.preventDefault();
    const desDe = primerDiaEstrena(espectacle.anyEstrena, espectacle.mesEstrena, espectacle.diaEstrena);
    const err = errorNomActuacio(esborrany.nom) ?? errorDataActuacio(dia, mes, any, desDe);
    if (err) {
      setError(err);
      return;
    }
    if (escenesTretes.length > 0 || personesTretes.length > 0) setConfirmant(true);
    else void desa();
  }

  // Crea o desa l'actuació (tot d'un cop), i va al seu detall
  async function desa() {
    setEnviant(true);
    setError(null);
    const dades = {
      nom: esborrany.nom,
      data: data as string,
      // A l'escenari només hi queden les persones que actuen, amb el seu figurí (els comentaris no hi van)
      escenes: esborrany.escenes.map((e) => ({
        escenaId: e.escenaId,
        posicions: e.posicions
          .filter((p) => idsPersones.includes(p.perfilId))
          .map(({ perfilId, x, y, peces, descripcio }) => ({ perfilId, x, y, peces, descripcio })),
      })),
      persones: idsPersones,
      copiaDe: copiaDe?.id ?? null,
    };
    try {
      const desada = original
        ? await actuacioApi.desa(entitat.id, espectacle.id, original.id, dades)
        : await actuacioApi.crea(entitat.id, espectacle.id, dades);
      navega(`/entitat/${entitat.id}/espectacles/${espectacle.id}/actuacions/${desada.id}`, {
        replace: true,
        state: { actuacio: desada },
      });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No s'ha pogut guardar l'actuació.");
      setConfirmant(false);
      setEnviant(false);
    }
  }

  const disponibles = espectacle.escenes.filter((e) => !esborrany.escenes.some((x) => x.escenaId === e.id));
  const llistaTretes = [
    ...escenesTretes.map((e) => `l'escena «${e.nom}»`),
    ...personesTretes.map((p) => `${p.nom}`),
  ].join(", ");

  return (
    <div className="edita-espectacle">
      <Capcalera entitat={entitat} seccio={espectacle.nom} mostraInvitacions={false} />

      <main className="edita-espectacle__targeta">
        <form className="formulari" onSubmit={envia} noValidate>
          <div className="edita-espectacle__cap">
            <BotoEnrere to={rutaSortida} state={original ? { actuacio: original } : undefined} />
            <h1 className="edita-espectacle__titol">Dades de l'actuació</h1>
          </div>

          <div className="edita-espectacle__fila edita-espectacle__fila--centrada">
            <label className="formulari__etiqueta" htmlFor="actuacio-nom">Nom de l'actuació</label>
            <input
              id="actuacio-nom"
              className="formulari__input edita-espectacle__camp"
              type="text"
              autoComplete="off"
              placeholder="Escriu aquí el nom…"
              maxLength={ACTUACIO_NOM_MAX}
              value={esborrany.nom}
              onChange={(e) => canvia({ nom: e.target.value })}
            />
          </div>

          {copiaDe && (
            <p className="formulari__nota edita-actuacio__copia">
              Copiada de «{copiaDe.nom}», amb les posicions i el vestuari de cada escena. No es desa res fins que
              no guardis.
            </p>
          )}

          <div className="edita-actuacio__fila">
            <Link className="edita-actuacio__persones" to={rutaPersones}>
              Persones que actuen ({esborrany.persones.length})
            </Link>

            <div className="edita-actuacio__data">
              <span className="formulari__etiqueta" id="etiqueta-data">Data de l'actuació</span>
              <div className="edita-espectacle__data" role="group" aria-labelledby="etiqueta-data">
                <input
                  className="formulari__input formulari__input--centrat"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Dia"
                  aria-label="Dia"
                  maxLength={2}
                  value={esborrany.dia}
                  onChange={(e) => canvia({ dia: filtraEnter(e.target.value) })}
                />
                <input
                  className="formulari__input formulari__input--centrat"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Mes"
                  aria-label="Mes"
                  maxLength={2}
                  value={esborrany.mes}
                  onChange={(e) => canvia({ mes: filtraEnter(e.target.value) })}
                />
                <input
                  className="formulari__input formulari__input--centrat"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Any"
                  aria-label="Any"
                  maxLength={4}
                  value={esborrany.any}
                  onChange={(e) => canvia({ any: filtraEnter(e.target.value) })}
                />
              </div>
            </div>
          </div>

          <section className="edita-espectacle__escenes" aria-labelledby="titol-escenes">
            <div className="edita-actuacio__titol-escenes">
              <h2 id="titol-escenes" className="formulari__etiqueta edita-espectacle__subtitol">Escenes</h2>
              <button type="button" className="edita-actuacio__afegeix" onClick={() => setAfegint(true)}>
                <span aria-hidden="true">+</span> Afegir escenes
              </button>
            </div>

            {esborrany.escenes.length === 0 ? (
              <p className="formulari__nota">Encara no hi ha cap escena. Afegeix les que es faran en aquesta actuació.</p>
            ) : (
              <ul className="edita-actuacio__escenes">
                {esborrany.escenes.map((e) => (
                  <li key={e.escenaId} className="edita-actuacio__escena">
                    <Link className="edita-actuacio__nom-escena" to={rutaEscena(e.escenaId)}>
                      {e.nom}
                    </Link>
                    <span className="edita-actuacio__actuen">
                      {textPersones(e.posicions.filter((p) => idsPersones.includes(p.perfilId)).length)}
                    </span>
                    <button
                      type="button"
                      className="escenes__paperera"
                      aria-label={`Treu l'escena ${e.nom}`}
                      onClick={() => demanaTreure(e)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path
                          d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {error && <p className="formulari__error" role="alert">{error}</p>}

          <div className="formulari__accions">
            <button type="submit" className="formulari__confirma" disabled={enviant}>
              {enviant ? "Un moment…" : "Guardar"}
            </button>
          </div>
        </form>
      </main>

      <DialegTria
        obert={afegint}
        titol="Quines escenes vols afegir?"
        opcions={disponibles.map((e) => ({ valor: e.id, etiqueta: e.nom }))}
        multiple
        textAccepta="Afegir escenes"
        textBuit="Ja hi ha totes les escenes de l'espectacle. Si en falta alguna, primer l'has d'afegir a l'espectacle."
        onTria={afegeixEscenes}
        onCancela={() => setAfegint(false)}
      />

      <Confirmacio
        obert={perTreure !== null}
        titol={`Vols treure l'escena «${perTreure?.nom ?? ""}»?`}
        missatge="Quan guardis, s'esborrarà de l'actuació amb on surt cada persona, el vestuari que porta en aquesta escena i els seus comentaris."
        textAccepta="Treure l'escena"
        perillosa
        onAccepta={() => {
          if (perTreure) treu(perTreure.escenaId);
          setPerTreure(null);
        }}
        onCancela={() => setPerTreure(null)}
      />

      <Confirmacio
        obert={confirmant}
        titol="Segur que vols guardar?"
        missatge={`Es trauran de l'actuació ${llistaTretes}. De les escenes se'n perdran les posicions, el vestuari i els comentaris, i les persones desapareixeran de totes les escenes. Aquesta acció no es pot desfer.`}
        textAccepta="Guardar"
        perillosa
        enviant={enviant}
        onAccepta={() => void desa()}
        onCancela={() => setConfirmant(false)}
      />
    </div>
  );
}
