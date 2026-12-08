/**
 * Juego 24 · Palabra exacta (precisión léxica y acceso al vocabulario).
 *
 * Una pregunta y cuatro palabras muy cercanas entre sí; solo una es la exacta. Hay cuatro
 * tipos de pregunta, siempre con su rótulo a la vista:
 *  - definición → palabra («Hablar en voz muy baja»);
 *  - frase con hueco → la palabra que encaja por matiz o por uso («El juez ___ al acusado»);
 *  - sinónimo más cercano de una palabra;
 *  - antónimo de una palabra (entre las opciones suele haber un sinónimo: hay que atender a
 *    lo que se pide, no solo a la familia de la palabra).
 *
 * Las incorrectas son casi sinónimos, palabras de la misma familia o que suenan parecido
 * (prescribir / proscribir, infligir / infringir…). Las preguntas salen de un banco propio
 * (`banco.ts`), repartido en cinco tramos de vocabulario: cotidiano, general, culto, selecto
 * y erudito.
 *
 * Curva de dificultad (50 niveles):
 *  - la mezcla de tramos se desplaza poco a poco del cotidiano al erudito (siempre se cuela
 *    algo del tramo vecino, de modo que no hay saltos bruscos);
 *  - el plazo de una pregunta media baja de 12 s a 7 s; las preguntas largas dan algo más
 *    de tiempo y las de una sola palabra, algo menos (ver `plazoDe`);
 *  - los niveles 1-3 solo traen definiciones y frases; desde el 4 entran los sinónimos y
 *    desde el 8 los antónimos, cada vez más frecuentes.
 *
 * Este archivo es puro y ligero: NO importa el banco de preguntas (el catálogo de juegos se
 * carga al arrancar la app; el banco, solo al jugar).
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar, limitar } from '../../nucleo/estadistica';
import { decimal, segundos } from '../../nucleo/formato';

/** Tipos de pregunta: definición, frase con hueco, sinónimo y antónimo. */
export type TipoPregunta = 'def' | 'hueco' | 'sin' | 'ant';

export const TIPOS: readonly TipoPregunta[] = ['def', 'hueco', 'sin', 'ant'];

/** Tramos de vocabulario, del más corriente al más culto. */
export const TRAMOS = 5;

export const NOMBRE_TRAMO: readonly string[] = ['Cotidiano', 'General', 'Culto', 'Selecto', 'Erudito'];

export interface ParamsPalabra {
  /** Centro de la mezcla de tramos de vocabulario (1 = cotidiano … 5 = erudito). */
  tramo: number;
  /** Plazo de una pregunta de longitud media (ms). */
  limite: number;
  /** Proporción de frases con hueco. */
  huecos: number;
  /** Proporción de preguntas de sinónimo. */
  sinonimos: number;
  /** Proporción de preguntas de antónimo. El resto, hasta 1, son definiciones. */
  antonimos: number;
}

export function nivelesPalabra(n: number): ParamsPalabra {
  return {
    tramo: Math.round(escalar(n, 1, 50, 1, 5) * 100) / 100,
    limite: Math.round(escalar(n, 1, 50, 12000, 7000) / 10) * 10,
    huecos: Math.round(escalar(n, 1, 50, 0.3, 0.35) * 100) / 100,
    sinonimos: n < 4 ? 0 : Math.round(escalar(n, 4, 50, 0.12, 0.2) * 100) / 100,
    antonimos: n < 8 ? 0 : Math.round(escalar(n, 8, 50, 0.1, 0.2) * 100) / 100,
  };
}

/** Anchura (en tramos) de la campana con la que se mezclan los tramos vecinos. */
const ANCHO_MEZCLA = 1.5;

/**
 * Probabilidad de cada tramo (índice 0 = tramo 1) cuando la mezcla está centrada en
 * `centro`: el tramo más cercano manda y los vecinos entran en menor proporción.
 */
export function pesosDeTramo(centro: number): number[] {
  const pesos: number[] = [];
  let total = 0;
  for (let t = 1; t <= TRAMOS; t++) {
    const w = Math.max(0, 1 - Math.abs(t - centro) / ANCHO_MEZCLA);
    pesos.push(w);
    total += w;
  }
  if (total <= 0) {
    // Centro fuera de rango: todo al tramo más cercano.
    pesos[limitar(Math.round(centro), 1, TRAMOS) - 1] = 1;
    total = 1;
  }
  for (let i = 0; i < pesos.length; i++) pesos[i] = pesos[i]! / total;
  return pesos;
}

