/**
 * Juego 18 · Lluvia de cálculos (cálculo mental).
 *
 * Fluidez aritmética a contrarreloj: caen operaciones y hay que escribir su resultado antes
 * de que toquen el suelo. No hay que confirmar: en cuanto lo escrito coincide con el
 * resultado de una gota, esa gota estalla. Mide la soltura con la que se recuperan
 * resultados y se opera de cabeza, y —cuando caen varias a la vez— cómo se reparte la
 * atención entre ellas.
 *
 * Curva de dificultad (50 niveles), por tramos de operaciones:
 *    1-8   sumas                      25-34  las cuatro operaciones (divisiones exactas)
 *    9-16  sumas y restas             35-44  operaciones de dos pasos (a + b − c, a × b + c…)
 *   17-24  tablas de multiplicar      45-50  números mayores
 * Dentro de cada tramo los números crecen. Además, en toda la escala las gotas caen más
 * deprisa (9 s → 4,5 s), salen más seguidas (una cada 3,5 s → 1,6 s) y coinciden más en
 * pantalla (1 → 4 a la vez). Los resultados son siempre enteros y nunca negativos.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar, limitar } from '../../nucleo/estadistica';
import { milisegundos, segundos } from '../../nucleo/formato';

export interface ParamsLluvia {
  /** Tramo de operaciones (1-6; ver `NOMBRE_TIPO`). */
  tipo: number;
  /** Tamaño de los números dentro del tramo (0 = los más pequeños, 1 = los mayores). */
  rango: number;
  /** Tiempo que tarda una gota en llegar al suelo (ms). */
  caida: number;
  /** Tiempo entre una gota y la siguiente (ms). */
  intervalo: number;
  /** Máximo de gotas a la vez. */
  simultaneas: number;
}

/** Tramos: [primer nivel, último nivel, tipo de operaciones]. */
const TRAMOS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 8, 1],
  [9, 16, 2],
  [17, 24, 3],
  [25, 34, 4],
  [35, 44, 5],
  [45, 50, 6],
];

export const NOMBRE_TIPO: readonly string[] = [
  '',
  'Sumas',
  'Sumas y restas',
  'Tablas de multiplicar',
  'Las cuatro operaciones',
  'Dos pasos',
  'Números mayores',
];

export function nivelesLluvia(n: number): ParamsLluvia {
  const tramo = TRAMOS.find(([desde, hasta]) => n >= desde && n <= hasta) ?? TRAMOS[TRAMOS.length - 1]!;
  const [desde, hasta, tipo] = tramo;
  return {
    tipo,
    rango: Math.round(limitar((n - desde) / (hasta - desde), 0, 1) * 100) / 100,
    caida: Math.round(escalar(n, 1, 50, 9000, 4500) / 100) * 100,
    intervalo: Math.round(escalar(n, 1, 50, 3500, 1600) / 50) * 50,
    simultaneas: n < 10 ? 1 : n < 22 ? 2 : n < 36 ? 3 : 4,
  };
}

/** Cifras del resultado más largo que puede salir (para el visor). */
export const MAX_CIFRAS = 4;

export interface Operacion {
  /** Lo que se lee en la gota: «7 + 8», «6 × 4 − 5». */
  texto: string;
  resultado: number;
}

function sumar(azar: Azar, min: number, max: number): Operacion {
  const a = azar.entero(min, max);
  const b = azar.entero(min, max);
  return { texto: `${a} + ${b}`, resultado: a + b };
}

/** Resta con resultado ≥ 0. */
function restar(azar: Azar, max: number): Operacion {
  const b = azar.entero(1, max - 1);
  const a = azar.entero(b, max);
  return { texto: `${a} − ${b}`, resultado: a - b };
}

function multiplicar(azar: Azar, maxA: number, maxB: number): Operacion {
  const a = azar.entero(2, maxA);
  const b = azar.entero(2, maxB);
  // El factor grande sale unas veces delante y otras detrás.
  return azar.probabilidad(0.5) ? { texto: `${a} × ${b}`, resultado: a * b } : { texto: `${b} × ${a}`, resultado: a * b };
}

/** División exacta: se parte del cociente para que siempre salga entera. */
function dividir(azar: Azar, minCociente: number, maxCociente: number, maxDivisor: number): Operacion {
  const divisor = azar.entero(2, maxDivisor);
  const cociente = azar.entero(minCociente, maxCociente);
  return { texto: `${divisor * cociente} ÷ ${divisor}`, resultado: cociente };
}

/**
 * Genera una operación del tramo `tipo` (1-6). `rango` (0..1) hace crecer los números dentro
 * del tramo. El resultado es siempre un entero ≥ 0.
 */
