// Crides SQL a les actuacions d'un espectacle: les escenes que s'hi fan (representacions), les persones
// que hi actuen, on és cadascuna a l'escenari de cada escena (actua_a) i el seu figurí en aquella escena
// (figuris i figuri_peces). Tot es desa amb l'actuació.

import type { ActuacioDadesDto, ActuacioDetallDto, PosicioEscenaDetallDto, PosicioEscenariDto } from '@tfg-vestulari/shared'
import type { TransactionSql } from 'postgres'
import type { Sql } from '../lib/db'

type Tx = TransactionSql<{}>

// Retorna una actuació amb les escenes (en l'ordre de l'espectacle, i on és cadascú a l'escenari amb el seu figurí
// i quants comentaris té) i les persones que hi actuen. Retorna null si l'actuació no és d'aquest espectacle.
export async function detall(sql: Sql, espectacleId: number, id: number): Promise<ActuacioDetallDto | null> {
  const [a] = await sql<{ id: number; nom: string; data: string; espectacle_nom: string }[]>`
    select a.id, a.nom, to_char(a.data, 'YYYY-MM-DD') as data, e.nom as espectacle_nom
    from public.actuacions a
    join public.espectacles e on e.id = a.espectacle_id
    where a.id = ${id} and a.espectacle_id = ${espectacleId}
  `
  if (!a) return null

  const [escenes, persones] = await Promise.all([
    sql<{ escena_id: number; nom: string; posicions: PosicioEscenaDetallDto[] }[]>`
      select r.escena_id,
             e.nom,
             coalesce(json_agg(json_build_object(
                        'perfilId', aa.interpret_id,
                        'x', aa.posicio_x,
                        'y', aa.posicio_y,
                        'peces', coalesce((select array_agg(fp.peca_id order by fp.peca_id)
                                           from public.figuri_peces fp
                                           where fp.figuri_id = f.id), '{}'),
                        'descripcio', coalesce(f.descripcio, ''),
                        'comentaris', (select count(*)::int
                                       from public.comentaris c
                                       where c.figuri_id = f.id)
                      ) order by aa.interpret_id)
                      filter (where aa.id is not null), '[]') as posicions
      from public.representacions r
      join public.escenes e on e.id = r.escena_id
      left join public.actua_a aa on aa.representacio_id = r.id
      left join public.figuris f on f.actua_a_id = aa.id
      where r.actuacio_id = ${id}
      group by r.escena_id, e.nom, e.ordre
      order by e.ordre
    `,
    sql<{ perfil_id: number; nom: string }[]>`
      select p.id as perfil_id, p.nom
      from public.actuacio_interprets ai
      join public.perfils p on p.id = ai.interpret_id
      where ai.actuacio_id = ${id}
      order by p.nom
    `,
  ])

  return {
    id: a.id,
    espectacleId,
    espectacleNom: a.espectacle_nom,
    nom: a.nom,
    data: a.data,
    escenes: escenes.map((e) => ({ escenaId: e.escena_id, nom: e.nom, posicions: e.posicions })),
    persones: persones.map((p) => ({ perfilId: p.perfil_id, nom: p.nom })),
  }
}

// Posa el figurí d'una persona a l'escenari: si no porta cap peça ni té descripció, no en té (s'esborra, tret
// que tingui comentaris, i llavors només es buida); si no, es crea o es canvia, i se li posen les peces (les que
// ja hi eren es mantenen)
async function desaFiguri(tx: Tx, actuaAId: number, p: PosicioEscenariDto) {
  if (p.peces.length === 0 && p.descripcio === '') {
    await tx`
      delete from public.figuris f
      where f.actua_a_id = ${actuaAId}
        and not exists (select 1 from public.comentaris c where c.figuri_id = f.id)
    `
    // Si té comentaris no s'esborra: només es buida
    const [buidat] = await tx<{ id: number }[]>`
      update public.figuris set descripcio = null where actua_a_id = ${actuaAId} returning id
    `
    if (buidat) await tx`delete from public.figuri_peces where figuri_id = ${buidat.id}`
    return
  }
  const [f] = await tx<{ id: number }[]>`
    insert into public.figuris (actua_a_id, descripcio)
    values (${actuaAId}, ${p.descripcio || null})
    on conflict (actua_a_id) do update set descripcio = excluded.descripcio
    returning id
  `
  await tx`
    delete from public.figuri_peces
    where figuri_id = ${f.id} and not (peca_id = any(${p.peces}::int[]))
  `
  for (const pecaId of p.peces) {
    await tx`
      insert into public.figuri_peces (figuri_id, peca_id)
      values (${f.id}, ${pecaId})
      on conflict do nothing
    `
  }
}

