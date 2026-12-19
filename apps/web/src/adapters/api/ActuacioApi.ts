// Fa les crides API relacionades amb les actuacions d'un espectacle.

import type { ActuacioDetallDto } from '@tfg-vestulari/shared'
import { api } from './ApiClient'
import type { ActuacioGateway } from '../interfaces/ActuacioGateway'

// Ruta base de les actuacions d'un espectacle
const base = (entitatId: number, espectacleId: number) =>
  `/entitats/${entitatId}/espectacles/${espectacleId}/actuacions`

export const actuacioApi: ActuacioGateway = {
  detall: (entitatId, espectacleId, actuacioId) =>
    api<ActuacioDetallDto>(`${base(entitatId, espectacleId)}/${actuacioId}`),
  crea: (entitatId, espectacleId, dades) =>
    api<ActuacioDetallDto>(base(entitatId, espectacleId), { method: 'POST', body: JSON.stringify(dades) }),
  desa: (entitatId, espectacleId, actuacioId, dades) =>
    api<ActuacioDetallDto>(`${base(entitatId, espectacleId)}/${actuacioId}`, {
      method: 'PUT',
      body: JSON.stringify(dades),
    }),
  elimina: (entitatId, espectacleId, actuacioId) =>
    api<void>(`${base(entitatId, espectacleId)}/${actuacioId}`, { method: 'DELETE' }),
}
