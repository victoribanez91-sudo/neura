/**
 * Diccionario de Anagramas: qué palabras pueden salir y qué respuestas se dan por buenas.
 *
 * Las listas (`palabras.ts` y `verbos.ts`) están redactadas para Neura y se publican como
 * CC0; no proceden de ningún diccionario ajeno. Aquí se guardan los lemas; las demás formas
 * (plurales, femeninos, conjugaciones) se generan por código, sin tildes, porque al formar
 * la palabra las tildes no cuentan.
 *
 * Se prefiere aceptar de más: el generador produce alguna forma que no existe («penso»
 * junto a «pienso»), y no importa. Una forma inventada solo podría colarse si el jugador
 * la escribiera a propósito con las letras exactas de otra palabra; rechazar una palabra
 * correcta, en cambio, molesta siempre.
 *
 * El índice se construye una sola vez, la primera vez que se usa, y solo guarda las formas
 * que comparten letras con alguna palabra objetivo (las únicas que pueden llegar a teclearse).
 */
import type { Azar } from '../../nucleo/azar';
import { MAX_LETRAS, MIN_LETRAS, TRAMOS, claveDe, normalizar, pesosDeTramo } from './definicion';
import { OTRAS_EXTRA, VERBOS_EXTRA } from './extras';
import { OBJETIVOS, OTRAS, VETADAS } from './palabras';
import { COMPUESTOS, IRREGULARES, SUELTAS, VERBOS } from './verbos';

// ───────────────────────────── Sustantivos y adjetivos ─────────────────────────────

const VOCALES = 'aeiou';

/** ¿La palabra (escrita con sus tildes) es aguda o monosílaba? Solo se pregunta de las que acaban en -s o -x. */
function agudaOMonosilaba(escrita: string, normalizada: string): boolean {
  const grupos = normalizada.match(/[aeiou]+/g);
  if (!grupos || grupos.length <= 1) return true;
  for (let i = escrita.length - 1; i >= 0; i--) {
    const c = escrita.charAt(i);
    if ('áéíóú'.includes(c)) return true;
    if (VOCALES.includes(c)) return false;
  }
  return false;
}

/** Emite un lema que no es verbo con sus plurales y femeninos (todo sin tildes). */
export function declinar(escrita: string, emitir: (forma: string) => void): void {
  const n = normalizar(escrita);
  emitir(n);
  const ultima = n.charAt(n.length - 1);
  if (ultima === 'a' || ultima === 'e' || ultima === 'o') emitir(n + 's');
  else if (ultima === 'i' || ultima === 'u') {
    // rubís y rubíes, menús.
    emitir(n + 's');
    emitir(n + 'es');
  } else if (ultima === 'z') emitir(n.slice(0, -1) + 'ces');
  else if (ultima === 's' || ultima === 'x') {
    // país → países, mes → meses; lunes y crisis no cambian.
    if (agudaOMonosilaba(escrita, n)) emitir(n + 'es');
  } else if ('dlnrjy'.includes(ultima)) emitir(n + 'es');
  else {
    // Extranjerismos: clubs y clubes, robots.
    emitir(n + 's');
    emitir(n + 'es');
  }

  // Femeninos: alto → alta; trabajador → trabajadora; campeón → campeona; francés → francesa.
  if (ultima === 'o') {
    const raiz = n.slice(0, -1);
    emitir(raiz + 'a');
    emitir(raiz + 'as');
  } else if (/(or|on|an|in)$/.test(n) || /és$/.test(escrita)) {
    emitir(n + 'a');
    emitir(n + 'as');
  }
}

// ───────────────────────────── Verbos ─────────────────────────────

const lista = (texto: string): string[] => texto.split(' ');

