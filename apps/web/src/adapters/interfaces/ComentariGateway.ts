// Normalització de les crides a l'API relacionades amb els comentaris del figurí d'una persona en una escena.
// També comprova que el return sigui el tipus esperat.

import type { ComentariDto, ComentariNouDto } from '@tfg-vestulari/shared'

// On és el figurí: la persona d'una escena d'una actuació
export type FiguriRef = { entitatId: number; espectacleId: number; actuacioId: number; escenaId: number; perfilId: number }

export interface ComentariGateway {
  llista(figuri: FiguriRef): Promise<ComentariDto[]>
  // Escriure i eliminar retornen tots els comentaris ja actualitzats
  crea(figuri: FiguriRef, dades: ComentariNouDto): Promise<ComentariDto[]>
  elimina(figuri: FiguriRef, comentariId: number): Promise<ComentariDto[]>
}
