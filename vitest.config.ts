// Configuració dels tests unitaris (Vitest). Els tests són a la carpeta UnitTest, amb la mateixa
// estructura que el codi. Hi ha un projecte per a cada manera de provar:
// - shared-api: les validacions, i les peces de l'API que es proven soles (repositoris, middlewares, imatges...)
// - api-rutes: les rutes de l'API amb els repositoris i les imatges simulats (UnitTest/setup/rutesApi.ts)

import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const ruta = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// Àlies per importar el codi des dels tests sense camins relatius llargs
const alias = { '@api': ruta('./apps/api/src') }

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'shared-api',
          environment: 'node',
          include: ['UnitTest/shared/**/*.test.ts', 'UnitTest/api/**/*.test.ts'],
          exclude: ['UnitTest/api/routes/**'],
          mockReset: true,
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'api-rutes',
          environment: 'node',
          include: ['UnitTest/api/routes/**/*.test.ts'],
          setupFiles: ['UnitTest/setup/rutesApi.ts'],
          mockReset: true,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: 'UnitTest/coverage',
      include: ['packages/shared/src/**/*.ts', 'apps/api/src/**/*.ts'],
      // Fitxers que només tenen tipus
      exclude: ['**/*.d.ts', 'packages/shared/src/dto.ts', 'packages/shared/src/index.ts', 'apps/api/src/types.ts'],
    },
  },
})
