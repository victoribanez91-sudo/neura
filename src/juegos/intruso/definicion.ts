/**
 * Juego 8 · Intruso (atención selectiva: búsqueda visual).
 *
 * Tarea de búsqueda visual (Treisman y Gelade, 1980): entre muchas figuras iguales hay una
 * distinta y hay que encontrarla cuanto antes. Si el intruso se distingue por un rasgo
 * sencillo «salta a la vista» por muchas figuras que haya; si hay que combinar rasgos o fijarse
 * en un detalle, toca recorrer la pantalla y el tiempo crece con cada figura añadida. Esa
 * pendiente (milisegundos por figura) es la medida clásica de lo eficiente que es la búsqueda.
 *
 * Curva de dificultad (50 niveles):
 *  - hay más figuras entre las que buscar (6 → 40);
 *  - el plazo baja de 6 s a 2,5 s;
 *  - la diferencia es cada vez más difícil de ver:
 *      1-9    el intruso tiene otra forma y otro color;
 *      10-21  solo cambia una cosa: la forma o el color;
 *      22-35  búsqueda por conjunción: hay dos tipos de figura y el intruso mezcla la forma
 *             de unas con el color de las otras;
 *      36-50  misma forma y mismo color, pero girada o con otro relleno.
 */
import type { Forma, Relleno } from '../../motor/figuras';
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, segundos } from '../../nucleo/formato';

export interface ParamsIntruso {
  /** Figuras en pantalla. */
  elementos: number;
  /** Tiempo para encontrar al intruso (ms). */
  limite: number;
  /**
   * En qué se distingue el intruso: 1 forma y color; 2 forma o color; 3 conjunción de forma
   * y color; 4 giro o relleno.
   */
  tipo: number;
}

export const MAX_ELEMENTOS = 40;

export function nivelesIntruso(n: number): ParamsIntruso {
  return {
    elementos: Math.round(escalar(n, 1, 50, 6, MAX_ELEMENTOS)),
    limite: Math.round(escalar(n, 1, 50, 6000, 2500) / 10) * 10,
    tipo: n < 10 ? 1 : n < 22 ? 2 : n < 36 ? 3 : 4,
  };
}

const NOMBRE_TIPO = ['', 'Otra forma y color', 'Otra forma o color', 'Conjunción', 'Giro o relleno'];

// ───────────────────────────── Generación de la búsqueda ─────────────────────────────

/** Las ocho primeras son muy distintas entre sí: son las que se usan cuando la forma distingue. */
export const FORMAS_INTRUSO: readonly Forma[] = [
  'circulo',
  'cuadrado',
  'triangulo',
  'estrella',
  'rombo',
  'cruz',
  'hexagono',
  'pentagono',
  'corazon',
  'gota',
  'luna',
  'rayo',
];
const FORMAS_DISTINTAS = 8;
const COLORES_EN_JUEGO = 6;

export const RELLENOS_INTRUSO: readonly Relleno[] = ['solido', 'hueco', 'tenue', 'punto'];
/** Parejas de relleno [el de todas, el del intruso] que se distinguen, pero hay que fijarse. */
const PARES_RELLENO: ReadonlyArray<readonly [number, number]> = [
  [0, 2],
  [2, 0],
  [1, 3],
  [3, 1],
];

/**
 * Giro (en radianes) con el que cada forma se ve claramente distinta de sí misma. El círculo
 * no tiene: girado es idéntico.
 */
export const GIRO_VISIBLE: Record<Forma, number> = {
  circulo: 0,
  cuadrado: Math.PI / 4,
  triangulo: Math.PI,
  rombo: Math.PI / 2,
  estrella: Math.PI / 5,
  hexagono: Math.PI / 6,
  cruz: Math.PI / 4,
  pentagono: Math.PI / 5,
  corazon: Math.PI,
  luna: Math.PI,
  gota: Math.PI,
  rayo: Math.PI / 2,
};

/** Una figura: índices en `FORMAS_INTRUSO`, en la paleta y en `RELLENOS_INTRUSO`, y su giro. */
export interface FiguraIntruso {
  forma: number;
  color: number;
  relleno: number;
  giro: number;
}

export interface Busqueda {
  figuras: FiguraIntruso[];
  /** Posición del intruso dentro de `figuras`. */
  intruso: number;
  /** El color sirve para distinguir figuras (en modo daltónico se añaden marcas de forma). */
  usaColor: boolean;
}

function otro(azar: Azar, valor: number, total: number): number {
  return (valor + azar.entero(1, total - 1)) % total;
}

