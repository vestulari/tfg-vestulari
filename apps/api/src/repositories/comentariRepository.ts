// Crides SQL als comentaris del figurí d'una persona en una escena d'una actuació (comentaris, que pengen de
// figuris). Una persona s'identifica per la seva fila a l'escenari (actua_a): si encara no té figurí, se li crea
// en escriure-li el primer comentari.

import type { ComentariDto, ComentariNouDto } from '@tfg-vestulari/shared'
import type { Sql } from '../lib/db'

type Fila = { id: number; perfil_id: number; autor: string; cos: string; data: string; resposta_a: number | null }

// Retorna la fila de l'escenari (actua_a) de la persona en aquella escena de l'actuació, si l'actuació és de
// l'espectacle i l'espectacle és de l'entitat. Si la persona no hi surt, retorna null.
export async function actuaA(
  sql: Sql,
  entitatId: number,
  espectacleId: number,
  actuacioId: number,
  escenaId: number,
  perfilId: number
): Promise<number | null> {
  const [r] = await sql<{ id: number }[]>`
    select aa.id
    from public.actua_a aa
    join public.representacions r on r.id = aa.representacio_id
    join public.actuacions a on a.id = r.actuacio_id
    join public.espectacles e on e.id = a.espectacle_id
    where e.entitat_id = ${entitatId}
      and a.espectacle_id = ${espectacleId}
      and a.id = ${actuacioId}
      and r.escena_id = ${escenaId}
      and aa.interpret_id = ${perfilId}
  `
  return r ? r.id : null
}

// Retorna tots els comentaris del figurí, del més antic al més nou. Qui els mira pot eliminar els seus, i els
// administradors qualsevol.
export async function llista(
  sql: Sql,
  actuaAId: number,
  lector: { perfilId: number; esAdministrador: boolean }
): Promise<ComentariDto[]> {
  const files = await sql<Fila[]>`
    select c.id, c.perfil_id, p.nom as autor, c.cos, c.data, c.resposta_a
    from public.comentaris c
    join public.figuris f on f.id = c.figuri_id
    join public.perfils p on p.id = c.perfil_id
    where f.actua_a_id = ${actuaAId}
    order by c.data, c.id
  `
  return files.map((f) => ({
    id: f.id,
    perfilId: f.perfil_id,
    autor: f.autor,
    cos: f.cos,
    data: new Date(f.data).toISOString(),
    respostaA: f.resposta_a,
    pucEliminar: lector.esAdministrador || f.perfil_id === lector.perfilId,
  }))
}

// Escriu un comentari al figurí (el crea si encara no en té). Una resposta ha de respondre un comentari del
// mateix figurí (també pot ser una altra resposta). Retorna false si la resposta no és vàlida.
export function crea(sql: Sql, actuaAId: number, perfilId: number, dades: ComentariNouDto): Promise<boolean> {
  return sql.begin(async (tx) => {
    // Si ja hi era, el "do update" no canvia res però fa que en retorni l'id
    const [f] = await tx<{ id: number }[]>`
      insert into public.figuris (actua_a_id)
      values (${actuaAId})
      on conflict (actua_a_id) do update set actua_a_id = excluded.actua_a_id
      returning id
    `
    if (dades.respostaA !== null) {
      const [pare] = await tx`
        select 1 from public.comentaris
        where id = ${dades.respostaA} and figuri_id = ${f.id}
      `
      if (!pare) return false
    }
    await tx`
      insert into public.comentaris (figuri_id, perfil_id, resposta_a, cos)
      values (${f.id}, ${perfilId}, ${dades.respostaA}, ${dades.cos})
    `
    return true
  })
}

// Diu de qui és un comentari del figurí (el seu perfil), o null si no és d'aquest figurí
export async function autor(sql: Sql, actuaAId: number, comentariId: number): Promise<number | null> {
  const [r] = await sql<{ perfil_id: number }[]>`
    select c.perfil_id
    from public.comentaris c
    join public.figuris f on f.id = c.figuri_id
    where c.id = ${comentariId} and f.actua_a_id = ${actuaAId}
  `
  return r ? r.perfil_id : null
}

// Elimina un comentari (i les seves respostes, en cascada)
export async function elimina(sql: Sql, comentariId: number): Promise<void> {
  await sql`delete from public.comentaris where id = ${comentariId}`
}
