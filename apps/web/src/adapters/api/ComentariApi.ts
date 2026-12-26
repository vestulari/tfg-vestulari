// Fa les crides API relacionades amb els comentaris del figurí d'una persona en una escena d'una actuació.

import type { ComentariDto } from '@tfg-vestulari/shared'
import { api } from './ApiClient'
import type { ComentariGateway, FiguriRef } from '../interfaces/ComentariGateway'

// Ruta base dels comentaris d'un figurí
const base = (f: FiguriRef) =>
  `/entitats/${f.entitatId}/espectacles/${f.espectacleId}/actuacions/${f.actuacioId}` +
  `/escenes/${f.escenaId}/persones/${f.perfilId}/comentaris`

export const comentariApi: ComentariGateway = {
  llista: (figuri) => api<ComentariDto[]>(base(figuri)),
  crea: (figuri, dades) => api<ComentariDto[]>(base(figuri), { method: 'POST', body: JSON.stringify(dades) }),
  elimina: (figuri, comentariId) => api<ComentariDto[]>(`${base(figuri)}/${comentariId}`, { method: 'DELETE' }),
}