// Posa l'escenari d'una representació tal com diuen les posicions. Qui ja hi era només canvia de lloc
// (manté la fila), qui és nou s'hi afegeix, i qui no hi és se'n treu (amb el figurí, en cascada).
// Després es desa el figurí de cadascú.
async function desaPosicions(tx: Tx, representacioId: number, posicions: PosicioEscenariDto[]) {
  await tx`
    delete from public.actua_a
    where representacio_id = ${representacioId}
      and not (interpret_id = any(${posicions.map((p) => p.perfilId)}::int[]))
  `
  for (const p of posicions) {
    const [aa] = await tx<{ id: number }[]>`
      insert into public.actua_a (representacio_id, interpret_id, posicio_x, posicio_y)
      values (${representacioId}, ${p.perfilId}, ${p.x}, ${p.y})
      on conflict (representacio_id, interpret_id)
      do update set posicio_x = excluded.posicio_x, posicio_y = excluded.posicio_y
      returning id
    `
    await desaFiguri(tx, aa.id, p)
  }
}

// Posa les persones i les escenes (representacions, amb l'escenari de cadascuna) d'una actuació tal com diuen
// les dades. Les escenes que es treuen s'esborren amb les posicions i els figurins (en cascada).
async function desaEscenesIPersones(tx: Tx, id: number, d: ActuacioDadesDto) {
  await tx`
    delete from public.actuacio_interprets
    where actuacio_id = ${id} and not (interpret_id = any(${d.persones}::int[]))
  `
  for (const perfilId of d.persones) {
    await tx`
      insert into public.actuacio_interprets (actuacio_id, interpret_id)
      values (${id}, ${perfilId})
      on conflict do nothing
    `
  }

  await tx`
    delete from public.representacions
    where actuacio_id = ${id} and not (escena_id = any(${d.escenes.map((e) => e.escenaId)}::int[]))
  `
  for (const escena of d.escenes) {
    // Si ja hi era, el "do update" no canvia res però fa que en retorni l'id
    const [r] = await tx<{ id: number }[]>`
      insert into public.representacions (actuacio_id, escena_id)
      values (${id}, ${escena.escenaId})
      on conflict (actuacio_id, escena_id) do update set escena_id = excluded.escena_id
      returning id
    `
    await desaPosicions(tx, r.id, escena.posicions)
  }
}

// Diu si una actuació és d'aquest espectacle (només es pot crear una actuació copiant-ne una del mateix)
export async function esDeLEspectacle(sql: Sql, espectacleId: number, id: number): Promise<boolean> {
  const rows = await sql`select 1 from public.actuacions where id = ${id} and espectacle_id = ${espectacleId}`
  return rows.length > 0
}

// Crea una actuació amb les escenes (amb l'escenari i els figurins) i les persones, tot en una transacció.
// Retorna l'id nou.
export function crea(sql: Sql, espectacleId: number, d: ActuacioDadesDto): Promise<number> {
  return sql.begin(async (tx) => {
    const [a] = await tx<{ id: number }[]>`
      insert into public.actuacions (espectacle_id, nom, data)
      values (${espectacleId}, ${d.nom}, ${d.data})
      returning id
    `
    await desaEscenesIPersones(tx, a.id, d)
    return a.id
  })
}

// Desa una actuació sencera (nom, data, escenes amb l'escenari i els figurins, i persones) en una transacció.
// Retorna false si l'actuació no és d'aquest espectacle.
export function desa(sql: Sql, espectacleId: number, id: number, d: ActuacioDadesDto): Promise<boolean> {
  return sql.begin(async (tx) => {
    const fets = await tx`
      update public.actuacions
      set nom = ${d.nom}, data = ${d.data}
      where id = ${id} and espectacle_id = ${espectacleId}
      returning id
    `
    if (fets.length === 0) return false
    await desaEscenesIPersones(tx, id, d)
    return true
  })
}

// Elimina una actuació, amb les escenes, les persones, les posicions i els figurins (en cascada).
// Retorna false si no és d'aquest espectacle.
export async function elimina(sql: Sql, espectacleId: number, id: number): Promise<boolean> {
  const rows = await sql`
    delete from public.actuacions where id = ${id} and espectacle_id = ${espectacleId} returning id
  `
  return rows.length > 0
}
