// Esborrany d'una actuació mentre es crea o s'edita. El formulari, la pantalla de persones i l'escenari de
// cada escena el comparteixen, i no es desa res a l'API fins que es dona a Guardar al formulari.

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Outlet, useParams, useSearchParams } from "react-router-dom";
import type {
  ActuacioDetallDto,
  EspectacleDetallDto,
  PersonaActuacioDto,
  PosicioEscenariDto,
} from "@tfg-vestulari/shared";
import { actuacioApi } from "../adapters/api/ActuacioApi";
import { espectacleApi } from "../adapters/api/EspectacleApi";
import BotoEnrere from "../components/BotoEnrere";
import Capcalera from "../components/Capcalera";
import { useEntitat } from "./EntitatContext";
import { useDadaPassada } from "../lib/navegacio";
import "../pages/EditaEspectacle.css";

// Una escena de l'esborrany, amb l'escenari i els figurins tal com es desaran
export type EscenaEsborrany = { escenaId: number; nom: string; posicions: PosicioEscenariDto[] };

// El formulari: la data com a text, tal com s'escriu
export type EsborranyActuacio = {
  nom: string;
  dia: string;
  mes: string;
  any: string;
  escenes: EscenaEsborrany[];
  persones: PersonaActuacioDto[];
};

type Valor = {
  espectacle: EspectacleDetallDto;
  // L'actuació que s'edita (null si és nova). El que hi ha guardat demana confirmació abans de treure-ho.
  original: ActuacioDetallDto | null;
  // L'actuació d'on s'ha copiat (en crear-ne una a partir d'una altra)
  copiaDe: ActuacioDetallDto | null;
  esborrany: EsborranyActuacio;
  actualitza: (parcial: Partial<EsborranyActuacio>) => void;
  // On són el formulari i la pantalla de persones, i on es torna en sortir sense desar
  rutaFormulari: string;
  rutaPersones: string;
  // On és l'escenari d'una escena de l'esborrany
  rutaEscena: (escenaId: number) => string;
  rutaSortida: string;
};

const EsborranyContext = createContext<Valor | null>(null);

// Una actuació guardada, en el format de l'esborrany (la data com a dia, mes i any)
function esborranyDe(a: ActuacioDetallDto): EsborranyActuacio {
  const [any, mes, dia] = a.data.split("-");
  return { nom: a.nom, dia: String(Number(dia)), mes: String(Number(mes)), any, escenes: a.escenes, persones: a.persones };
}

const BUIT: EsborranyActuacio = { nom: "", dia: "", mes: "", any: "", escenes: [], persones: [] };

// Ruta pare de crear (actuacions/nova, amb ?de=id per copiar-ne una) i d'editar (actuacions/:actuacioId/editar).
// Carrega l'espectacle i, si cal, l'actuació que s'edita o la que es copia, només el primer cop:
// mentre es va del formulari a les persones i tornant, l'esborrany es conserva.
export function EsborranyActuacioLayout() {
  const entitat = useEntitat();
  const { espectacleId, actuacioId } = useParams();
  const [params] = useSearchParams();
  const idEspectacle = Number(espectacleId);
  const id = actuacioId === undefined ? null : Number(actuacioId);
  const passada = useDadaPassada<ActuacioDetallDto>("actuacio", id ?? -1);

  const [espectacle, setEspectacle] = useState<EspectacleDetallDto | null>(null);
  const [original, setOriginal] = useState<ActuacioDetallDto | null>(null);
  const [copiaDe, setCopiaDe] = useState<ActuacioDetallDto | null>(null);
  const [esborrany, setEsborrany] = useState<EsborranyActuacio>(BUIT);
  const [error, setError] = useState(false);
  const carregat = useRef(false);

  useEffect(() => {
    if (carregat.current) return;
    carregat.current = true;
    const de = params.get("de");
    (async () => {
      try {
        const [e, actuacio] = await Promise.all([
          espectacleApi.detall(entitat.id, idEspectacle),
          id !== null
            ? passada ?? actuacioApi.detall(entitat.id, idEspectacle, id)
            : de !== null
              ? actuacioApi.detall(entitat.id, idEspectacle, Number(de))
              : null,
        ]);
        setEspectacle(e);
        if (actuacio && id !== null) setOriginal(actuacio);
        if (actuacio && id === null) setCopiaDe(actuacio);
        // En copiar una actuació, la data no es copia: la nova sempre es fa un altre dia
        if (actuacio) setEsborrany(id !== null ? esborranyDe(actuacio) : { ...esborranyDe(actuacio), dia: "", mes: "", any: "" });
      } catch {
        setError(true);
      }
    })();
    // Només el primer cop (vegeu el comentari de la funció)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const base = `/entitat/${entitat.id}/espectacles/${idEspectacle}`;
  const rutaFormulari = id !== null ? `${base}/actuacions/${id}/editar` : `${base}/actuacions/nova`;

  if (!espectacle) {
    return (
      <div className="edita-espectacle">
        <Capcalera entitat={entitat} seccio="Actuació" mostraInvitacions={false} />
        <main className="edita-espectacle__targeta">
          <BotoEnrere to={base} />
          {error ? <p role="alert">No s'ha pogut carregar l'actuació.</p> : <p>Carregant…</p>}
        </main>
      </div>
    );
  }

  const valor: Valor = {
    espectacle,
    original,
    copiaDe,
    esborrany,
    actualitza: (parcial) => setEsborrany((e) => ({ ...e, ...parcial })),
    rutaFormulari,
    rutaPersones: `${rutaFormulari}/persones`,
    rutaEscena: (escenaId) => `${rutaFormulari}/escenes/${escenaId}`,
    rutaSortida: id !== null ? `${base}/actuacions/${id}` : base,
  };

  return (
    <EsborranyContext.Provider value={valor}>
      <Outlet />
    </EsborranyContext.Provider>
  );
}

// Retorna l'esborrany de l'actuació. S'ha de fer servir dins d'EsborranyActuacioLayout.
export function useEsborranyActuacio(): Valor {
  const ctx = useContext(EsborranyContext);
  if (!ctx) throw new Error("useEsborranyActuacio s'ha d'usar dins d'EsborranyActuacioLayout");
  return ctx;
}

// Com useEsborranyActuacio, però retorna null fora de l'esborrany (la pantalla de persones la fa servir
// per saber si s'està editant o només es mira)
export function useEsborranyActuacioOpcional(): Valor | null {
  return useContext(EsborranyContext);
}
