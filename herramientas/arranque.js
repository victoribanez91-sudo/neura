/*
 * Arranque de desarrollo SIN Node (ver herramientas/servidor.ps1).
 * 1. Declara de dónde salen las dependencias (mismas versiones que package.json, vía esm.sh).
 * 2. Registra el service worker que transpila TypeScript.
 * 3. Cuando el service worker controla la página, carga el módulo de entrada (data-entrada)
 *    y resuelve `window.__neuraListo`.
 */
(() => {
  const guion = document.currentScript;
  const entrada = guion && guion.dataset.entrada;

  const mapa = {
    imports: {
      react: 'https://esm.sh/react@19.1.0',
      'react/jsx-runtime': 'https://esm.sh/react@19.1.0/jsx-runtime',
      'react-dom': 'https://esm.sh/react-dom@19.1.0',
      'react-dom/client': 'https://esm.sh/react-dom@19.1.0/client',
      // Se fijan también sus dependencias: esm.sh resolvería «^» a versiones más nuevas e incompatibles.
      'framer-motion':
        'https://esm.sh/framer-motion@12.23.0?external=react,react-dom&deps=motion-dom@12.22.0,motion-utils@12.19.0',
      // Paquete ESM de un solo archivo: con esm.sh los módulos de PixiJS se cargan por duplicado.
      'pixi.js': 'https://cdn.jsdelivr.net/npm/pixi.js@8.9.2/dist/pixi.min.mjs',
      dexie: 'https://esm.sh/dexie@4.0.11',
      '@tauri-apps/api/core': 'https://esm.sh/@tauri-apps/api@2.5.0/core',
      '@tauri-apps/plugin-dialog': 'https://esm.sh/@tauri-apps/plugin-dialog@2.2.2',
      'qrcode-generator': 'https://esm.sh/qrcode-generator@1.4.4',
      jsqr: 'https://esm.sh/jsqr@1.4.0',
      '@fontsource-variable/inter': '/herramientas/mod/inter.js',
      vitest: '/herramientas/mod/vitest.js',
      'fake-indexeddb/auto': '/herramientas/mod/vacio.js',
    },
  };
  const im = document.createElement('script');
  im.type = 'importmap';
  im.textContent = JSON.stringify(mapa);
  document.head.appendChild(im);

  globalThis.__NEURA_VERSION__ = 'desarrollo';

  window.__neuraListo = (async () => {
    await navigator.serviceWorker.register('/herramientas/sw-dev.js', { scope: '/', updateViaCache: 'none' });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolver) =>
        navigator.serviceWorker.addEventListener('controllerchange', resolver, { once: true }),
      );
    }
    if (entrada) {
      const s = document.createElement('script');
      s.type = 'module';
      s.src = entrada;
      document.body.appendChild(s);
    }
  })();
  window.__neuraListo.catch((e) => {
    document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88">Arranque: ${String(e)}</pre>`);
  });
})();
