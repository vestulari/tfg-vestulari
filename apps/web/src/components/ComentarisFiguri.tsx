// Els comentaris del figurí d'una persona en una escena (la pestanya "Comentaris" de sota de l'escenari).
// Com a Instagram: sota de cada comentari hi ha totes les seves respostes en una sola llista, i qualsevol comentari
// es pot respondre (la resposta comença amb "@nom" de qui es respon). Tothom de l'entitat en pot escriure;
// cadascú pot eliminar els seus, i els administradors qualsevol. Es desen a l'instant, no amb el Guardar.
// Mentre la pestanya és oberta, es tornen a demanar cada 30 segons i en tornar a l'aplicació, perquè surtin els
// que escriuen els altres.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { COMENTARI_MAX, errorComentari, type ComentariDto } from "@tfg-vestulari/shared";
import { ApiError } from "../adapters/api/ApiClient";
import { comentariApi } from "../adapters/api/ComentariApi";
import type { FiguriRef } from "../adapters/interfaces/ComentariGateway";
import Confirmacio from "./Confirmacio";
import { dataHora } from "../lib/dates";
import { useRefresc } from "../lib/navegacio";
import "./Formulari.css";
import "./ComentarisFiguri.css";

// Cada quant es tornen a demanar els comentaris mentre es miren
export const REFRESC_COMENTARIS_MS = 30_000;

type Props = {
  figuri: FiguriRef;
  // Cada cop que canvien (en carregar-los, escriure'n o eliminar-ne), quants n'hi ha
  onRecompte: (nombre: number) => void;
};

