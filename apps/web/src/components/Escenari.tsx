// L'escenari d'una escena: el requadre on hi ha col·locades les persones, amb el públic a baix. Si és
// editable, al costat hi ha la llista de les persones que actuen, que s'arrosseguen de la llista a l'escenari,
// s'hi mouen, i se'n treuen arrossegant-les fora. També es pot fer tot amb el teclat. Si només es mira, només
// hi ha l'escenari. Clicant una persona de l'escenari se selecciona, i al costat surt el panell que hi posi
// qui el fa servir (el seu vestuari) en lloc de la llista. La columna del costat es pot plegar amb la fletxa.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import {
  FITXA_ALT,
  FITXA_AMPLE,
  ESCENARI_MIDA,
  type PersonaActuacioDto,
  type PosicioEscenariDto,
} from "@tfg-vestulari/shared";
import IconaPersona from "./IconaPersona";
import { aCoordenades, dinsMarges, lliure, llocLliure } from "../lib/escenari";
import "./Escenari.css";

type Props = {
  persones: PersonaActuacioDto[];
  posicions: PosicioEscenariDto[];
  editable: boolean;
  onCanvi?: (posicions: PosicioEscenariDto[]) => void;
  // La persona seleccionada (amb la vora blava) i què passa en seleccionar-ne una (null: cap)
  seleccionat?: number | null;
  onSelecciona?: (perfilId: number | null) => void;
  // El que surt al costat de l'escenari mentre hi ha algú seleccionat (en lloc de la llista de persones)
  panell?: ReactNode;
};

// El que es fa mentre s'arrossega una persona. off és on s'ha agafat (respecte de la cantonada de la
// persona), w i h la mida de la persona a la pantalla, i px i py on és el punter ara.
type Arrossegament = {
  perfilId: number;
  origen: "llista" | "escenari";
  offX: number;
  offY: number;
  w: number;
  h: number;
  iniciX: number;
  iniciY: number;
  px: number;
  py: number;
  mogut: boolean;
};

// A partir de quants píxels un clic passa a ser arrossegar
const LLINDAR = 4;
// Quant es mou una persona amb cada fletxa (en vertical, el doble, perquè a la pantalla sigui igual)
const PAS_X = 25;
const PAS_Y = 50;
// La mida de la lletra dels noms, en proporció a l'amplada de la fitxa (la mateixa que fa servir el CSS)
const MIDA_LLETRA = 0.13;

// Les posicions es guarden en coordenades de 0 a 1000; a la pantalla són percentatges de l'escenari
const percentatge = (v: number) => `${v / (ESCENARI_MIDA / 100)}%`;

