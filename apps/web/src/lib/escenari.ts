// Càlculs de l'escenari d'una escena al navegador: passar del punter a coordenades, mantenir la persona
// dins de l'escenari i trobar un lloc lliure. Les regles (mides i solapaments) són les de shared.

import {
  ESCENARI_MIDA,
  FITXA_ALT,
  FITXA_AMPLE,
  X_MAX,
  X_MIN,
  Y_MAX,
  Y_MIN,
  esSolapen,
  type PosicioEscenariDto,
} from "@tfg-vestulari/shared";

type Punt = { x: number; y: number };
// El que cal d'una persona a l'escenari per saber on és
type Lloc = Pick<PosicioEscenariDto, "perfilId" | "x" | "y">;

// Ajusta una posició perquè la persona quedi sencera dins de l'escenari, i en nombres enters
export function dinsMarges(p: Punt): Punt {
  return {
    x: Math.round(Math.min(Math.max(p.x, X_MIN), X_MAX)),
    y: Math.round(Math.min(Math.max(p.y, Y_MIN), Y_MAX)),
  };
}

// Passa un punt de la pantalla (en píxels) a coordenades de l'escenari, amb el rectangle de l'escenari
export function aCoordenades(px: number, py: number, escenari: DOMRect): Punt {
  return {
    x: ((px - escenari.left) / escenari.width) * ESCENARI_MIDA,
    y: ((py - escenari.top) / escenari.height) * ESCENARI_MIDA,
  };
}

// Diu si una persona es pot posar en un lloc sense trepitjar ningú (sense comptar-se a ella mateixa)
export function lliure(p: Punt, perfilId: number, posicions: Lloc[]): boolean {
  return !posicions.some((q) => q.perfilId !== perfilId && esSolapen(p, q));
}

// Busca el lloc lliure més a prop del centre de l'escenari, en una graella de la mida de les persones.
// Retorna null si l'escenari ja és ple.
export function llocLliure(perfilId: number, posicions: Lloc[]): Punt | null {
  const candidats: Punt[] = [];
  for (let y = Y_MIN; y <= Y_MAX; y += FITXA_ALT) {
    for (let x = X_MIN; x <= X_MAX; x += FITXA_AMPLE) candidats.push({ x, y });
  }
  const centre = ESCENARI_MIDA / 2;
  // La distància es compta en proporció a la mida de les persones (l'escenari és el doble d'ample)
  const distancia = (p: Punt) => ((p.x - centre) / FITXA_AMPLE) ** 2 + ((p.y - centre) / FITXA_ALT) ** 2;
  candidats.sort((a, b) => distancia(a) - distancia(b));
  return candidats.find((p) => lliure(p, perfilId, posicions)) ?? null;
}