/** Terminaciones de la primera conjugación que empiezan por «a» u «o»… */
const AR_A = lista(
  'o as a amos ais an aste asteis aron aba abas abamos abais aban ar are aras ara aremos areis aran ' +
    'aria arias ariamos ariais arian aramos arais ase ases asemos aseis asen ad ando ado ada ados adas',
);
/** …y las que empiezan por «e» (saqué, pague, empiece: ahí cambia la consonante de la raíz). */
const AR_E = lista('e es emos eis en');
/** Segunda y tercera conjugación: terminaciones que no alteran la raíz. */
const ER_COMUN = lista(
  'es e emos eis en i iste imos isteis ia ias iamos iais ian er ere eras era eremos ereis eran ' +
    'eria erias eriamos eriais erian ed ido ida idos idas',
);
const IR_COMUN = lista(
  'es e imos is en i iste isteis ia ias iamos iais ian ir ire iras ira iremos ireis iran ' +
    'iria irias iriamos iriais irian id ido ida idos idas',
);
/** Terminaciones que empiezan por «o» o «a» (venzo, conozca, cojo, siga). */
const ERIR_OA = lista('o a as amos ais an');
/** Terminaciones con «i» más vocal (comió, comieron, comiendo): tras vocal, la «i» pasa a «y». */
const ERIR_IO = lista('io ieron iera ieras ieramos ierais ieran iese ieses iesemos ieseis iesen iendo');
const PRESENTE_AR_A = lista('o as a an');
const PRESENTE_AR_E = lista('e es en');
const PRESENTE_ERIR = lista('es e en');
const PRESENTE_OA = lista('o a as an');
const PRETERITO_FUERTE = lista('e iste o imos isteis eron era eras eramos erais eran ese eses esemos eseis esen');
const CON_Y = lista('o es e en a as amos ais an');
/** Pronombres que se pegan al infinitivo y al imperativo: darte, verlo, mírame, cómelo. */
const CLITICOS = lista('me te se lo la le nos os los las les');

function conCliticos(base: string, emitir: (forma: string) => void): void {
  for (const c of CLITICOS) emitir(base + c);
}

/** Raíz de la primera conjugación ante «e»: sacar → saqu-, pagar → pagu-, cazar → cac-. */
function raizAnteE(raiz: string): string {
  if (raiz.endsWith('gu')) return raiz;
  if (raiz.endsWith('c')) return raiz.slice(0, -1) + 'qu';
  if (raiz.endsWith('g')) return raiz + 'u';
  if (raiz.endsWith('z')) return raiz.slice(0, -1) + 'c';
  return raiz;
}

/** Raíces de -er/-ir ante «o» y «a»: vencer → venz-, conocer → conozc-, coger → coj-, seguir → sig-. */
function raicesAnteOA(raiz: string): string[] {
  if (raiz.endsWith('gu')) return [raiz.slice(0, -2) + 'g'];
  if (raiz.endsWith('qu')) return [raiz.slice(0, -2) + 'c'];
  if (raiz.endsWith('c')) return [raiz.slice(0, -1) + 'z', raiz.slice(0, -1) + 'zc'];
  if (raiz.endsWith('g')) return [raiz.slice(0, -1) + 'j'];
  return [raiz];
}

function cambiarUltima(raiz: string, letra: string, por: string): string | null {
  const i = raiz.lastIndexOf(letra);
  return i < 0 ? null : raiz.slice(0, i) + por + raiz.slice(i + 1);
}

/** Raíz con diptongo: pensar → piens-, contar → cuent-, jugar → jueg-, adquirir → adquier-. */
function diptongar(raiz: string, cambio: string): string {
  if (cambio === 'ie') return cambiarUltima(raiz, 'e', 'ie') ?? cambiarUltima(raiz, 'i', 'ie') ?? raiz;
  return cambiarUltima(raiz, 'o', 'ue') ?? cambiarUltima(raiz, 'u', 'ue') ?? raiz;
}

