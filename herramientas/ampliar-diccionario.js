/**
 * Amplía el diccionario de Anagramas (SOLO desarrollo). Lee listas candidatas de vocabulario
 * (texto plano, palabras separadas por espacios) y devuelve el contenido de
 * `src/juegos/anagramas/extras.ts`: de todas las candidatas se queda solo con las que añaden
 * al menos una respuesta válida nueva a alguna palabra objetivo.
 *
 * Las listas candidatas están en `herramientas/vocabulario/` (unas 20.000 palabras redactadas
 * para Neura, CC0; no proceden de ningún diccionario ajeno). Si se añaden palabras objetivo
 * al juego conviene volver a pasar la herramienta: puede que ahora sirvan otras candidatas.
 *
 *   const { ampliar } = await import('/herramientas/ampliar-diccionario.js');
 *   const v = '/herramientas/vocabulario/';
 *   const r = await ampliar({
 *     palabras: [v + 'adjetivos.txt', v + 'nombres-al.txt', v + 'nombres-mz.txt'],
 *     verbos: [v + 'verbos-ad.txt', v + 'verbos-ez.txt', v + 'verbos-manual.txt'],
 *   });
 *   // r.texto → se guarda como src/juegos/anagramas/extras.ts (p. ej. con herramientas/recibir.ps1)
 *   // r.resumen → cuántas candidatas había, cuántas valen y cuántas palabras objetivo ganan respuestas
 *
 * Se puede repetir: lo que ya hay en `extras.ts` entra otra vez como candidato. Con `quitar`
 * (palabras) y `quitarVerbos` se descartan entradas concretas: las dudosas que se detecten al
 * revisar el resultado.
 */

const LEMA = /^[a-zñáéíóúü]{3,10}$/;
const VERBO = /^[a-zñáéíóúü]{1,8}(ar|er|ir|ír)(:(ie|ue|i))?$/;
const tildes = (t) => (t.match(/[áéíóú]/g) || []).length;

async function leer(rutas) {
  const palabras = [];
  for (const ruta of rutas) {
    const r = await fetch(ruta, { cache: 'no-store' });
    if (!r.ok) throw new Error(`No se puede leer ${ruta} (${r.status})`);
    for (const p of (await r.text()).normalize('NFC').toLowerCase().split(/[\s,;]+/)) if (p) palabras.push(p);
  }
  return palabras;
}

function envolver(palabras) {
  const lineas = [];
  let linea = '';
  for (const p of palabras) {
    if (linea.length + p.length + 1 > 96) {
      lineas.push(linea);
      linea = '';
    }
    linea += (linea ? ' ' : '') + p;
  }
  if (linea) lineas.push(linea);
  return lineas.join('\n');
}

