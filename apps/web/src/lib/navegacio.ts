// Per passar dades d'una pantalla a la següent en navegar (per exemple, el detall d'un perfil passa el perfil a la
// pantalla d'editar-lo), i per saber quan s'han de tornar a demanar a l'API (en tornar a l'aplicació).

import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

// Retorna l'objecte que la pantalla anterior ha passat amb aquesta clau, si és el que toca (mateix id).
// Si no n'hi ha (per exemple, en entrar-hi per un enllaç), retorna null. Compte: el navegador el guarda a
// l'historial i, en recarregar o tornar enrere, torna el mateix objecte encara que hagi canviat. Per això les
// pantalles de detall només el fan servir per mostrar alguna cosa de seguida, i sempre demanen el de l'API.
export function useDadaPassada<T extends { id: number }>(clau: string, id: number): T | null {
  const location = useLocation();
  const dada = (location.state as Record<string, unknown> | null)?.[clau] as T | undefined;
  return dada && dada.id === id ? dada : null;
}

// Un número que augmenta cada cop que es torna a l'aplicació (la pestanya o l'app tornen a ser visibles). Les
// pantalles el posen a les dependències de l'efecte que demana les dades, i així es tornen a demanar i es veu
// el que hagin canviat els altres mentrestant.
export function useRefresc(): number {
  const [refresc, setRefresc] = useState(0);
  useEffect(() => {
    const enTornar = () => {
      if (document.visibilityState === "visible") setRefresc((n) => n + 1);
    };
    document.addEventListener("visibilitychange", enTornar);
    return () => document.removeEventListener("visibilitychange", enTornar);
  }, []);
  return refresc;
}