/** Raíz con vocal cerrada: sentir → sint-, pedir → pid-, dormir → durm-. */
function cerrar(raiz: string, cambio: string): string {
  if (cambio === 'ue') return cambiarUltima(raiz, 'o', 'u') ?? raiz;
  return cambiarUltima(raiz, 'e', 'i') ?? raiz;
}

/** Une raíz y terminación sin doblar la «i» (ri- + -ieron → rieron). */
function unir(raiz: string, terminacion: string): string {
  return raiz.endsWith('i') && terminacion.startsWith('i') ? raiz + terminacion.slice(1) : raiz + terminacion;
}

/**
 * Conjuga un verbo regular (sin tildes). La entrada es el infinitivo, seguido si hace falta
 * de la clase de cambio de raíz: «pensar:ie», «contar:ue», «pedir:i». Los cambios
 * ortográficos (sacar/saqué, coger/cojo, leer/leyó, construir/construyo…) se deducen solos.
 */
export function conjugar(entrada: string, emitir: (forma: string) => void): void {
  const corte = entrada.indexOf(':');
  const infinitivo = normalizar(corte < 0 ? entrada : entrada.slice(0, corte));
  const cambio = corte < 0 ? '' : entrada.slice(corte + 1);
  const conjugacion = infinitivo.slice(-2);
  const raiz = infinitivo.slice(0, -2);

  conCliticos(infinitivo, emitir);
  if (conjugacion === 'ar') {
    const anteE = raizAnteE(raiz);
    for (const t of AR_A) emitir(raiz + t);
    for (const t of AR_E) emitir(anteE + t);
    conCliticos(raiz + 'a', emitir);
    if (cambio !== '') {
      const r = diptongar(raiz, cambio);
      const rE = raizAnteE(r);
      for (const t of PRESENTE_AR_A) emitir(r + t);
      for (const t of PRESENTE_AR_E) emitir(rE + t);
      conCliticos(r + 'a', emitir);
    }
    return;
  }

  const tercera = conjugacion === 'ir';
  for (const t of tercera ? IR_COMUN : ER_COMUN) emitir(raiz + t);
  for (const r of raicesAnteOA(raiz)) for (const t of ERIR_OA) emitir(r + t);

  // Raíz acabada en vocal (leer, caer, construir, huir): la «i» entre vocales se escribe «y».
  const enVocal = cambio !== 'i' && /[aeiou]$/.test(raiz) && !raiz.endsWith('gu') && !raiz.endsWith('qu');
  // Imperativo con pronombre: cómelo, súbete, huyeles.
  conCliticos(enVocal && tercera ? raiz + 'ye' : raiz + 'e', emitir);
  if (enVocal) {
    for (const t of ERIR_IO) emitir(raiz + 'y' + t.slice(1));
    if (tercera) for (const t of CON_Y) emitir(raiz + 'y' + t);
  } else {
    for (const t of ERIR_IO) emitir(raiz + t);
    // Tras ñ y ll la «i» desaparece: tañó, bullendo.
    if (/(ñ|ll)$/.test(raiz)) for (const t of ERIR_IO) emitir(raiz + t.slice(1));
  }
  // conducir → conduje, condujo, condujeron.
  if (infinitivo.endsWith('ducir')) {
    const fuerte = raiz.slice(0, -1) + 'j';
    for (const t of PRETERITO_FUERTE) emitir(fuerte + t);
  }

  if (cambio === 'ie' || cambio === 'ue') {
    const r = diptongar(raiz, cambio);
    for (const t of PRESENTE_ERIR) emitir(r + t);
    for (const variante of raicesAnteOA(r)) for (const t of PRESENTE_OA) emitir(variante + t);
    conCliticos(r + 'e', emitir);
    if (tercera) {
      // sintió, sintiendo, sintamos; durmió, durmiendo, durmamos.
      const cerrada = cerrar(raiz, cambio);
      for (const t of ERIR_IO) emitir(unir(cerrada, t));
      for (const variante of raicesAnteOA(cerrada)) {
        emitir(variante + 'amos');
        emitir(variante + 'ais');
      }
    }
  } else if (cambio === 'i') {
    // pido, pides, pida, pidió, pidiendo; río, ríes, rieron, riendo.
    const cerrada = cerrar(raiz, 'i');
    for (const t of PRESENTE_ERIR) emitir(unir(cerrada, t));
    conCliticos(cerrada + 'e', emitir);
    for (const variante of raicesAnteOA(cerrada)) for (const t of ERIR_OA) emitir(variante + t);
    for (const t of ERIR_IO) emitir(unir(cerrada, t));
    if (/(ñ|ll)$/.test(cerrada)) for (const t of ERIR_IO) emitir(cerrada + t.slice(1));
  }
}