export async function ampliar({ verbos = [], palabras = [], quitar = [], quitarVerbos = [] } = {}) {
  // (Los módulos se quedan en memoria: si `extras.ts` ha cambiado, hay que recargar la página antes.)
  const { normalizar, claveDe, MIN_LETRAS, MAX_LETRAS } = await import('/src/juegos/anagramas/definicion.ts');
  const dic = await import('/src/juegos/anagramas/diccionario.ts');
  const { OBJETIVOS, OTRAS, VETADAS } = await import('/src/juegos/anagramas/palabras.ts');
  const { VERBOS, IRREGULARES, COMPUESTOS } = await import('/src/juegos/anagramas/verbos.ts');
  const { OTRAS_EXTRA, VERBOS_EXTRA } = await import('/src/juegos/anagramas/extras.ts');

  // Lo que el diccionario ya da por bueno sin la ampliación, y las letras de cada palabra objetivo.
  const base = dic.todasLasFormas(false);
  const claves = new Map();
  for (const { escrita } of dic.listaDeObjetivos()) {
    const n = normalizar(escrita);
    if (n.length >= MIN_LETRAS && n.length <= MAX_LETRAS) claves.set(claveDe(n), escrita);
  }

  const trozos = (t) => t.split(/\s+/).filter(Boolean);
  const vetadas = new Set(trozos(VETADAS).map(normalizar));
  const lemasPropios = new Set([...OBJETIVOS.flatMap(trozos), ...trozos(OTRAS)].map(normalizar));
  const verbosPropios = new Set(VERBOS.flatMap(trozos).map((v) => normalizar(v.split(':')[0])));
  const irregulares = new Set(IRREGULARES.map(([, formas]) => formas.trim().split(/\s+/)[0]));
  for (const [infinitivo, prefijos] of Object.entries(COMPUESTOS)) {
    for (const p of trozos(prefijos)) {
      const limpio = p.replace(/\d$/, '');
      irregulares.add(limpio.endsWith('*') ? limpio.slice(0, -1) + infinitivo.slice(1) : limpio + infinitivo);
    }
  }
  // Compuestos de un irregular que no estén en la lista (contener, deshacer…): se reconocen por
  // la terminación. «estar» y «andar» no cuentan: prestar o mandar son regulares.
  const terminaciones = [...irregulares].filter((v) => v.length >= 5 && v !== 'estar' && v !== 'andar');
  terminaciones.push('facer');
  const sueltos = new Set(['decaer', 'recaer', 'prever', 'entrever', 'rever', 'desoir', 'entreoir', 'desandar']);
  const esIrregular = (inf) => irregulares.has(inf) || sueltos.has(inf) || terminaciones.some((t) => inf.endsWith(t));

  const fuera = new Set(quitar.map(normalizar));
  const verbosFuera = new Set(quitarVerbos.map(normalizar));
  const resumen = { candidatas: 0, repetidas: 0, malFormadas: [], yaEstaban: 0, irregulares: [], sinUso: 0 };
  const nuevas = new Set();
  const ganan = new Set();
  const formasDe = (generar) => {
    const utiles = [];
    generar((f) => {
      if (f.length < MIN_LETRAS || f.length > MAX_LETRAS || base.has(f) || nuevas.has(f)) return;
      const objetivo = claves.get(claveDe(f));
      if (objetivo !== undefined) utiles.push([f, objetivo]);
    });
    return utiles;
  };
  const anotar = (utiles) => {
    for (const [f, objetivo] of utiles) {
      nuevas.add(f);
      ganan.add(objetivo);
    }
  };

  // ── Sustantivos, adjetivos e invariables ──
  const vistos = new Set();
  const lemas = [];
  const ejemplos = [];
  for (const palabra of [...trozos(OTRAS_EXTRA), ...(await leer(palabras))]) {
    resumen.candidatas++;
    const n = normalizar(palabra);
    if (vistos.has(n)) {
      resumen.repetidas++;
      continue;
    }
    vistos.add(n);
    if (!LEMA.test(palabra) || tildes(palabra) > 1) {
      if (resumen.malFormadas.length < 40) resumen.malFormadas.push(palabra);
      continue;
    }
    if (lemasPropios.has(n) || vetadas.has(n) || fuera.has(n)) {
      resumen.yaEstaban++;
      continue;
    }
    const utiles = formasDe((emitir) => dic.declinar(palabra, emitir));
    if (utiles.length === 0) {
      resumen.sinUso++;
      continue;
    }
    anotar(utiles);
    lemas.push(palabra);
    if (ejemplos.length < 60) ejemplos.push(`${utiles[0][0]}→${utiles[0][1]}`);
  }

  // ── Verbos ──
  const infinitivos = new Set();
  const conjugables = [];
  for (const entrada of [...trozos(VERBOS_EXTRA), ...(await leer(verbos))]) {
    resumen.candidatas++;
    const infinitivo = normalizar(entrada.split(':')[0]);
    if (infinitivos.has(infinitivo)) {
      resumen.repetidas++;
      continue;
    }
    infinitivos.add(infinitivo);
    if (!VERBO.test(entrada) || tildes(entrada) > 1) {
      if (resumen.malFormadas.length < 40) resumen.malFormadas.push(entrada);
      continue;
    }
    if (verbosPropios.has(infinitivo) || vetadas.has(infinitivo) || verbosFuera.has(infinitivo)) {
      resumen.yaEstaban++;
      continue;
    }
    if (esIrregular(infinitivo)) {
      if (resumen.irregulares.length < 80) resumen.irregulares.push(infinitivo);
      continue;
    }
    const utiles = formasDe((emitir) => dic.conjugar(entrada, emitir));
    if (utiles.length === 0) {
      resumen.sinUso++;
      continue;
    }
    anotar(utiles);
    conjugables.push(entrada);
    if (ejemplos.length < 120) ejemplos.push(`${utiles[0][0]}→${utiles[0][1]}`);
  }

  const orden = (a, b) => normalizar(a).localeCompare(normalizar(b), 'es');
  lemas.sort(orden);
  conjugables.sort(orden);

  const texto = `/**
 * Ampliación del diccionario de Anagramas: palabras y verbos que nunca salen como palabra
 * objetivo, pero que forman otra respuesta correcta con las letras de alguna que sí sale
 * (INGRATO con las de GRANITO, REFINAR con las de ENFRIAR…).
 *
 * Este archivo lo escribe \`herramientas/ampliar-diccionario.js\` a partir de listas de
 * vocabulario redactadas para Neura (CC0, como el resto del diccionario): de todas ellas se
 * queda solo con las entradas que añaden al menos una respuesta válida a alguna palabra
 * objetivo, para no cargar con vocabulario que el juego no puede llegar a necesitar.
 */

/** Sustantivos, adjetivos y palabras invariables (con su ortografía). */
export const OTRAS_EXTRA = \`
${envolver(lemas)}
\`;

/** Infinitivos que se conjugan por código (con \`:ie\`, \`:ue\` o \`:i\` si cambian la raíz). */
export const VERBOS_EXTRA = \`
${envolver(conjugables)}
\`;
`;

  return {
    texto,
    lemas,
    verbos: conjugables,
    resumen: {
      ...resumen,
      formasBase: base.size,
      objetivos: claves.size,
      lemasUtiles: lemas.length,
      verbosUtiles: conjugables.length,
      formasNuevas: nuevas.size,
      objetivosQueGanan: ganan.size,
      ejemplos,
    },
  };
}
