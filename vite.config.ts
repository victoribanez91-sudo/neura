import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const paquete = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

/**
 * Un solo código para tres destinos:
 *  - Web / PWA (por defecto): se genera el service worker con precarga total (sin conexión).
 *  - Tauri (`--mode tauri` o variables TAURI_ENV_*): mismos archivos, pero sin service worker,
 *    porque el .exe ya lleva todo dentro.
 * `base: './'` hace que funcione igual en la raíz de un dominio, en una subcarpeta de
 * GitHub Pages o dentro del ejecutable.
 */
export default defineConfig(({ mode, command }) => {
  const esTauri = mode === 'tauri' || !!process.env.TAURI_ENV_PLATFORM;

  return {
    base: './',
    clearScreen: false,
    define: {
      __NEURA_VERSION__: JSON.stringify(paquete.version),
      // La evaluación neuropsicológica solo va en el ejecutable de PC. En la PWA esta
      // constante es `false` y el empaquetador descarta el módulo entero: la versión móvil
      // no lo lleva. (En desarrollo y en las pruebas sí está, para poder trabajar con él.)
      __NEURA_ESCRITORIO__: JSON.stringify(esTauri || command === 'serve'),
    },
    server: {
      port: 5173,
      strictPort: true,
      host: !esTauri,
    },
    preview: { port: 4173, strictPort: true },
    build: {
      target: 'es2020',
      sourcemap: false,
      chunkSizeWarningLimit: 2000,
    },
    worker: { format: 'es' as const },
    plugins: [
      react(),
      !esTauri &&
        VitePWA({
          registerType: 'autoUpdate',
          injectRegister: 'script-defer',
          includeAssets: ['iconos/*.png', 'iconos/*.svg'],
          manifest: {
            name: 'Neura — Entrenamiento cognitivo',
            short_name: 'Neura',
            description:
              'Entrena memoria, atención, velocidad, reflejos, flexibilidad, razonamiento, cálculo y lenguaje. Sin conexión.',
            lang: 'es-ES',
            dir: 'ltr',
            id: './',
            start_url: './',
            scope: './',
            display: 'standalone',
            orientation: 'any',
            background_color: '#06070c',
            theme_color: '#06070c',
            categories: ['education', 'games', 'health'],
            icons: [
              { src: 'iconos/icono-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'iconos/icono-512.png', sizes: '512x512', type: 'image/png' },
              {
                src: 'iconos/icono-maskable-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
              },
            ],
          },
          workbox: {
            // Precarga de TODO: la app debe funcionar al 100 % sin conexión.
            globPatterns: ['**/*.{js,css,html,woff2,svg,png,json,txt,webmanifest}'],
            // Las pantallas de arranque solo las usa iOS al instalar; las fuentes de otros
            // alfabetos no se usan en una interfaz en español.
            globIgnores: ['**/arranque/**', '**/inter-{cyrillic,greek,vietnamese}*'],
            navigateFallback: 'index.html',
            cleanupOutdatedCaches: true,
            clientsClaim: true,
            skipWaiting: true,
            maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
          },
        }),
    ].filter(Boolean),
    test: {
      environment: 'node',
      include: ['pruebas/**/*.test.ts'],
      setupFiles: ['pruebas/preparar.ts'],
    },
  };
});
