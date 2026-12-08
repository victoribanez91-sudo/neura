/**
 * Juego 23 · Anagramas (lenguaje).
 *
 * Aparecen desordenadas las letras de una palabra y hay que formarla antes de que se agote
 * el plazo. Es una tarea clásica de acceso al léxico: no se trata de conocer palabras raras,
 * sino de dar deprisa con una que ya se sabe a partir de una pista muy pobre (sus letras
 * sueltas), tanteando sílabas y terminaciones. Vale la palabra buscada y cualquier otra
 * palabra correcta que use exactamente las mismas letras (AMOR, ROMA, MORA, RAMO…).
 *
 * Curva de dificultad (50 niveles), por bandas de longitud de la palabra:
 *    1-6    4 letras       23-30   7 letras       45-50  10 letras
 *    7-14   5 letras       31-37   8 letras
 *   15-22   6 letras       38-44   9 letras
 * Dentro de cada banda:
 *  - el vocabulario pasa de palabras cotidianas a comunes y, al final, a poco frecuentes;
 *  - el plazo por palabra se acorta (cada banda nueva empieza con algo más de margen);
 *  - los dos primeros niveles de la banda (tres en la de 4 letras) dan la primera letra ya
 *    colocada: sirve de apoyo cada vez que las palabras se alargan.
 *
 * Este archivo no importa el diccionario (pesa): el catálogo solo necesita la definición.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { decimal, porcentaje } from '../../nucleo/formato';

export const MIN_LETRAS = 4;
export const MAX_LETRAS = 10;
/** Tramos de frecuencia de las palabras objetivo: 1 cotidianas, 2 comunes, 3 poco frecuentes. */
export const TRAMOS = 3;

export interface ParamsAnagramas {
  /** Letras de la palabra. */
  letras: number;
  /** Vocabulario: 0 = solo palabras cotidianas … 1 = solo palabras poco frecuentes. */
  rareza: number;
  /** Plazo para cada palabra (ms). */
  plazo: number;
  /** La primera letra sale ya colocada. */
  inicial: boolean;
}

/** Bandas: [primer nivel, último nivel, letras, plazo al empezar (s), plazo al terminar (s)]. */
const BANDAS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [1, 6, 4, 18, 14],
  [7, 14, 5, 22, 17],
  [15, 22, 6, 26, 20],
  [23, 30, 7, 30, 24],
  [31, 37, 8, 34, 28],
  [38, 44, 9, 38, 32],
  [45, 50, 10, 42, 36],
];

export function nivelesAnagramas(n: number): ParamsAnagramas {
  const banda = BANDAS.find(([desde, hasta]) => n >= desde && n <= hasta) ?? (n < 1 ? BANDAS[0]! : BANDAS[BANDAS.length - 1]!);
  const [desde, hasta, letras, plazoInicial, plazoFinal] = banda;
  const k = Math.min(1, Math.max(0, (n - desde) / (hasta - desde)));
  return {
    letras,
    rareza: Math.round(k * 100) / 100,
    // Redondeado a medio segundo.
    plazo: Math.round((plazoInicial + (plazoFinal - plazoInicial) * k) * 2) * 500,
    inicial: n - desde < (desde === 1 ? 3 : 2),
  };
}

/** Nombre del vocabulario que corresponde a una rareza. */
export function nombreVocabulario(rareza: number): string {
  return rareza < 0.34 ? 'cotidiano' : rareza < 0.67 ? 'común' : 'poco frecuente';
}

// ───────────────────────────── Letras ─────────────────────────────

const SIN_TILDE: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };

/**
 * Forma con la que se juega: minúsculas y sin tildes ni diéresis. La Ñ se conserva: en
 * español es una letra distinta de la N.
 */
export function normalizar(palabra: string): string {
  const minusculas = palabra.normalize('NFC').toLocaleLowerCase('es');
  let salida = '';
  for (let i = 0; i < minusculas.length; i++) {
    const c = minusculas.charAt(i);
    salida += SIN_TILDE[c] ?? c;
  }
  return salida;
}

/** ¿Es una letra del alfabeto español (ya normalizada)? */
export function esLetra(c: string): boolean {
  return c.length === 1 && ((c >= 'a' && c <= 'z') || c === 'ñ');
}

/** Clave de un conjunto de letras: las mismas letras, en cualquier orden, dan la misma clave. */
export function claveDe(normalizada: string): string {
  return normalizada.split('').sort().join('');
}

/**
 * Reparto entre los tramos de frecuencia para una rareza: con 0 solo sale el tramo 1, con
 * 0,5 solo el 2, con 1 solo el 3, y entre medias se mezclan los dos vecinos.
 */
export function pesosDeTramo(rareza: number): number[] {
  const t = 1 + Math.min(1, Math.max(0, rareza)) * (TRAMOS - 1);
  const pesos: number[] = [];
  for (let j = 1; j <= TRAMOS; j++) pesos.push(Math.max(0, 1 - Math.abs(t - j)));
  return pesos;
}

/** Peso de una palabra en la puntuación: las largas valen más (5 letras = 1). */
export function pesoDePalabra(letras: number): number {
  return letras / 5;
}

/**
 * Pistas que se pueden pedir en una palabra: una por cada tres letras, y siempre de modo
 * que queden al menos dos letras por colocar a mano.
 */
export function pistasMaximas(letras: number, conInicial: boolean): number {
  return Math.max(0, Math.min(Math.ceil(letras / 3), letras - 2 - (conInicial ? 1 : 0)));
}