/** Separa «com2» en prefijo y tramo. Un asterisco final quita la primera letra de la base (satisf* + hacer). */
function leerPrefijo(entrada: string): { prefijo: string; tramo: number; recorta: boolean } {
  let texto = entrada;
  let tramo = 0;
  const ultimo = texto.charAt(texto.length - 1);
  if (ultimo >= '0' && ultimo <= '9') {
    tramo = Number(ultimo);
    texto = texto.slice(0, -1);
  }
  const recorta = texto.endsWith('*');
  if (recorta) texto = texto.slice(0, -1);
  return { prefijo: texto, tramo, recorta };
}

// ───────────────────────────── Recorrido de todas las formas ─────────────────────────────

/**
 * Llama a `emitir` con todas las formas válidas (sin tildes; puede repetir alguna). Sin
 * `conAmpliacion` deja fuera `extras.ts` (lo usa la herramienta que escribe ese archivo).
 */
function recorrerFormas(emitir: (forma: string) => void, conAmpliacion = true): void {
  for (const tramo of OBJETIVOS) for (const palabra of tramo.split(/\s+/)) if (palabra) declinar(palabra, emitir);
  for (const palabra of OTRAS.split(/\s+/)) if (palabra) declinar(palabra, emitir);
  for (const palabra of VETADAS.split(/\s+/)) if (palabra) emitir(normalizar(palabra));
  for (const grupo of VERBOS) for (const verbo of grupo.split(/\s+/)) if (verbo) conjugar(verbo, emitir);
  if (conAmpliacion) {
    for (const palabra of OTRAS_EXTRA.split(/\s+/)) if (palabra) declinar(palabra, emitir);
    for (const verbo of VERBOS_EXTRA.split(/\s+/)) if (verbo) conjugar(verbo, emitir);
  }
  for (const forma of SUELTAS.split(/\s+/)) if (forma) emitir(forma);
  for (const [, formas] of IRREGULARES) {
    const todas = formas.split(/\s+/).filter(Boolean);
    const infinitivo = todas[0]!;
    for (const f of todas) emitir(f);
    conCliticos(infinitivo, emitir);
    const compuestos = COMPUESTOS[infinitivo];
    if (!compuestos) continue;
    for (const entrada of compuestos.split(/\s+/)) {
      if (!entrada) continue;
      const { prefijo, recorta } = leerPrefijo(entrada);
      for (const f of todas) emitir(prefijo + (recorta ? f.slice(1) : f));
      conCliticos(prefijo + (recorta ? infinitivo.slice(1) : infinitivo), emitir);
    }
  }
}