// Arrossegar es fa amb els esdeveniments del punter (ratolí i dit) escoltats a tota la finestra, com la
// llista d'escenes. En deixar anar dins de l'escenari, la persona s'hi posa si el lloc és lliure (si no,
// torna on era); fora de l'escenari, se'n treu. Un clic (sense arrossegar) a la llista la posa al lloc
// lliure més a prop del centre.
export default function Escenari({ persones, posicions, editable, onCanvi, seleccionat = null, onSelecciona, panell }: Props) {
  const escenariRef = useRef<HTMLDivElement>(null);
  const fitxes = useRef(new Map<number, HTMLButtonElement>());
  const llista = useRef(new Map<number, HTMLButtonElement>());
  const ignoraClic = useRef(false);
  const [arrossegant, setArrossegant] = useState<Arrossegament | null>(null);
  const [anunci, setAnunci] = useState("");
  // La columna del costat (la llista o el panell) plegada: només en queda la fletxa
  const [plegat, setPlegat] = useState(false);
  // Després de posar o treure algú amb el teclat, on s'ha de posar el focus
  const [focus, setFocus] = useState<{ perfilId: number; on: "escenari" | "llista" } | null>(null);

  // Les dades més recents, per als esdeveniments de la finestra mentre s'arrossega
  const actuals = useRef({ posicions, arrossegant });
  actuals.current = { posicions, arrossegant };

  const nomDe = (perfilId: number) => persones.find((p) => p.perfilId === perfilId)?.nom ?? "";
  const visibles = posicions.filter((p) => persones.some((q) => q.perfilId === p.perfilId));

  useEffect(() => {
    if (!focus) return;
    (focus.on === "escenari" ? fitxes : llista).current.get(focus.perfilId)?.focus();
    setFocus(null);
  }, [focus]);

  // Posa (o mou) una persona en un lloc de l'escenari. Si ja hi era, conserva el seu figurí; si és nova,
  // hi arriba sense vestuari.
  function posa(perfilId: number, p: { x: number; y: number }) {
    const actual = actuals.current.posicions.find((q) => q.perfilId === perfilId);
    const altres = actuals.current.posicions.filter((q) => q.perfilId !== perfilId);
    onCanvi?.([...altres, { perfilId, peces: [], descripcio: "", ...actual, ...p }]);
  }

  // Treu una persona de l'escenari (si estava seleccionada, ja no ho està)
  function treu(perfilId: number) {
    onCanvi?.(actuals.current.posicions.filter((q) => q.perfilId !== perfilId));
    if (perfilId === seleccionat) onSelecciona?.(null);
    setAnunci(`${nomDe(perfilId)} ja no és a l'escenari.`);
  }

  // Un clic (o Enter) a una persona de l'escenari la selecciona; el clic que ve després d'arrossegar, no
  function selecciona(perfilId: number) {
    if (ignoraClic.current) return;
    onSelecciona?.(perfilId);
  }

  // On quedaria la persona que s'arrossega si es deixés anar ara (null si el punter és fora de l'escenari)
  function onQuedaria(a: Arrossegament): { x: number; y: number } | null {
    const r = escenariRef.current?.getBoundingClientRect();
    if (!r || a.px < r.left || a.px > r.right || a.py < r.top || a.py > r.bottom) return null;
    return dinsMarges(aCoordenades(a.px - a.offX + a.w / 2, a.py - a.offY + a.h / 2, r));
  }

  // Mentre s'arrossega, el punter s'escolta a tota la finestra. Escape ho cancel·la.
  useEffect(() => {
    if (arrossegant === null) return;
    const mou = (ev: globalThis.PointerEvent) => {
      setArrossegant((a) => {
        if (!a) return a;
        const mogut = a.mogut || Math.hypot(ev.clientX - a.iniciX, ev.clientY - a.iniciY) > LLINDAR;
        return { ...a, px: ev.clientX, py: ev.clientY, mogut };
      });
    };
    const deixaAnar = (ev: globalThis.PointerEvent) => {
      const a = actuals.current.arrossegant;
      setArrossegant(null);
      if (!a) return;
      const final = { ...a, px: ev.clientX, py: ev.clientY };
      const mogut = a.mogut || Math.hypot(ev.clientX - a.iniciX, ev.clientY - a.iniciY) > LLINDAR;
      if (!mogut) return;
      // El clic que ve després de deixar anar no ha de tornar a posar la persona
      ignoraClic.current = true;
      setTimeout(() => (ignoraClic.current = false), 0);

      const nom = nomDe(a.perfilId);
      const p = onQuedaria(final);
      if (!p) {
        if (a.origen === "escenari") treu(a.perfilId);
        return;
      }
      if (!lliure(p, a.perfilId, actuals.current.posicions)) {
        setAnunci(`Aquí ja hi ha algú. ${nom} ha tornat on era.`);
        return;
      }
      posa(a.perfilId, p);
      setAnunci(a.origen === "llista" ? `${nom} és a l'escenari.` : `${nom} s'ha mogut.`);
    };
    const cancela = () => setArrossegant(null);
    const escape = (ev: globalThis.KeyboardEvent) => {
      if (ev.key === "Escape") cancela();
    };
    window.addEventListener("pointermove", mou);
    window.addEventListener("pointerup", deixaAnar);
    window.addEventListener("pointercancel", cancela);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointermove", mou);
      window.removeEventListener("pointerup", deixaAnar);
      window.removeEventListener("pointercancel", cancela);
      window.removeEventListener("keydown", escape);
    };
    // Només cal tornar a escoltar quan comença o acaba un arrossegament
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrossegant === null]);

  // Comença a arrossegar una persona (només amb el botó principal del ratolí, o amb el dit)
  function comenca(e: PointerEvent<HTMLButtonElement>, perfilId: number, origen: Arrossegament["origen"]) {
    const r = escenariRef.current?.getBoundingClientRect();
    if (!editable || e.button !== 0 || !r) return;
    e.preventDefault(); // perquè no se seleccioni text mentre s'arrossega
    const w = (r.width * FITXA_AMPLE) / ESCENARI_MIDA;
    const h = (r.height * FITXA_ALT) / ESCENARI_MIDA;
    const fitxa = e.currentTarget.getBoundingClientRect();
    const [offX, offY] = origen === "escenari" ? [e.clientX - fitxa.left, e.clientY - fitxa.top] : [w / 2, h / 2];
    setArrossegant({
      perfilId,
      origen,
      offX,
      offY,
      w,
      h,
      iniciX: e.clientX,
      iniciY: e.clientY,
      px: e.clientX,
      py: e.clientY,
      mogut: false,
    });
  }

  // Un clic (o Enter) a la llista posa la persona al lloc lliure més a prop del centre
  function posaDesDeLaLlista(perfilId: number) {
    if (ignoraClic.current) return;
    const p = llocLliure(perfilId, posicions);
    if (!p) {
      setAnunci("L'escenari és ple: no hi cap ningú més.");
      return;
    }
    posa(perfilId, p);
    setAnunci(`${nomDe(perfilId)} és a l'escenari.`);
    setFocus({ perfilId, on: "escenari" });
  }

  // Amb el focus a una persona de l'escenari, les fletxes la mouen i Supr (o la tecla d'esborrar) la treu
  function onTecla(e: KeyboardEvent<HTMLButtonElement>, p: PosicioEscenariDto) {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      treu(p.perfilId);
      setFocus({ perfilId: p.perfilId, on: "llista" });
      return;
    }
    const [dx, dy] =
      e.key === "ArrowLeft" ? [-PAS_X, 0]
      : e.key === "ArrowRight" ? [PAS_X, 0]
      : e.key === "ArrowUp" ? [0, -PAS_Y]
      : e.key === "ArrowDown" ? [0, PAS_Y]
      : [0, 0];
    if (dx === 0 && dy === 0) return;
    e.preventDefault();
    const nova = dinsMarges({ x: p.x + dx, y: p.y + dy });
    if (nova.x === p.x && nova.y === p.y) return;
    if (!lliure(nova, p.perfilId, posicions)) {
      setAnunci(`Allà ja hi ha algú: ${nomDe(p.perfilId)} no es pot moure cap aquí.`);
      return;
    }
    posa(p.perfilId, nova);
  }

  // La llista de les persones que actuen (només editant), per posar-les a l'escenari
  function llistaPersones() {
    return (
      <section className="escenari__persones" aria-labelledby="escenari-titol-persones">
        <h2 id="escenari-titol-persones" className="escenari__titol">Persones que hi participen</h2>
        {persones.length === 0 ? (
          <p className="escenari__buit">
            Encara no actua ningú en aquesta actuació. Afegeix-hi persones des de l'actuació.
          </p>
        ) : (
          <ul className="escenari__llista">
            {persones.map((p) => {
              const dalt = posicions.some((q) => q.perfilId === p.perfilId);
              return (
                <li key={p.perfilId}>
                  <button
                    ref={(el) => {
                      if (el) llista.current.set(p.perfilId, el);
                      else llista.current.delete(p.perfilId);
                    }}
                    type="button"
                    className={`escenari__persona${dalt ? " escenari__persona--dalt" : ""}`}
                    disabled={dalt}
                    title={dalt ? "Ja és a l'escenari" : undefined}
                    onPointerDown={(e) => comenca(e, p.perfilId, "llista")}
                    onClick={() => posaDesDeLaLlista(p.perfilId)}
                  >
                    <IconaPersona className="escenari__icona" />
                    <span className="escenari__nom">{p.nom}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  }

  const desti = arrossegant?.mogut ? onQuedaria(arrossegant) : null;
  const seleccionable = editable || onSelecciona !== undefined;
  const ambPanell = seleccionat !== null && panell !== undefined;
  const ambColumna = editable || ambPanell;
  const classeArrel = ambColumna ? (plegat ? " escenari--plegat" : "") : " escenari--lectura";
  const ocupat = arrossegant && desti ? !lliure(desti, arrossegant.perfilId, posicions) : false;

  return (
    <div className={`escenari${classeArrel}`}>
      <div className="escenari__columna">
        <div
          ref={escenariRef}
          className="escenari__taula"
          role="group"
          aria-label="Escenari (el públic és a baix)"
          aria-describedby={editable ? "escenari-ajuda" : undefined}
          onClick={(e) => {
            // Un clic a un lloc buit de l'escenari treu la selecció (el que ve després d'arrossegar, no)
            if (e.target === e.currentTarget && !ignoraClic.current) onSelecciona?.(null);
          }}
        >
          {visibles.map((p) => {
            const estil = {
              left: percentatge(p.x - FITXA_AMPLE / 2),
              top: percentatge(p.y - FITXA_ALT / 2),
              width: percentatge(FITXA_AMPLE),
              height: percentatge(FITXA_ALT),
            };
            const contingut = (
              <>
                <IconaPersona className="escenari__icona" />
                <span className="escenari__nom">{nomDe(p.perfilId)}</span>
              </>
            );
            if (!seleccionable) {
              return (
                <span key={p.perfilId} className="escenari__fitxa" style={estil}>
                  {contingut}
                </span>
              );
            }
            const enMoviment = arrossegant?.mogut && arrossegant.perfilId === p.perfilId;
            const classes = [
              "escenari__fitxa",
              editable ? "escenari__fitxa--mobil" : "escenari__fitxa--clicable",
              enMoviment ? "escenari__fitxa--origen" : "",
              p.perfilId === seleccionat ? "escenari__fitxa--seleccionada" : "",
            ];
            return (
              <button
                key={p.perfilId}
                ref={(el) => {
                  if (el) fitxes.current.set(p.perfilId, el);
                  else fitxes.current.delete(p.perfilId);
                }}
                type="button"
                className={classes.filter(Boolean).join(" ")}
                style={estil}
                aria-pressed={onSelecciona ? p.perfilId === seleccionat : undefined}
                onPointerDown={editable ? (e) => comenca(e, p.perfilId, "escenari") : undefined}
                onKeyDown={editable ? (e) => onTecla(e, p) : undefined}
                onClick={() => selecciona(p.perfilId)}
              >
                {contingut}
              </button>
            );
          })}
        </div>
        <p className="escenari__public" aria-hidden="true">Públic</p>
        {!editable && visibles.length === 0 && (
          <p className="escenari__buit">Encara no hi ha ningú a l'escenari d'aquesta escena.</p>
        )}
      </div>

      {ambColumna && (
        <div className={`escenari__costat${plegat ? " escenari__costat--plegat" : ""}`}>
          <button
            type="button"
            className="escenari__plega"
            aria-expanded={!plegat}
            aria-controls="escenari-costat"
            aria-label={plegat ? "Mostra el panell del costat" : "Amaga el panell del costat"}
            title={plegat ? "Mostra el panell del costat" : "Amaga el panell del costat"}
            onClick={() => setPlegat((p) => !p)}
          >
            <span aria-hidden="true">{plegat ? "◂" : "▸"}</span>
          </button>
          {!plegat && (
            <div id="escenari-costat">
              {ambPanell ? <div className="escenari__panell">{panell}</div> : llistaPersones()}
            </div>
          )}
        </div>
      )}


      {editable && (
        <p id="escenari-ajuda" className="escenari__ajuda">
          Arrossega les persones de la llista a l'escenari, i fora de l'escenari per treure-les. Clica una persona
          de l'escenari per veure i editar el seu vestuari. Amb el teclat, Enter a la llista posa la persona a
          l'escenari, les fletxes la mouen i Supr la treu.
        </p>
      )}
      <p className="escenari__anunci" role="status" aria-live="polite">{anunci}</p>

      {arrossegant?.mogut && (
        <span
          className={`escenari__fitxa escenari__fitxa--fantasma${ocupat ? " escenari__fitxa--ocupat" : ""}`}
          style={{
            left: arrossegant.px - arrossegant.offX,
            top: arrossegant.py - arrossegant.offY,
            width: arrossegant.w,
            height: arrossegant.h,
            // Fora de l'escenari no hi ha la mida del contenidor: la lletra es calcula amb la mida de la fitxa
            fontSize: arrossegant.w * MIDA_LLETRA,
          }}
          aria-hidden="true"
        >
          <IconaPersona className="escenari__icona" />
          <span className="escenari__nom">{nomDe(arrossegant.perfilId)}</span>
        </span>
      )}
    </div>
  );
}