/** Genera un conjunto de `elementos` figuras con un único intruso del tipo indicado. */
export function generarBusqueda(azar: Azar, elementos: number, tipo: number): Busqueda {
  const n = Math.max(2, Math.floor(elementos));
  const formaA = azar.entero(0, FORMAS_DISTINTAS - 1);
  const formaB = otro(azar, formaA, FORMAS_DISTINTAS);
  const colorA = azar.entero(0, COLORES_EN_JUEGO - 1);
  const colorB = otro(azar, colorA, COLORES_EN_JUEGO);

  let comun: FiguraIntruso = { forma: formaA, color: colorA, relleno: 0, giro: 0 };
  /** Segundo tipo de figura (solo en la búsqueda por conjunción). */
  let segunda: FiguraIntruso | null = null;
  let raro: FiguraIntruso;
  let usaColor = true;

  if (tipo <= 1) {
    raro = { forma: formaB, color: colorB, relleno: 0, giro: 0 };
  } else if (tipo === 2) {
    if (azar.probabilidad(0.5)) {
      raro = { ...comun, color: colorB };
    } else {
      raro = { ...comun, forma: formaB };
      usaColor = false;
    }
  } else if (tipo === 3) {
    segunda = { forma: formaB, color: colorB, relleno: 0, giro: 0 };
    raro = azar.probabilidad(0.5)
      ? { forma: formaA, color: colorB, relleno: 0, giro: 0 }
      : { forma: formaB, color: colorA, relleno: 0, giro: 0 };
  } else {
    usaColor = false;
    if (azar.probabilidad(0.5)) {
      // Girada: vale cualquier forma menos el círculo.
      const forma = azar.entero(1, FORMAS_INTRUSO.length - 1);
      comun = { forma, color: colorA, relleno: 0, giro: 0 };
      raro = { ...comun, giro: GIRO_VISIBLE[FORMAS_INTRUSO[forma]!] };
    } else {
      const [deTodas, delRaro] = azar.elegir(PARES_RELLENO);
      comun = { forma: azar.entero(0, FORMAS_INTRUSO.length - 1), color: colorA, relleno: deTodas, giro: 0 };
      raro = { ...comun, relleno: delRaro };
    }
  }

  // Los distractores (mitad y mitad si hay dos tipos), barajados, y el intruso en un sitio al azar.
  const distractores: FiguraIntruso[] = [];
  for (let i = 0; i < n - 1; i++) distractores.push(segunda && i % 2 === 1 ? segunda : comun);
  azar.barajar(distractores);
  const intruso = azar.entero(0, n - 1);
  const figuras = distractores.slice(0, intruso);
  figuras.push(raro);
  for (let i = intruso; i < distractores.length; i++) figuras.push(distractores[i]!);
  return { figuras, intruso, usaColor };
}

export const intruso: GameDefinition<ParamsIntruso> = {
  id: 'intruso',
  numero: 8,
  nombre: 'Intruso',
  categoria: 'atencion',
  area: 'atencion',
  otrasAreas: ['velocidad'],
  lema: 'Encuentra la figura que no es como las demás.',
  descripcion:
    'Todas las figuras son iguales menos una. Encuéntrala y tócala cuanto antes. Al principio salta a la vista; después hay que fijarse en la combinación de forma y color, en el giro o en el relleno.',
  entrena:
    'Atención selectiva y búsqueda visual: recorrer una escena con orden y dar con lo que importa entre muchos elementos parecidos.',
  base: 'Tarea de búsqueda visual (Treisman y Gelade, 1980): búsqueda por un rasgo y por conjunción de rasgos.',
  instrucciones: [
    'Todas las figuras son iguales menos una: el intruso.',
    'Tócalo en cuanto lo veas.',
    'Si tocas otra figura o se acaba el tiempo, cuenta como fallo.',
  ],
  controles: { tactil: 'Toca el intruso', teclado: 'Flechas para moverte y Espacio para elegir' },
  duracion: 75,
  adaptacion: 'ensayo',
  pasoEscalera: 0.5,
  alAgotar: 'cortar',
  contrarreloj: { inicio: 30, premio: 2, castigo: 4 },
  ensayosZen: 30,
  niveles: nivelesIntruso,
  columnas: [
    { titulo: 'Figuras', valor: (p) => `${p.elementos} figuras` },
    { titulo: 'Plazo', valor: (p) => segundos(p.limite, 1) },
    { titulo: 'Diferencia', valor: (p) => NOMBRE_TIPO[p.tipo] ?? NOMBRE_TIPO[1]! },
  ],
  metricas: [
    {
      clave: 'msPorElemento',
      titulo: 'Tiempo por figura',
      formato: milisegundos,
      ayuda: 'Tu tiempo de respuesta repartido entre las figuras que había: la «pendiente de búsqueda». Cuanto menor, más eficiente.',
      menorEsMejor: true,
    },
    {
      clave: 'elementosMax',
      titulo: 'Máximo con acierto',
      formato: (v) => `${Math.round(v)} figuras`,
      ayuda: 'El conjunto más grande en el que encontraste al intruso a tiempo.',
    },
  ],
  cargar: () => import('./juego'),
};
