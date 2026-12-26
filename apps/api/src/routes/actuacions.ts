// API REST de les actuacions d'un espectacle (/entitats/:id/espectacles/:espectacleId/actuacions).
// Es munta dins d'espectacles.ts. Tothom les pot mirar; crear, desar i eliminar només ho poden fer
// els administradors. Hi pengen els comentaris dels figurins (comentaris.ts).

import { Hono, type Context } from 'hono'
import { primerDiaEstrena, validaActuacio, type EspectacleDetallDto } from '@tfg-vestulari/shared'
import type { Env } from '../types'
import { nomesAdmin } from '../middleware/entitat'
import { llegeixCos, llegeixId } from '../lib/params'
import { comentaris } from './comentaris'
import * as actuacioRepo from '../repositories/actuacioRepository'
import * as espectacleRepo from '../repositories/espectacleRepository'
import * as pecaRepo from '../repositories/pecaRepository'
import * as perfilRepo from '../repositories/perfilRepository'

export const actuacions = new Hono<Env>()

// Els comentaris del figurí de cada persona a cada escena
actuacions.route('/:actuacioId/escenes/:escenaId/persones/:perfilId/comentaris', comentaris)

const NO_TROBADA = 'Aquesta actuació no existeix.'
const ESPECTACLE_NO_TROBAT = 'Aquest espectacle no existeix.'

// Carrega l'espectacle de la URL (si és de l'entitat), o null
async function espectacle(c: Context<Env>): Promise<EspectacleDetallDto | null> {
  const id = llegeixId(c.req.param('espectacleId') ?? '')
  return id === null ? null : espectacleRepo.detall(c.get('sql'), c.get('entitat').id, id)
}

// Llegeix l'id de l'actuació de la URL. Si no és vàlid, retorna null.
const idActuacio = (c: Context<Env>) => llegeixId(c.req.param('actuacioId') ?? '')

// Valida el cos d'una actuació (amb l'escenari i els figurins de cada escena) amb les escenes de l'espectacle,
// els intèrprets i el vestuari de l'entitat, i l'estrena
async function llegeixActuacio(c: Context<Env>, e: EspectacleDetallDto) {
  const cos = await llegeixCos(c)
  if (cos === undefined) return { ok: false as const, error: 'Cos de la petició no vàlid' }

  const [perfils, peces] = await Promise.all([
    perfilRepo.llista(c.get('sql'), c.get('entitat').id),
    pecaRepo.llista(c.get('sql'), c.get('entitat').id),
  ])
  const r = validaActuacio(
    cos,
    e.escenes,
    perfils.filter((p) => p.esInterpret),
    primerDiaEstrena(e.anyEstrena, e.mesEstrena, e.diaEstrena),
    peces
  )
  return r.ok ? { ok: true as const, dades: r.dades } : { ok: false as const, error: r.error }
}

// Crea una actuació amb les escenes (on és cadascú a l'escenari i què porta) i les persones (només
// administradors). Si es crea a partir d'una altra (copiaDe), ha de ser del mateix espectacle.
// Retorna l'actuació creada.
actuacions.post('/', nomesAdmin, async (c) => {
  const e = await espectacle(c)
  if (!e) return c.json({ error: ESPECTACLE_NO_TROBAT }, 404)

  const r = await llegeixActuacio(c, e)
  if (!r.ok) return c.json({ error: r.error }, 400)

  const sql = c.get('sql')
  if (r.dades.copiaDe !== null && !(await actuacioRepo.esDeLEspectacle(sql, e.id, r.dades.copiaDe))) {
    return c.json({ error: "Només es pot copiar una actuació del mateix espectacle." }, 400)
  }

  const id = await actuacioRepo.crea(sql, e.id, r.dades)
  return c.json(await actuacioRepo.detall(sql, e.id, id), 201)
})

// Detall d'una actuació: el nom, la data, les escenes (amb qui hi ha a l'escenari) i les persones
actuacions.get('/:actuacioId', async (c) => {
  const e = await espectacle(c)
  if (!e) return c.json({ error: ESPECTACLE_NO_TROBAT }, 404)
  const id = idActuacio(c)
  if (id === null) return c.json({ error: 'Identificador no vàlid' }, 400)

  const actuacio = await actuacioRepo.detall(c.get('sql'), e.id, id)
  return actuacio ? c.json(actuacio) : c.json({ error: NO_TROBADA }, 404)
})

// Desa una actuació sencera, amb l'escenari de cada escena (només administradors). Les escenes que es treuen
// perden les posicions i els figurins, i qui ja no és a l'escenari d'una escena en perd el figurí. Retorna l'actuació ja desada.
actuacions.put('/:actuacioId', nomesAdmin, async (c) => {
  const e = await espectacle(c)
  if (!e) return c.json({ error: ESPECTACLE_NO_TROBAT }, 404)
  const id = idActuacio(c)
  if (id === null) return c.json({ error: 'Identificador no vàlid' }, 400)

  const r = await llegeixActuacio(c, e)
  if (!r.ok) return c.json({ error: r.error }, 400)

  const sql = c.get('sql')
  if (!(await actuacioRepo.desa(sql, e.id, id, { ...r.dades, copiaDe: null }))) {
    return c.json({ error: NO_TROBADA }, 404)
  }
  return c.json(await actuacioRepo.detall(sql, e.id, id))
})

// Elimina una actuació (només administradors)
actuacions.delete('/:actuacioId', nomesAdmin, async (c) => {
  const e = await espectacle(c)
  if (!e) return c.json({ error: ESPECTACLE_NO_TROBAT }, 404)
  const id = idActuacio(c)
  if (id === null) return c.json({ error: 'Identificador no vàlid' }, 400)

  const fet = await actuacioRepo.elimina(c.get('sql'), e.id, id)
  return fet ? c.body(null, 204) : c.json({ error: NO_TROBADA }, 404)
})
