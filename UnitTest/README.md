# UnitTest

Tests unitaris del projecte, fets amb Vitest. Cap test toca la xarxa, la base de dades ni l'R2:
tot està simulat, així que es poden executar tants cops com calgui sense gastar crides.

## Ordres (des de l'arrel)

- `npm test`: executa tots els tests un cop.
- `npm run test:watch`: els torna a executar cada cop que es desa un fitxer.
- `npm run test:coverage`: executa els tests i genera l'informe de cobertura a `UnitTest/coverage/` (obre `index.html`).

## Estructura

- `shared/`: validacions i constants de `packages/shared`.
- `api/repositories/`: les consultes SQL de cada repositori, amb una connexió falsa (`api/sqlFals.ts`) que apunta les consultes i retorna les files que li diem.
- `api/routes/`: les rutes de l'API cridades dins del mateix procés amb `app.request`. Els repositoris i les imatges són simulats (`setup/rutesApi.ts`), i `ajudes.ts` té les funcions per fer les crides.
- `api/middleware/`: l'autenticació, la connexió a la BD i els permisos d'entitat.
- `api/lib/`: la connexió a Postgres i les imatges de l'R2 (amb un bucket fals).
- `api/factories/`: què porta una entitat nova.
- `setup/`: preparació comuna dels tests de rutes.

La configuració és a `vitest.config.ts`, a l'arrel.
