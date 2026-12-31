// Preparació dels tests de les pantalles de la web (s'afegeix a web.ts). Totes les crides a l'API
// són simulades (els adapters retornen el que diu cada test), i també l'usuari, la sessió,
// la compressió d'imatges i la fitxa en PDF. Les dades de prova són a UnitTest/web/pages/ajudes.tsx.

import { beforeEach, vi } from 'vitest'
import { actuacioApi } from '@web/adapters/api/ActuacioApi'
import { comentariApi } from '@web/adapters/api/ComentariApi'
import { entitatApi } from '@web/adapters/api/EntitatApi'
import { espectacleApi } from '@web/adapters/api/EspectacleApi'
import { perfilApi } from '@web/adapters/api/PerfilApi'
import { vestuariApi } from '@web/adapters/api/VestuariApi'
import { useUsuari } from '@web/auth/UsuariProvider'
import { useAuth, useTancaSessio } from '@web/auth/AuthProvider'
import { USUARI, entitatDe } from '../web/pages/ajudes'

vi.mock('@web/adapters/api/ActuacioApi')
vi.mock('@web/adapters/api/ComentariApi')
vi.mock('@web/adapters/api/EntitatApi')
vi.mock('@web/adapters/api/EspectacleApi')
vi.mock('@web/adapters/api/InvitacioAPI')
vi.mock('@web/adapters/api/PerfilApi')
vi.mock('@web/adapters/api/UsuariApi')
vi.mock('@web/adapters/api/VestuariApi')
vi.mock('@web/auth/CanviaContrasenya')
vi.mock('@web/lib/imatges')
vi.mock('@web/lib/fitxaTecnica')
vi.mock('@web/lib/fitxaActuacio')
vi.mock('@web/auth/UsuariProvider', () => ({ useUsuari: vi.fn() }))
vi.mock('@web/auth/AuthProvider', () => ({ useAuth: vi.fn(), useTancaSessio: vi.fn() }))

// Per defecte: l'usuari ha entrat, és administrador de l'entitat 1 i els catàlegs (i l'inventari) són buits
beforeEach(() => {
  vi.mocked(useUsuari).mockReturnValue({ usuari: USUARI, error: false, recarrega: vi.fn(), estableix: vi.fn() })
  vi.mocked(useAuth).mockReturnValue({ user: { email: USUARI.email }, session: {}, loading: false, signOut: vi.fn() } as never)
  vi.mocked(useTancaSessio).mockReturnValue(vi.fn())
  vi.mocked(entitatApi.detall).mockResolvedValue(entitatDe())
  vi.mocked(entitatApi.plantilla).mockResolvedValue([])
  vi.mocked(vestuariApi.tipus).mockResolvedValue([])
  vi.mocked(vestuariApi.colors).mockResolvedValue([])
  vi.mocked(vestuariApi.peces).mockResolvedValue([])
  vi.mocked(comentariApi.llista).mockResolvedValue([])
  // Els detalls sempre es tornen a demanar, encara que la pantalla anterior els hagi passat. Per defecte la
  // resposta no arriba mai, i així es veu el que s'ha passat (cada test diu què respon l'API quan li cal)
  const maiNoArriba = () => new Promise<never>(() => {})
  vi.mocked(actuacioApi.detall).mockImplementation(maiNoArriba)
  vi.mocked(espectacleApi.detall).mockImplementation(maiNoArriba)
  vi.mocked(vestuariApi.peca).mockImplementation(maiNoArriba)
  vi.mocked(perfilApi.detall).mockImplementation(maiNoArriba)
  // La càmera: sense pantalla tàctil i sense webcam (TriaImatge obre directament la galeria)
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false })))
  URL.createObjectURL = vi.fn(() => 'blob:previsualitzacio')
  URL.revokeObjectURL = vi.fn()
})