/**
 * Plazo (ms) de una pregunta concreta: el del nivel, ajustado a lo que hay que leer. Un
 * enunciado de unas 40 letras da el plazo tal cual; uno muy largo, hasta un 30 % más; una
 * sola palabra (sinónimos y antónimos), un 25 % menos.
 */
export function plazoDe(limite: number, letras: number): number {
  return Math.round(limite * limitar(0.72 + letras / 150, 0.75, 1.3));
}

/** Peso de un acierto en la puntuación: las palabras de tramos altos valen más. */
export function pesoDeTramo(tramo: number): number {
  return 0.85 + 0.15 * limitar(tramo, 1, TRAMOS);
}

/** Cómo se cuenta al jugador la mezcla de tramos de un nivel: «General y culto». */
export function mezclaDeTramos(centro: number): string {
  const c = limitar(centro, 1, TRAMOS);
  const bajo = Math.floor(c);
  const resto = c - bajo;
  if (resto < 0.25 || bajo >= TRAMOS) return NOMBRE_TRAMO[bajo - 1]!;
  if (resto > 0.75) return NOMBRE_TRAMO[bajo]!;
  return `${NOMBRE_TRAMO[bajo - 1]!} y ${NOMBRE_TRAMO[bajo]!.toLowerCase()}`;
}

export const palabra: GameDefinition<ParamsPalabra> = {
  id: 'palabra',
  numero: 24,
  nombre: 'Palabra exacta',
  categoria: 'lenguaje',
  area: 'lenguaje',
  lema: 'Elige la palabra que dice justo eso.',
  descripcion:
    'Verás una definición, una frase con un hueco o una palabra suelta, y cuatro opciones muy parecidas entre sí. Solo una es la exacta: elígela antes de que se acabe el tiempo.',
  entrena:
    'Precisión léxica y rapidez de acceso al vocabulario: distinguir matices entre palabras cercanas y dar con la justa sin rodeos.',
  base: 'Pruebas de vocabulario de elección múltiple: definiciones, sinónimos, antónimos y frases incompletas.',
  instrucciones: [
    'Lee la definición o la frase con hueco.',
    'Elige, entre las cuatro palabras, la que encaja exactamente.',
    'Mira siempre el rótulo: a veces se pide un sinónimo y a veces lo contrario.',
  ],
  controles: { tactil: 'Toca la palabra', teclado: 'Teclas 1 a 4' },
  duracion: 90,
  adaptacion: 'ensayo',
  // Una docena de preguntas por partida: con un paso de un nivel por acierto, la escalera
  // encuentra el tramo de vocabulario de cada persona en dos o tres partidas.
  pasoEscalera: 1,
  // Nadie debería quedarse con una frase a medio leer: la pregunta en curso se termina.
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 45, premio: 4, castigo: 5 },
  ensayosZen: 15,
  aciertosTutorial: 2,
  niveles: nivelesPalabra,
  columnas: [
    { titulo: 'Vocabulario', valor: (p) => mezclaDeTramos(p.tramo) },
    {
      titulo: 'Preguntas',
      valor: (p) => (p.antonimos > 0 ? 'Con sinónimos y antónimos' : p.sinonimos > 0 ? 'Con sinónimos' : 'Definiciones y frases'),
    },
    { titulo: 'Plazo', valor: (p) => segundos(p.limite, 1) },
  ],
  metricas: [
    {
      clave: 'tramoMedio',
      titulo: 'Vocabulario acertado',
      formato: (v) => `${decimal(v, 1)} de ${TRAMOS}`,
      ayuda: 'Dificultad media de las palabras que has acertado: 1 es vocabulario cotidiano y 5, erudito.',
    },
    {
      clave: 'tramoMax',
      titulo: 'Palabra más difícil',
      formato: (v) => NOMBRE_TRAMO[limitar(Math.round(v), 1, TRAMOS) - 1]!,
      ayuda: 'El tramo de vocabulario más alto en el que has acertado alguna pregunta.',
    },
    {
      clave: 'trMedio',
      titulo: 'Tiempo por acierto',
      formato: (v) => segundos(v, 1),
      ayuda: 'Lo que tardas, de media, en dar con la palabra exacta.',
      menorEsMejor: true,
    },
  ],
  cargar: () => import('./juego'),
};