// Carrega els comentaris en obrir-se, i a sota hi ha el camp per escriure'n un (o respondre'n un)
export default function ComentarisFiguri({ figuri, onRecompte }: Props) {
  const idCamp = useId();
  const camp = useRef<HTMLTextAreaElement>(null);
  const [comentaris, setComentaris] = useState<ComentariDto[] | null>(null);
  const [error, setError] = useState(false);
  const [text, setText] = useState("");
  const [respostaA, setRespostaA] = useState<ComentariDto | null>(null);
  const [enviant, setEnviant] = useState(false);
  const [errorEnvia, setErrorEnvia] = useState<string | null>(null);
  const [perEliminar, setPerEliminar] = useState<ComentariDto | null>(null);
  const [eliminant, setEliminant] = useState(false);
  const [errorElimina, setErrorElimina] = useState<string | null>(null);

  const { entitatId, espectacleId, actuacioId, escenaId, perfilId } = figuri;
  // Si ja hi ha la llista (si falla una recàrrega, es continua veient la que hi havia)
  const teLlista = useRef(false);
  useEffect(() => {
    teLlista.current = comentaris !== null;
  }, [comentaris]);

  // Cada 30 segons (només si l'aplicació es veu) i en tornar-hi, es tornen a demanar
  const refresc = useRefresc();
  const [tic, setTic] = useState(0);
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") setTic((n) => n + 1);
    }, REFRESC_COMENTARIS_MS);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelat = false;
    comentariApi
      .llista({ entitatId, espectacleId, actuacioId, escenaId, perfilId })
      .then((l) => {
        if (cancelat) return;
        setComentaris(l);
        setError(false);
        onRecompte(l.length);
      })
      .catch(() => {
        if (!cancelat && !teLlista.current) setError(true);
      });
    return () => {
      cancelat = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entitatId, espectacleId, actuacioId, escenaId, perfilId, refresc, tic]);

  // Posa la llista nova (la retorna l'API després d'escriure o eliminar) i en diu quants n'hi ha
  function actualitza(llista: ComentariDto[]) {
    setComentaris(llista);
    onRecompte(llista.length);
    // Si s'ha eliminat el comentari que es responia, ja no s'hi respon
    if (respostaA && !llista.some((c) => c.id === respostaA.id)) setRespostaA(null);
  }

  // Comença a respondre un comentari: el camp passa a ser la resposta
  function respon(c: ComentariDto) {
    setRespostaA(c);
    camp.current?.focus();
  }

  // Publica el comentari (o la resposta) i buida el camp
  async function publica(e: FormEvent) {
    e.preventDefault();
    const err = errorComentari(text);
    if (err) {
      setErrorEnvia(err);
      return;
    }
    setEnviant(true);
    setErrorEnvia(null);
    try {
      actualitza(await comentariApi.crea(figuri, { cos: text.trim(), respostaA: respostaA?.id ?? null }));
      setText("");
      setRespostaA(null);
    } catch (e) {
      setErrorEnvia(e instanceof ApiError ? e.message : "No s'ha pogut publicar el comentari.");
    } finally {
      setEnviant(false);
    }
  }

  // Elimina el comentari que s'ha confirmat (amb les seves respostes)
  async function elimina() {
    if (!perEliminar) return;
    setEliminant(true);
    setErrorElimina(null);
    try {
      actualitza(await comentariApi.elimina(figuri, perEliminar.id));
      setPerEliminar(null);
    } catch (e) {
      setErrorElimina(e instanceof ApiError ? e.message : "No s'ha pogut eliminar el comentari.");
    } finally {
      setEliminant(false);
    }
  }

  if (error) return <p role="alert">No s'han pogut carregar els comentaris.</p>;
  if (!comentaris) return <p>Carregant…</p>;

  const perId = new Map(comentaris.map((c) => [c.id, c]));
  // El comentari principal d'on penja un comentari (pujant pels comentaris que responen)
  const principal = (c: ComentariDto): ComentariDto => {
    let actual = c;
    while (actual.respostaA !== null && perId.has(actual.respostaA)) actual = perId.get(actual.respostaA)!;
    return actual;
  };
  // Diu si un comentari respon (directament o no) un altre
  const penjaDe = (c: ComentariDto, id: number): boolean => {
    for (let pare = c.respostaA; pare !== null; pare = perId.get(pare)?.respostaA ?? null) {
      if (pare === id) return true;
    }
    return false;
  };
  const principals = comentaris.filter((c) => c.respostaA === null);
  const respostes = (id: number) => comentaris.filter((c) => c.respostaA !== null && principal(c).id === id);
  const ambRespostes = perEliminar !== null && comentaris.some((c) => penjaDe(c, perEliminar.id));

  return (
    <div className="comentaris">
      {principals.length === 0 ? (
        <p className="comentaris__buit">Encara no hi ha cap comentari.</p>
      ) : (
        <ul className="comentaris__llista">
          {principals.map((c) => (
            <li key={c.id}>
              <Comentari comentari={c} onRespon={() => respon(c)} onElimina={() => setPerEliminar(c)} />
              {respostes(c.id).length > 0 && (
                <ul className="comentaris__llista comentaris__respostes">
                  {respostes(c.id).map((r) => (
                    <li key={r.id}>
                      <Comentari
                        comentari={r}
                        mencio={perId.get(r.respostaA!)?.autor}
                        onRespon={() => respon(r)}
                        onElimina={() => setPerEliminar(r)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      <form className="comentaris__nou" onSubmit={publica} noValidate>
        {respostaA && (
          <p className="comentaris__responent">
            Responent a {respostaA.autor}
            <button type="button" className="comentaris__accio" onClick={() => setRespostaA(null)}>
              Cancel·lar
            </button>
          </p>
        )}
        <label className="comentaris__etiqueta" htmlFor={idCamp}>
          {respostaA ? "La teva resposta" : "Escriu un comentari"}
        </label>
        <textarea
          ref={camp}
          id={idCamp}
          className="formulari__textarea comentaris__camp"
          maxLength={COMENTARI_MAX}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setErrorEnvia(null);
          }}
        />
        {errorEnvia && (
          <p className="formulari__error" role="alert">
            {errorEnvia}
          </p>
        )}
        <button type="submit" className="comentaris__publica" disabled={enviant || text.trim() === ""}>
          {enviant ? "Publicant…" : "Publicar"}
        </button>
      </form>

      <Confirmacio
        obert={perEliminar !== null}
        titol="Vols eliminar el comentari?"
        missatge={
          ambRespostes
            ? "També se n'eliminaran les respostes que se li han fet. Aquesta acció no es pot desfer."
            : "Aquesta acció no es pot desfer."
        }
        textAccepta="Eliminar"
        perillosa
        enviant={eliminant}
        error={errorElimina}
        onAccepta={elimina}
        onCancela={() => {
          setPerEliminar(null);
          setErrorElimina(null);
        }}
      />
    </div>
  );
}

// Un comentari: qui l'ha escrit, quan, el text (si és una resposta, amb "@nom" de qui respon) i els botons
// (respondre i, si es pot, eliminar)
function Comentari({
  comentari: c,
  mencio,
  onRespon,
  onElimina,
}: {
  comentari: ComentariDto;
  mencio?: string;
  onRespon: () => void;
  onElimina: () => void;
}) {
  return (
    <article className="comentaris__comentari" aria-label={`Comentari de ${c.autor}`}>
      <p className="comentaris__cap">
        <strong>{c.autor}</strong> <time dateTime={c.data}>{dataHora(c.data)}</time>
      </p>
      <p className="comentaris__cos">
        {mencio && <span className="comentaris__mencio">@{mencio} </span>}
        {c.cos}
      </p>
      <div className="comentaris__accions">
        <button type="button" className="comentaris__accio" onClick={onRespon}>
          Respondre
        </button>
        {c.pucEliminar && (
          <button type="button" className="comentaris__accio comentaris__accio--perill" onClick={onElimina}>
            Eliminar
          </button>
        )}
      </div>
    </article>
  );
}
