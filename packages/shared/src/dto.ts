// Tipus de les dades que viatgen entre el frontend i l'API (DTO).

// A què pertany una imatge. Cada tipus es comprimeix d'una manera (IMATGE_PERFILS)
export type TipusImatge = 'usuari' | 'entitat' | 'vestuari'

// imatgeUrl és una URL temporal (signada) per veure la foto, o null si no en té
export type UsuariDto = {
  id: string
  nom: string
  imatgeUrl: string | null
  email: string | null
  invitacionsPendents: number
}

// imatgeUrl és una URL temporal (signada) per veure la imatge, o null si l'entitat no en té
export type EntitatResumDto = {
  id: number
  nom: string
  imatgeUrl: string | null
}

// Una entitat vista per un dels seus membres, amb el perfil que hi té i els seus permisos
export type EntitatDetallDto = {
  id: number
  nom: string
  imatgeUrl: string | null
  descripcio: string | null
  anyCreacio: number
  mesCreacio: number | null
  diaCreacio: number | null
  perfil: {
    id: number
    nom: string
    esAdministrador: boolean
    esInterpret: boolean
    esCreador: boolean
  }
}

// ---------- Configuració d'una entitat ----------
// Les dades de l'entitat que un administrador pot canviar
export type EntitatEditadaDto = {
  nom: string
  descripcio: string
  anyCreacio: number
  mesCreacio: number | null
  diaCreacio: number | null
}

// Un administrador de l'entitat, a qui el creador pot passar el rol
export type AdministradorDto = {
  perfilId: number
  perfilNom: string
  usuariNom: string
}

// Resposta d'acceptar o rebutjar una invitació. entitatId només hi és en acceptar-la.
// invitacionsPendents és el comptador nou, perquè el frontend no hagi de tornar a demanar l'usuari.
export type InvitacioRespostaDto = { entitatId?: number; invitacionsPendents: number }

export type InvitacioResumDto = {
  id: number
  entitatId: number
  entitatNom: string
  entitatImatgeUrl: string | null
  oberta: boolean
}

export type InvitacioDetallDto = InvitacioResumDto & {
  entitatDescripcio: string | null
}


// ---------- Creació d'una entitat ----------
export type TipusAtribut = 'string' | 'integer'
export type Genere = 'masculi' | 'femeni' | 'altres'

export type AtributNouDto = { nom: string; tipus: TipusAtribut }
export type ValorAtributDto = { atribut: string; valor: string }

// Perfil del creador. L'API sempre el fa administrador.
export type PerfilNouDto = {
  nom: string
  edat: number
  genere: Genere
  esInterpret: boolean
  valors: ValorAtributDto[]
}

export type EntitatNovaDto = {
  nom: string
  descripcio: string
  anyCreacio: number
  mesCreacio: number | null
  diaCreacio: number | null
  atributs: AtributNouDto[]
  perfil: PerfilNouDto
}

// Resposta de crear una entitat. avis diu que l'entitat s'ha creat però la imatge no s'ha pogut pujar.
export type EntitatCreadaDto = { id: number; avis?: string }

// Una resposta que, a més de l'objecte desat, pot portar un avís (per exemple, si la imatge no s'ha pogut pujar)
export type AmbAvis<T> = T & { avis?: string }

// ---------- Plantilla de perfil ----------
// Un atribut de la plantilla d'una entitat, tal com està guardat
export type AtributDto = { id: number; nom: string; tipus: TipusAtribut }

// Un atribut quan es desa la plantilla: sense id si és nou
export type AtributPlantillaDto = { id: number | null; nom: string; tipus: TipusAtribut }

export type PlantillaDto = { atributs: AtributPlantillaDto[] }

// ---------- Perfils ----------
// Un perfil a la llista d'intèrprets
export type PerfilResumDto = {
  id: number
  nom: string
  esAdministrador: boolean
  esInterpret: boolean
}

// El valor d'un atribut de la plantilla en un perfil
export type ValorPerfilDto = { atributId: number; valor: string }

// Tot el que es veu d'un perfil. Els perfils antics poden no tenir edat ni gènere.
export type PerfilDetallDto = PerfilResumDto & {
  edat: number | null
  genere: Genere | null
  // El perfil és el de l'usuari creador de l'entitat
  esCreador: boolean
  // El perfil és el de l'usuari que el mira
  esMeu: boolean
  valors: ValorPerfilDto[]
  // Correu de l'usuari que té el perfil, si en té
  compartitAmb: string | null
  // Invitació enviada que encara no s'ha respost
  invitacio: { id: number; email: string } | null
}

// Les dades d'un perfil quan es crea o s'edita
export type PerfilDadesDto = {
  nom: string
  edat: number
  genere: Genere
  esAdministrador: boolean
  esInterpret: boolean
  valors: ValorPerfilDto[]
}

// Resposta de compartir un perfil: si el correu té compte, s'envia la invitació.
// Si s'ha enviat, porta el perfil actualitzat (així no s'ha de tornar a demanar).
export type ComparticioDto = { enviada: boolean; missatge: string; perfil?: PerfilDetallDto }
// ---------- Vestuari ----------
// Tipus que pot tenir un atribut d'un tipus de peça (els de perfil, més el color)
export type TipusAtributPeca = 'string' | 'integer' | 'color'

// Un tipus de peça a la llista (Camisa, Samarreta...)
export type TipusPecaResumDto = { id: number; nom: string }

// Un atribut d'un tipus de peça, tal com està guardat
export type AtributPecaDto = { id: number; nom: string; tipus: TipusAtributPeca }

