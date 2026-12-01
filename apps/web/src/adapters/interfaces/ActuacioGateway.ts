// Normalització de les crides a l'API relacionades amb les actuacions d'un espectacle.
// També comprova que el return sigui el tipus esperat.

import type { ActuacioDadesDto, ActuacioDetallDto } from '@tfg-vestulari/shared'

export interface ActuacioGateway {
  detall(entitatId: number, espectacleId: number, actuacioId: number): Promise<ActuacioDetallDto>
  // Crear i desar ho fan tot de cop (escenes i persones) i retornen l'actuació ja desada
  crea(entitatId: number, espectacleId: number, dades: ActuacioDadesDto): Promise<ActuacioDetallDto>
  desa(entitatId: number, espectacleId: number, actuacioId: number, dades: ActuacioDadesDto): Promise<ActuacioDetallDto>
  elimina(entitatId: number, espectacleId: number, actuacioId: number): Promise<void>
}
