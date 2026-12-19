// Configuració dels tests unitaris (Vitest). Els tests són a la carpeta UnitTest, amb la mateixa
// estructura que el codi. Hi ha un projecte per a cada manera de provar:
// - shared-api: les validacions, i les peces de l'API que es proven soles (repositoris, middlewares, imatges...)
// - api-rutes: les rutes de l'API amb els repositoris i les imatges simulats (UnitTest/setup/rutesApi.ts)
// - web: el frontend, en un navegador simulat (jsdom), amb Supabase simulat (UnitTest/setup/web.ts)
// - web-pagines: les pantalles, com web però amb tota l'API simulada (UnitTest/setup/pagines.ts)

import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const ruta = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// Àlies per importar el codi des dels tests sense camins relatius llargs
const alias = { '@api': ruta('./apps/api/src'), '@web': ruta('./apps/web/src') }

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
      {
        resolve: { alias },
        esbuild: { jsx: 'automatic' },
        test: {
          name: 'web',
          environment: 'jsdom',
          include: ['UnitTest/web/**/*.test.{ts,tsx}'],
          exclude: ['UnitTest/web/pages/**'],
          setupFiles: ['UnitTest/setup/web.ts'],
          // Les variables d'entorn de Vite, amb valors de prova
          env: {
            VITE_API_URL: 'https://api.test',
            VITE_SUPABASE_URL: 'https://supabase.test',
            VITE_SUPABASE_ANON_KEY: 'clau-anonima',
          },
          mockReset: true,
        },
      },
      {
        resolve: { alias },
        esbuild: { jsx: 'automatic' },
        test: {
          name: 'web-pagines',
          environment: 'jsdom',
          include: ['UnitTest/web/pages/**/*.test.{ts,tsx}'],
          setupFiles: ['UnitTest/setup/web.ts', 'UnitTest/setup/pagines.ts'],
          // Les variables d'entorn de Vite, amb valors de prova
          env: {
            VITE_API_URL: 'https://api.test',
            VITE_SUPABASE_URL: 'https://supabase.test',
            VITE_SUPABASE_ANON_KEY: 'clau-anonima',
          },
          mockReset: true,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      reportsDirectory: 'UnitTest/coverage',
      include: [
        'packages/shared/src/**/*.ts',
        'apps/api/src/**/*.ts',
        'apps/web/src/{lib,adapters,context,auth,components,pages}/**/*.{ts,tsx}',
      ],
      // Fitxers que només tenen tipus
      exclude: [
        '**/*.d.ts',
        'packages/shared/src/dto.ts',
        'packages/shared/src/index.ts',
        'apps/api/src/types.ts',
        'apps/web/src/adapters/interfaces/**',
      ],
    },
  },
})
