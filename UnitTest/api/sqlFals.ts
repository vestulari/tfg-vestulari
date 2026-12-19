// Connexió falsa amb la base de dades, per provar els repositoris sense cap Postgres.
// Cada consulta (sql`...`) retorna la següent resposta de la llista, en l'ordre en què es fan,
// i queda apuntada amb el text i els valors perquè el test pugui mirar què s'ha enviat.
// sql.begin(fn) crida fn amb la mateixa connexió, com si fos una transacció.

import type { Sql } from '@api/lib/db'

export type Consulta = { text: string; valors: unknown[] }

export function sqlFals(respostes: unknown[][] = []) {
  const cua = [...respostes]
  const consultes: Consulta[] = []

  // Apunta la consulta (amb els espais junts, per comparar-la fàcilment) i en retorna la resposta
  const sql = ((strings: TemplateStringsArray, ...valors: unknown[]) => {
    consultes.push({ text: strings.join('?').replace(/\s+/g, ' ').trim(), valors })
    return Promise.resolve(cua.length > 0 ? cua.shift() : [])
  }) as unknown as Sql & { begin: (fn: (tx: unknown) => unknown) => Promise<unknown> }

  sql.begin = async (fn) => fn(sql)

  return { sql: sql as unknown as Sql, consultes }
}
