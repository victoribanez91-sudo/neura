/*
 * Service worker SOLO de desarrollo (verificación sin Node; ver herramientas/servidor.ps1).
 *
 * Hace de «mini Vite»: intercepta los módulos de /src y /pruebas y devuelve JavaScript
 * transpilado con el compilador de TypeScript cargado desde jsDelivr. No comprueba tipos
 * (eso lo hace herramientas/tipos.html); solo quita las anotaciones y convierte el JSX.
 */
const URL_TS = 'https://cdn.jsdelivr.net/npm/typescript@5.8.3/lib/typescript.js';

// El compilador se carga la primera vez que hace falta (y de nuevo si el navegador reinicia
// el service worker): se descarga como texto y se evalúa en el ámbito global.
let cargando = null;
function cargarTS() {
  if (!cargando) {
    cargando = fetch(URL_TS)
      .then((r) => {
        if (!r.ok) throw new Error(`No se pudo descargar TypeScript (${r.status})`);
        return r.text();
      })
      .then((codigo) => {
        (0, eval)(codigo);
        if (typeof ts === 'undefined') throw new Error('TypeScript no se ha cargado');
      })
      .catch((e) => {
        cargando = null;
        throw e;
      });
  }
  return cargando;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const ENTORNO = 'import.meta.env = { DEV: true, PROD: false, MODE: "development", BASE_URL: "/" };\n';

function js(codigo) {
  return new Response(codigo, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function servir(peticion) {
  const url = new URL(peticion.url);
  // `import ruta from './x.ts?worker&url'` → la URL del propio módulo (ya transpilado al pedirlo).
  if (/[?&]url\b/.test(url.search)) return js(`export default ${JSON.stringify(url.pathname)};`);

  const r = await fetch(url.pathname, { cache: 'no-store' });
  if (!r.ok) return r;
  const real = r.headers.get('X-Ruta-Real') || url.pathname;

  if (/\.tsx?$/.test(real)) {
    const fuente = await r.text();
    await cargarTS();
    const salida = ts.transpileModule(fuente, {
      fileName: real,
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        jsx: ts.JsxEmit.ReactJSX,
        isolatedModules: true,
        useDefineForClassFields: true,
        inlineSourceMap: true,
        inlineSources: true,
      },
    });
    return js(ENTORNO + salida.outputText);
  }
  if (/\.css$/.test(real) && peticion.destination !== 'style') {
    const css = await r.text();
    return js(
      `const e = document.createElement('style'); e.dataset.origen = ${JSON.stringify(real)};` +
        ` e.textContent = ${JSON.stringify(css)}; document.head.appendChild(e);`,
    );
  }
  return r;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  // `?crudo`: el archivo tal cual (lo usa la comprobación de tipos).
  if (url.searchParams.has('crudo')) return;
  if (url.pathname.startsWith('/src/') || url.pathname.startsWith('/pruebas/')) {
    e.respondWith(
      servir(e.request).catch((error) => new Response(String(error), { status: 500 })),
    );
  }
});