/**
 * Desordena unas letras. Devuelve el orden en que quedan (índices dentro de `letras`).
 *
 * De varios desórdenes al azar se queda con el que deja menos letras en su sitio, y descarta
 * los que no sirven: el que deja la palabra tal cual y los que `prohibida` rechaza (los que
 * ya forman una palabra válida: la bandeja nunca enseña la solución).
 */
export function desordenar(azar: Azar, letras: string, prohibida: (orden: string) => boolean): number[] {
  const n = letras.length;
  const base: number[] = [];
  for (let i = 0; i < n; i++) base.push(i);
  let mejor: number[] | null = null;
  let fijasMejor = Infinity;
  for (let intento = 0; intento < 24; intento++) {
    const orden = azar.barajado(base);
    let texto = '';
    let fijas = 0;
    for (let h = 0; h < n; h++) {
      const c = letras.charAt(orden[h]!);
      texto += c;
      if (c === letras.charAt(h)) fijas++;
    }
    if (texto === letras || prohibida(texto)) continue;
    if (fijas < fijasMejor) {
      mejor = orden;
      fijasMejor = fijas;
      if (fijas === 0) break;
    }
  }
  if (mejor) return mejor;
  // Sin suerte (letras casi todas iguales o todo prohibido): se gira una posición.
  return base.map((_, h) => (h + 1) % n);
}

/** Texto que forman unas letras en un orden dado. */
export function ordenar(letras: string, orden: readonly number[]): string {
  let texto = '';
  for (const i of orden) texto += letras.charAt(i);
  return texto;
}

// ───────────────────────────── Definición ─────────────────────────────

export const anagramas: GameDefinition<ParamsAnagramas> = {
  id: 'anagramas',
  numero: 23,
  nombre: 'Anagramas',
  categoria: 'lenguaje',
  area: 'lenguaje',
  lema: 'Ordena las letras y forma la palabra.',
  descripcion:
    'Aparecen desordenadas las letras de una palabra. Colócalas en orden antes de que se agote el plazo: vale la palabra buscada y cualquier otra correcta que use todas las letras. Las tildes no cuentan al formarla.',
  entrena:
    'Acceso al vocabulario y ortografía: encontrar una palabra a partir de sus letras sueltas obliga a tantear sílabas y a rebuscar deprisa entre las palabras que ya conoces.',
  base: 'Resolución de anagramas, una tarea clásica en el estudio del acceso al léxico.',
  instrucciones: [
    'Las letras de una palabra aparecen desordenadas.',
    'Colócalas en orden: toca cada letra o tecléala.',
    'Vale cualquier palabra correcta que use todas las letras.',
    'Si te atascas, pide una pista o baraja las letras.',
  ],
  controles: {
    tactil: 'Toca las letras en orden; toca una colocada para quitarla',
    teclado: 'Letras para colocar · Retroceso borra · Espacio baraja · Tab da una pista · → pasa',
  },
  duracion: 90,
  adaptacion: 'ensayo',
  // Una palabra lleva varios segundos: hay pocos ensayos por partida y cada uno pesa más.
  // (Con 1, una palabra sin resolver baja 4 niveles: media banda, no una entera.)
  pasoEscalera: 1,
  // La evaluación empieza en la banda de 5 letras, con palabras cotidianas y la primera letra
  // puesta. El nivel 6 general caería en el final de la banda de 4: solo palabras poco frecuentes.
  nivelPrueba: 7,
  // Cortar una palabra a medias no enseña nada: se deja terminar la que está en curso.
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 40, premio: 6, castigo: 3 },
  ensayosZen: 12,
  aciertosTutorial: 2,
  niveles: nivelesAnagramas,
  columnas: [
    { titulo: 'Palabras', valor: (p) => `${p.letras} letras` },
    { titulo: 'Vocabulario', valor: (p) => nombreVocabulario(p.rareza) },
    { titulo: 'Plazo', valor: (p) => `${decimal(p.plazo / 1000, p.plazo % 1000 === 0 ? 0 : 1)} s por palabra` },
    { titulo: 'Apoyo', valor: (p) => (p.inicial ? 'primera letra colocada' : 'sin letra de apoyo') },
  ],
  notaNiveles:
    'La dificultad avanza por bandas según la longitud de la palabra (4 letras en los niveles 1-6, 5 en 7-14, 6 en 15-22, 7 en 23-30, 8 en 31-37, 9 en 38-44 y 10 en 45-50). Dentro de cada banda el vocabulario pasa de cotidiano a poco frecuente y el plazo se acorta; al ganar una letra, el vocabulario vuelve a ser cotidiano, el plazo se alarga y los dos primeros niveles dan la primera letra ya colocada.',
  metricas: [
    {
      clave: 'porMinuto',
      titulo: 'Palabras por minuto',
      formato: (v) => decimal(v, 1),
      ayuda: 'Palabras resueltas por cada minuto de juego.',
    },
    {
      clave: 'letrasMax',
      titulo: 'Palabra más larga',
      formato: (v) => `${Math.round(v)} letras`,
      ayuda: 'La palabra más larga que has ordenado sin pedir pistas.',
    },
    {
      clave: 'segundosPalabra',
      titulo: 'Tiempo por palabra',
      formato: (v) => `${decimal(v, 1)} s`,
      ayuda: 'Lo que tardas de media en ordenar una palabra.',
      menorEsMejor: true,
    },
    {
      clave: 'aLaPrimera',
      titulo: 'A la primera',
      formato: porcentaje,
      ayuda: 'Palabras resueltas sin pistas y sin ningún intento fallido.',
    },
  ],
  cargar: () => import('./juego'),
};