/** Llama a `anotar` con cada palabra objetivo (tal como se escribe) y su tramo. */
function recorrerObjetivos(anotar: (escrita: string, tramo: number) => void): void {
  for (let t = 0; t < TRAMOS; t++) {
    for (const palabra of (OBJETIVOS[t] ?? '').split(/\s+/)) if (palabra) anotar(palabra, t + 1);
    for (const verbo of (VERBOS[t] ?? '').split(/\s+/)) {
      if (!verbo) continue;
      const corte = verbo.indexOf(':');
      anotar(corte < 0 ? verbo : verbo.slice(0, corte), t + 1);
    }
  }
  for (const [tramo, formas] of IRREGULARES) {
    const infinitivo = formas.slice(0, formas.search(/\s/));
    if (tramo >= 1 && tramo <= TRAMOS) anotar(infinitivo, tramo);
    const compuestos = COMPUESTOS[infinitivo];
    if (!compuestos) continue;
    for (const entrada of compuestos.split(/\s+/)) {
      if (!entrada) continue;
      const c = leerPrefijo(entrada);
      if (c.tramo >= 1 && c.tramo <= TRAMOS) anotar(c.prefijo + (c.recorta ? infinitivo.slice(1) : infinitivo), c.tramo);
    }
  }
}

// ───────────────────────────── Índice ─────────────────────────────

/** Un número por letra: su suma identifica (casi siempre) un conjunto de letras sin ordenarlas. */
const VALOR_LETRA: number[] = [];
{
  let semilla = 0x2545f491;
  for (let i = 0; i < 27; i++) {
    semilla = (Math.imul(semilla, 1103515245) + 12345) | 0;
    VALOR_LETRA.push((semilla >>> 1) % 1_000_000_007);
  }
}

function firma(normalizada: string): number {
  let suma = 0;
  for (let i = 0; i < normalizada.length; i++) {
    const codigo = normalizada.charCodeAt(i);
    suma += VALOR_LETRA[codigo >= 97 && codigo <= 122 ? codigo - 97 : 26]!;
  }
  return suma;
}

interface Indice {
  /** objetivos[letras][tramo − 1]: palabras tal como se escriben. */
  objetivos: string[][][];
  /** Clave de letras → todas las formas válidas con esas letras. */
  grupos: Map<string, string[]>;
  /** Forma sin tildes → cómo se escribe (solo de los lemas guardados). */
  escritas: Map<string, string>;
  vetadas: Set<string>;
}

let indice: Indice | null = null;

function construir(): Indice {
  const objetivos: string[][][] = [];
  for (let n = 0; n <= MAX_LETRAS; n++) {
    const porTramo: string[][] = [];
    for (let t = 0; t < TRAMOS; t++) porTramo.push([]);
    objetivos.push(porTramo);
  }
  const grupos = new Map<string, string[]>();
  const escritas = new Map<string, string>();
  const firmas = new Set<number>();
  const vistas = new Set<string>();

  recorrerObjetivos((escrita, tramo) => {
    const n = normalizar(escrita);
    if (n.length < MIN_LETRAS || n.length > MAX_LETRAS || vistas.has(n)) return;
    vistas.add(n);
    objetivos[n.length]![tramo - 1]!.push(escrita);
    escritas.set(n, escrita);
    firmas.add(firma(n));
    const clave = claveDe(n);
    if (!grupos.has(clave)) grupos.set(clave, []);
  });

  // Lemas con su grafía: sirven para enseñar bien escrita una solución alternativa.
  for (const palabra of (OTRAS + ' ' + OTRAS_EXTRA).split(/\s+/)) {
    if (!palabra) continue;
    const n = normalizar(palabra);
    if (!escritas.has(n)) escritas.set(n, palabra);
  }

  recorrerFormas((forma) => {
    if (forma.length < MIN_LETRAS || forma.length > MAX_LETRAS || !firmas.has(firma(forma))) return;
    const grupo = grupos.get(claveDe(forma));
    if (grupo && !grupo.includes(forma)) grupo.push(forma);
  });

  const vetadas = new Set<string>();
  for (const palabra of VETADAS.split(/\s+/)) if (palabra) vetadas.add(normalizar(palabra));
  return { objetivos, grupos, escritas, vetadas };
}

function leerIndice(): Indice {
  if (!indice) indice = construir();
  return indice;
}

/** Construye el índice ya (para pagar ese coste al cargar el juego y no en la primera palabra). */
export function preparar(): void {
  leerIndice();
}

// ───────────────────────────── Consultas ─────────────────────────────