// Un tipus de peça amb tots els seus atributs, per ordre de creació
export type TipusPecaDto = TipusPecaResumDto & { atributs: AtributPecaDto[] }

// Un tipus de peça quan es crea o es desa: els atributs nous van sense id
export type TipusPecaDadesDto = {
  nom: string
  atributs: { id: number | null; nom: string; tipus: TipusAtributPeca }[]
}

// Un color de la paleta del vestuari de l'entitat. hex és #RRGGBB en majúscules.
export type ColorDto = { id: number; nom: string; hex: string }

// Un color quan es desa la paleta: sense id si és nou
export type ColorDadesDto = { id: number | null; nom: string; hex: string }

// Resposta d'afegir un sol color: el color nou i la paleta sencera ja actualitzada
export type ColorAfegitDto = { color: ColorDto; colors: ColorDto[] }

// Una peça de roba a l'inventari. imatgeUrl és una URL temporal, o null si no té foto.
export type PecaResumDto = { id: number; nom: string; tipusId: number; imatgeUrl: string | null }

// El valor d'un atribut del tipus de peça en una peça. Als atributs de color és l'id del color.
export type ValorPecaDto = { atributId: number; valor: string }

// Tot el que es veu d'una peça. creadaPer és el nom del perfil que la va crear (si encara existeix).
export type PecaDetallDto = PecaResumDto & {
  descripcio: string | null
  tipusNom: string
  creadaPer: string | null
  valors: ValorPecaDto[]
}

// Les dades d'una peça quan es crea o s'edita. En editar-la, el tipus no pot canviar.
export type PecaDadesDto = {
  nom: string
  descripcio: string
  tipusId: number
  valors: ValorPecaDto[]
}

// ---------- Espectacles ----------
// Un espectacle a la llista (només se'n mostra l'any d'estrena)
export type EspectacleResumDto = { id: number; nom: string; anyEstrena: number }

// Una escena d'un espectacle. Les escenes sempre van en l'ordre de l'espectacle.
export type EscenaDto = { id: number; nom: string }

// Una actuació d'un espectacle. data és AAAA-MM-DD.
export type ActuacioResumDto = { id: number; nom: string; data: string }

// Tot el que es veu d'un espectacle. De la data d'estrena, només l'any és obligatori.
export type EspectacleDetallDto = EspectacleResumDto & {
  mesEstrena: number | null
  diaEstrena: number | null
  descripcio: string | null
  escenes: EscenaDto[]
  actuacions: ActuacioResumDto[]
}

// Les dades d'un espectacle quan es crea o es desa. Les escenes van en l'ordre que han de tenir,
// i les noves, sense id.
export type EspectacleDadesDto = {
  nom: string
  descripcio: string
  anyEstrena: number
  mesEstrena: number | null
  diaEstrena: number | null
  escenes: { id: number | null; nom: string }[]
}

// ---------- Actuacions ----------
// On és una persona a l'escenari d'una escena (x i y són el centre, de 0 a 1000 sobre l'amplada i l'alçada),
// i el seu figurí en aquella escena: les peces de roba que porta (ids) i una descripció (buida si no en té)
export type PosicioEscenariDto = { perfilId: number; x: number; y: number; peces: number[]; descripcio: string }

// Una posició tal com es veu al detall de l'actuació: també diu quants comentaris té el figurí
export type PosicioEscenaDetallDto = PosicioEscenariDto & { comentaris: number }

// Una escena que es fa en una actuació, amb on és cadascuna de les persones que hi ha a l'escenari
export type ActuacioEscenaDto = { escenaId: number; nom: string; posicions: PosicioEscenaDetallDto[] }

// Una escena quan es crea o es desa una actuació: totes les posicions de l'escenari (qui no hi és, se'n treu)
export type ActuacioEscenaDadesDto = { escenaId: number; posicions: PosicioEscenariDto[] }

// Una persona que actua en una actuació (sempre un perfil intèrpret de l'entitat)
export type PersonaActuacioDto = { perfilId: number; nom: string }

// Tot el que es veu d'una actuació: les escenes van en l'ordre de l'espectacle, i les persones pel nom
export type ActuacioDetallDto = {
  id: number
  espectacleId: number
  espectacleNom: string
  nom: string
  data: string
  escenes: ActuacioEscenaDto[]
  persones: PersonaActuacioDto[]
}

// Les dades d'una actuació quan es crea o es desa: les escenes (amb l'escenari i els figurins de cadascuna) i
// els ids dels perfils. copiaDe és l'actuació d'on s'ha copiat (en crear-ne una a partir d'una altra): les
// posicions i els figurins ja arriben copiats a les escenes, i només es comprova que sigui del mateix espectacle.
export type ActuacioDadesDto = {
  nom: string
  data: string
  escenes: ActuacioEscenaDadesDto[]
  persones: number[]
  copiaDe: number | null
}


// ---------- Comentaris dels figurins ----------
// Un comentari del figurí d'una persona en una escena. respostaA és el comentari que respon (que també pot ser
// una resposta). data és el moment en què es va escriure (ISO). pucEliminar diu si qui ho mira el pot eliminar
// (és seu o és administrador).
export type ComentariDto = {
  id: number
  perfilId: number
  autor: string
  cos: string
  data: string
  respostaA: number | null
  pucEliminar: boolean
}

// Un comentari nou: el text i, si és una resposta, a quin comentari respon
export type ComentariNouDto = { cos: string; respostaA: number | null }