export function generarOperacion(azar: Azar, tipo: number, rango: number): Operacion {
  const r = limitar(rango, 0, 1);
  switch (Math.round(tipo)) {
    case 1:
      // Sumas: de una cifra hasta números de dos cifras bajos.
      return sumar(azar, 1, 9 + Math.round(11 * r));
    case 2: {
      const max = 15 + Math.round(35 * r);
      return azar.probabilidad(0.5) ? sumar(azar, 2, max) : restar(azar, max);
    }
    case 3:
      // Tablas: primero hasta la del 5, al final hasta la del 12.
      return multiplicar(azar, 5 + Math.round(7 * r), 9);
    case 4: {
      const max = 30 + Math.round(69 * r);
      switch (azar.ponderado([1, 1, 1.5, 1.5])) {
        case 0:
          return sumar(azar, 5, max);
        case 1:
          return restar(azar, max);
        case 2:
          return multiplicar(azar, 12, 9);
        default:
          return dividir(azar, 2, 6 + Math.round(6 * r), 9);
      }
    }
    case 5: {
      const max = 20 + Math.round(40 * r);
      switch (azar.entero(0, 3)) {
        case 0: {
          const a = azar.entero(3, max);
          const b = azar.entero(3, max);
          const c = azar.entero(1, a + b);
          return { texto: `${a} + ${b} − ${c}`, resultado: a + b - c };
        }
        case 1: {
          const b = azar.entero(1, max - 1);
          const a = azar.entero(b, max);
          const c = azar.entero(1, max);
          return { texto: `${a} − ${b} + ${c}`, resultado: a - b + c };
        }
        case 2: {
          const a = azar.entero(2, 9);
          const b = azar.entero(2, 9);
          const c = azar.entero(1, 9 + Math.round(21 * r));
          return { texto: `${a} × ${b} + ${c}`, resultado: a * b + c };
        }
        default: {
          const a = azar.entero(2, 9);
          const b = azar.entero(2, 9);
          const c = azar.entero(1, a * b);
          return { texto: `${a} × ${b} − ${c}`, resultado: a * b - c };
        }
      }
    }
    default:
      switch (azar.entero(0, 4)) {
        case 0: {
          // Dos cifras por una.
          const a = azar.entero(11, 19 + Math.round(30 * r));
          const b = azar.entero(2, 9);
          return { texto: `${a} × ${b}`, resultado: a * b };
        }
        case 1: {
          const max = 40 + Math.round(59 * r);
          const a = azar.entero(11, max);
          const b = azar.entero(11, max);
          const c = azar.entero(11, max);
          return { texto: `${a} + ${b} + ${c}`, resultado: a + b + c };
        }
        case 2:
          // Cociente de dos cifras.
          return dividir(azar, 11, 20 + Math.round(20 * r), 9);
        case 3: {
          const a = azar.entero(100, 150 + Math.round(350 * r));
          const b = azar.entero(11, 99);
          return { texto: `${a} − ${b}`, resultado: a - b };
        }
        default: {
          const a = azar.entero(6, 12 + Math.round(8 * r));
          const b = azar.entero(3, 9);
          const c = azar.entero(11, 60);
          return { texto: `${a} × ${b} + ${c}`, resultado: a * b + c };
        }
      }
  }
}

export const lluvia: GameDefinition<ParamsLluvia> = {
  id: 'lluvia',
  numero: 18,
  nombre: 'Lluvia de cálculos',
  categoria: 'razonamiento',
  area: 'calculo',
  otrasAreas: ['velocidad'],
  lema: 'Resuelve cada operación antes de que toque el suelo.',
  descripcion:
    'Caen operaciones desde lo alto. Escribe el resultado y la gota estalla sola: no hace falta confirmar. Si una llega al suelo, se pierde.',
  entrena:
    'Cálculo mental con soltura: recuperar resultados y operar deprisa mientras repartes la atención entre varias operaciones.',
  base: 'Tareas de fluidez aritmética con límite de tiempo.',
  instrucciones: [
    'Mira la operación que cae.',
    'Escribe su resultado con el teclado numérico.',
    'Si te equivocas de cifra, bórrala antes de completar el número.',
  ],
  controles: { tactil: 'Teclado numérico en pantalla', teclado: 'Teclas de números y Retroceso' },
  duracion: 75,
  adaptacion: 'ensayo',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 30, premio: 2, castigo: 4 },
  ensayosZen: 25,
  niveles: nivelesLluvia,
  columnas: [
    { titulo: 'Operaciones', valor: (p) => NOMBRE_TIPO[p.tipo] ?? 'Operaciones' },
    { titulo: 'Caída', valor: (p) => `cae en ${segundos(p.caida, 1)}` },
    { titulo: 'Ritmo', valor: (p) => `una cada ${segundos(p.intervalo, 1)}` },
    { titulo: 'A la vez', valor: (p) => (p.simultaneas === 1 ? 'de una en una' : `hasta ${p.simultaneas} a la vez`) },
  ],
  metricas: [
    {
      clave: 'porMinuto',
      titulo: 'Operaciones por minuto',
      formato: (v) => String(Math.round(v)),
      ayuda: 'Operaciones resueltas por minuto: tu ritmo de cálculo.',
    },
    { clave: 'trMedio', titulo: 'Tiempo por operación', formato: milisegundos, menorEsMejor: true },
  ],
  cargar: () => import('./juego'),
};