/** Palabras objetivo de una longitud y un tramo (1-3), tal como se escriben. */
export function objetivos(letras: number, tramo: number): readonly string[] {
  return leerIndice().objetivos[letras]?.[tramo - 1] ?? [];
}

/**
 * Elige la siguiente palabra: de la longitud pedida, con el reparto de tramos que marca la
 * rareza y sin repetir letras ya jugadas en la partida (`usadas` guarda claves de letras,
 * de modo que tras AMOR tampoco sale ROMA).
 */
export function elegirObjetivo(azar: Azar, letras: number, rareza: number, usadas: ReadonlySet<string>): string {
  const ind = leerIndice();
  const n = Math.min(MAX_LETRAS, Math.max(MIN_LETRAS, Math.round(letras)));
  const porTramo = ind.objetivos[n]!;
  const pesos = pesosDeTramo(rareza).map((peso, t) => (porTramo[t]!.length > 0 ? peso : 0));
  let ultima = '';
  for (let intento = 0; intento < 40; intento++) {
    let tramo = azar.ponderado(pesos);
    // Tramo vacío (no debería ocurrir: lo vigilan las pruebas): el primero que tenga palabras.
    if (porTramo[tramo]!.length === 0) tramo = porTramo.findIndex((l) => l.length > 0);
    if (tramo < 0) break;
    ultima = azar.elegir(porTramo[tramo]!);
    if (!usadas.has(claveDe(normalizar(ultima)))) return ultima;
  }
  // Partida larguísima que ha agotado el tramo: cualquiera sin usar de esa longitud.
  for (const tramo of porTramo) {
    for (const palabra of tramo) if (!usadas.has(claveDe(normalizar(palabra)))) return palabra;
  }
  return ultima || 'palabra';
}

/** Todas las respuestas válidas (sin tildes) para una palabra objetivo; la primera es la propia palabra. */
export function soluciones(objetivo: string): readonly string[] {
  const n = normalizar(objetivo);
  const grupo = leerIndice().grupos.get(claveDe(n));
  if (!grupo) return [n];
  return grupo.includes(n) ? grupo : [n, ...grupo];
}

/** ¿Es `intento` (letras sin tildes) una respuesta válida para la palabra objetivo? */
export function esSolucion(objetivo: string, intento: string): boolean {
  const n = normalizar(objetivo);
  if (intento === n) return true;
  const grupo = leerIndice().grupos.get(claveDe(n));
  return grupo !== undefined && grupo.includes(intento);
}

/** Palabras que se aceptan si el jugador las escribe pero que el juego nunca enseña. */
export function esVetada(normalizada: string): boolean {
  return leerIndice().vetadas.has(normalizada);
}

/** ¿Hay que evitar que la bandeja muestre este orden? (ya es una palabra, o es una vetada). */
export function esProhibida(objetivo: string, orden: string): boolean {
  return esSolucion(objetivo, orden) || esVetada(orden);
}

/** Cómo se escribe una forma (con su tilde), si es un lema del diccionario. */
export function formaEscrita(normalizada: string): string | null {
  return leerIndice().escritas.get(normalizada) ?? null;
}

// ───────────────────────────── Diagnóstico (pruebas) ─────────────────────────────

/** Todas las formas válidas, sin repetir (solo para pruebas y revisión: no se usa al jugar). */
export function todasLasFormas(conAmpliacion = true): Set<string> {
  const formas = new Set<string>();
  recorrerFormas((f) => formas.add(f), conAmpliacion);
  return formas;
}

/** Todas las palabras objetivo con su tramo, incluidas las repetidas (para detectarlas en las pruebas). */
export function listaDeObjetivos(): Array<{ escrita: string; tramo: number }> {
  const todas: Array<{ escrita: string; tramo: number }> = [];
  recorrerObjetivos((escrita, tramo) => todas.push({ escrita, tramo }));
  return todas;
}
