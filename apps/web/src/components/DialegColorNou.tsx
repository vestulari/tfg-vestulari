// Finestra per afegir un color a la paleta del vestuari sense sortir del formulari d'una peça.
// Té la rodona per triar el to i el nom, com una fila de la pantalla Colors del vestuari.

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { COLOR_NOM_MAX, errorColorNou, type ColorDto } from "@tfg-vestulari/shared";
import { ApiError } from "../adapters/api/ApiClient";
import { vestuariApi } from "../adapters/api/VestuariApi";
import { useActualitzaCatalegs } from "../context/CatalegsContext";
import { useEntitat } from "../context/EntitatContext";
import "./Formulari.css";
import "./Confirmacio.css";
import "./DialegColorNou.css";

type Props = {
  obert: boolean;
  // La paleta actual, per avisar abans d'enviar si el nom ja hi és
  colors: ColorDto[];
  // Es crida amb el color ja guardat
  onAfegit: (color: ColorDto) => void;
  onCancela: () => void;
};

const GRIS = "#808080";

// Desa només aquest color (no la paleta sencera, per no esborrar res que un altre hagi afegit mentrestant)
// i posa la paleta nova als catàlegs de l'entitat, perquè surti a tot arreu.
export default function DialegColorNou({ obert, colors, onAfegit, onCancela }: Props) {
  const entitat = useEntitat();
  const { posaColors } = useActualitzaCatalegs();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [nom, setNom] = useState("");
  const [hex, setHex] = useState(GRIS);
  const [error, setError] = useState<string | null>(null);
  const [enviant, setEnviant] = useState(false);

  // Obre i tanca el <dialog>. Cada cop que s'obre comença de nou, en gris i sense nom.
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (obert && !d.open) {
      setNom("");
      setHex(GRIS);
      setError(null);
      d.showModal();
    }
    if (!obert && d.open) d.close();
  }, [obert]);

  // Valida i guarda el color
  async function envia(e: FormEvent) {
    e.preventDefault();
    const nou = { nom, hex };
    const err = errorColorNou(nou, colors);
    if (err) {
      setError(err);
      return;
    }
    setEnviant(true);
    setError(null);
    try {
      const r = await vestuariApi.afegeixColor(entitat.id, nou);
      posaColors(r.colors);
      onAfegit(r.color);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No s'ha pogut afegir el color.");
    } finally {
      setEnviant(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="confirmacio color-nou"
      aria-labelledby={`${id}-titol`}
      onCancel={(e) => {
        e.preventDefault();
        if (!enviant) onCancela();
      }}
    >
      <form onSubmit={envia} noValidate>
        <h2 id={`${id}-titol`} className="confirmacio__titol">Afegir color</h2>
        <p className="confirmacio__missatge">
          Clica la rodona per triar el to. El color s'afegirà a la paleta del vestuari.
        </p>

        <div className="color-nou__fila">
          <label className="color-nou__mostra" style={{ background: hex }}>
            <input
              type="color"
              value={hex.toLowerCase()}
              onChange={(e) => {
                setHex(e.target.value.toUpperCase());
                setError(null);
              }}
              aria-label="To del color"
            />
          </label>
          <input
            className="formulari__input color-nou__nom"
            type="text"
            autoComplete="off"
            placeholder="Nom del color"
            aria-label="Nom del color"
            value={nom}
            maxLength={COLOR_NOM_MAX}
            autoFocus
            onChange={(e) => {
              setNom(e.target.value);
              setError(null);
            }}
          />
          <span className="color-nou__hex">{hex}</span>
        </div>

        {error && <p className="formulari__error" role="alert">{error}</p>}

        <div className="confirmacio__accions">
          <button
            type="button"
            className="confirmacio__boto confirmacio__boto--cancela"
            onClick={onCancela}
            disabled={enviant}
          >
            Cancel·lar
          </button>
          <button type="submit" className="confirmacio__boto confirmacio__boto--accepta" disabled={enviant}>
            {enviant ? "Un moment…" : "Afegir"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
