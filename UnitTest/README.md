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
- `web/lib/`: les ajudes del frontend, la compressió d'imatges i la fitxa tècnica i el PDF de l'actuació (amb el canvas i jsPDF simulats).
- `web/adapters/`: el client de l'API (amb `fetch` simulat) i les rutes que crida cada adapter.
- `web/context/` i `web/auth/`: els contexts, la sessió, les rutes protegides i el canvi de contrasenya, muntats amb Testing Library.
- `web/components/`: els components reutilitzables (formularis, finestres, desplegable, càmera, llista d'escenes...), muntats amb Testing Library i fent-los servir com un usuari (clics i teclat).
- `web/pages/`: les pantalles senceres, muntades a la seva ruta dins d'`Entitat` amb `ajudes.tsx` (que també diu on s'ha navegat i amb quin estat). Hi ha un fitxer per grup: inici, creació d'entitat, compte, configuració, perfils, espectacles, actuacions, escenari i vestuari.
- `setup/`: preparació comuna dels tests de rutes (`rutesApi.ts`), dels de la web (`web.ts`, amb un Supabase fals i el que falta a jsdom: els `<dialog>` i `PointerEvent`) i dels de les pantalles (`pagines.ts`, amb tots els adapters de l'API, l'usuari i la sessió simulats).

Els tests de la web s'executen en un navegador simulat (jsdom). La configuració és a `vitest.config.ts`, a l'arrel.
