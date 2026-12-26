// API REST dels comentaris del figurí d'una persona en una escena d'una actuació
// (/entitats/:id/espectacles/:espectacleId/actuacions/:actuacioId/escenes/:escenaId/persones/:perfilId/comentaris).
// Es munta dins d'actuacions.ts. Tothom de l'entitat els pot llegir, escriure i respondre (qualsevol comentari,
// també una resposta); cadascú pot eliminar els seus, i els administradors qualsevol. Es desen a l'instant
// (no van amb el Guardar de l'actuació).

import { Hono, type Context } from 'hono'
import { validaComentari } from '@tfg-vestulari/shared'
import type { Env } from '../types'
import { llegeixCos, llegeixId } from '../lib/params'
import * as comentariRepo from '../repositories/comentariRepository'

export const comentaris = new Hono<Env>()

const NO_HI_SURT = "Aquesta persona no surt a l'escenari d'aquesta escena."

// Troba la fila de l'escenari de la persona de la URL (null si algun id no és vàlid o no hi surt)
async function actuaA(c: Context<Env>): Promise<number | null> {
  const ids = ['espectacleId', 'actuacioId', 'escenaId', 'perfilId'].map((p) => llegeixId(c.req.param(p) ?? ''))
  if (ids.some((id) => id === null)) return null
  const [espectacleId, actuacioId, escenaId, perfilId] = ids as number[]
  return comentariRepo.actuaA(c.get('sql'), c.get('entitat').id, espectacleId, actuacioId, escenaId, perfilId)
}

// Els comentaris del figurí, tal com els veu qui els demana
const llista = (c: Context<Env>, actuaAId: number) => {
  const { id, esAdministrador } = c.get('entitat').perfil
  return comentariRepo.llista(c.get('sql'), actuaAId, { perfilId: id, esAdministrador })
}

// Llista els comentaris del figurí, del més antic al més nou
comentaris.get('/', async (c) => {
  const id = await actuaA(c)
  if (id === null) return c.json({ error: NO_HI_SURT }, 404)
  return c.json(await llista(c, id))
})

// Escriu un comentari (o una resposta a un comentari) i retorna tots els comentaris ja actualitzats
comentaris.post('/', async (c) => {
  const id = await actuaA(c)
  if (id === null) return c.json({ error: NO_HI_SURT }, 404)

  const cos = await llegeixCos(c)
  if (cos === undefined) return c.json({ error: 'Cos de la petició no vàlid' }, 400)
  const r = validaComentari(cos)
  if (!r.ok) return c.json({ error: r.error }, 400)

  if (!(await comentariRepo.crea(c.get('sql'), id, c.get('entitat').perfil.id, r.dades))) {
    return c.json({ error: "Només es pot respondre un comentari d'aquest figurí." }, 400)
  }
  return c.json(await llista(c, id), 201)
})

// Elimina un comentari (amb les seves respostes): el seu autor o un administrador. Retorna els que queden.
comentaris.delete('/:comentariId', async (c) => {
  const id = await actuaA(c)
  if (id === null) return c.json({ error: NO_HI_SURT }, 404)
  const comentariId = llegeixId(c.req.param('comentariId') ?? '')
  if (comentariId === null) return c.json({ error: 'Identificador no vàlid' }, 400)

  const sql = c.get('sql')
  const autor = await comentariRepo.autor(sql, id, comentariId)
  if (autor === null) return c.json({ error: 'Aquest comentari no existeix.' }, 404)
  const { perfil } = c.get('entitat')
  if (autor !== perfil.id && !perfil.esAdministrador) {
    return c.json({ error: 'Només pots eliminar els teus comentaris.' }, 403)
  }
  await comentariRepo.elimina(sql, comentariId)
  return c.json(await llista(c, id))
})
