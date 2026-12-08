/**
 * Juego 4 · ¿Qué ha cambiado? (memoria visual a corto plazo).
 *
 * Tarea de detección de cambios (Luck y Vogel, 1997): se ve un conjunto de figuras, hay una
 * pausa en blanco y vuelven a aparecer con una sola distinta. Para decir cuál es hay que
 * haber retenido el conjunto entero durante la pausa, sin poder repasarlo con palabras: mide
 * cuántos objetos caben a la vez en la memoria visual.
 *
 * Curva de dificultad (50 niveles):
 *  - hay más figuras que retener (3 → 10);
 *  - se ven durante menos tiempo (2,5 s → 0,9 s) y la pausa en blanco se alarga
 *    (0,9 s → 1,5 s);
 *  - el cambio es cada vez más sutil: al principio cambian forma y color a la vez; desde el
 *    nivel 12, solo una de las dos cosas; desde el 26, la forma cambia a otra parecida; y
 *    desde el 40 puede cambiar solo el relleno.
 */
import type { Forma, Relleno } from '../../motor/figuras';
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { decimal, segundos } from '../../nucleo/formato';

export interface ParamsCambio {
  /** Figuras en pantalla. */
  elementos: number;
  /** Tiempo que se ven antes de la pausa (ms). */
  exposicion: number;
  /** Pausa en blanco (ms). */
  retencion: number;
  /**
   * Cómo de sutil es el cambio: 0 forma y color a la vez; 1 solo forma o solo color;
   * 2 forma parecida o color; 3 solo relleno o forma parecida.
   */
  sutileza: number;
}

export const MAX_ELEMENTOS = 10;

export function nivelesCambio(n: number): ParamsCambio {
  return {
    elementos: Math.min(MAX_ELEMENTOS, 3 + Math.floor((n - 1) / 7)),
    exposicion: Math.round(escalar(n, 1, 50, 2500, 900) / 10) * 10,
    retencion: Math.round(escalar(n, 1, 50, 900, 1500) / 10) * 10,
    sutileza: n < 12 ? 0 : n < 26 ? 1 : n < 40 ? 2 : 3,
  };
}

const NOMBRE_SUTILEZA = ['Forma y color', 'Forma o color', 'Forma parecida', 'Relleno o forma parecida'];

// ───────────────────────────── Figuras y cambios ─────────────────────────────

/** De más distintas a más parecidas: los niveles bajos usan solo las primeras. */
export const FORMAS_CAMBIO: readonly Forma[] = [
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

export const RELLENOS_CAMBIO: readonly Relleno[] = ['solido', 'hueco', 'tenue', 'punto'];

/** Formas con las que se confunde cada una (para los cambios sutiles). */
export const PARECIDAS: Record<Forma, readonly Forma[]> = {
  circulo: ['hexagono', 'pentagono'],
  hexagono: ['pentagono', 'circulo'],
  pentagono: ['hexagono', 'circulo'],
  cuadrado: ['rombo'],
  rombo: ['cuadrado'],
  triangulo: ['gota'],
  gota: ['triangulo', 'corazon'],
  corazon: ['gota'],
  estrella: ['cruz'],
  cruz: ['estrella'],
  luna: ['rayo'],
  rayo: ['luna'],
};

/** Una figura: índices en `FORMAS_CAMBIO`, en la paleta de colores y en `RELLENOS_CAMBIO`. */
export interface FiguraCambio {
  forma: number;
  color: number;
  relleno: number;
}

/** Cuántas formas y colores distintos hay en juego según la sutileza del cambio. */
export function formasEnJuego(sutileza: number): number {
  return sutileza <= 0 ? 6 : sutileza === 1 ? 8 : FORMAS_CAMBIO.length;
}

export function coloresEnJuego(sutileza: number): number {
  return sutileza <= 0 ? 4 : sutileza === 1 ? 5 : 6;
}

function iguales(a: FiguraCambio, b: FiguraCambio): boolean {
  return a.forma === b.forma && a.color === b.color && a.relleno === b.relleno;
}

/** Conjunto inicial de figuras (se procura que no haya dos idénticas). */
export function generarFiguras(azar: Azar, elementos: number, sutileza: number): FiguraCambio[] {
  const formas = formasEnJuego(sutileza);
  const colores = coloresEnJuego(sutileza);
  const figuras: FiguraCambio[] = [];
  for (let i = 0; i < elementos; i++) {
    let figura: FiguraCambio = { forma: 0, color: 0, relleno: 0 };
    for (let intento = 0; intento < 12; intento++) {
      figura = {
        forma: azar.entero(0, formas - 1),
        color: azar.entero(0, colores - 1),
        // Solo cuando el relleno puede ser lo que cambie hay rellenos variados de partida.
        relleno: sutileza >= 3 ? azar.entero(0, RELLENOS_CAMBIO.length - 1) : 0,
      };
      const candidata = figura;
      if (!figuras.some((f) => iguales(f, candidata))) break;
    }
    figuras.push(figura);
  }
  return figuras;
}

/** Otro valor distinto de `valor` entre `total` posibles. */
function otro(azar: Azar, valor: number, total: number): number {
  return (valor + azar.entero(1, total - 1)) % total;
}

/** Cambia la forma por otra que se le parece. */
function aParecida(azar: Azar, figura: FiguraCambio): FiguraCambio {
  const nombre = azar.elegir(PARECIDAS[FORMAS_CAMBIO[figura.forma]!]);
  return { ...figura, forma: FORMAS_CAMBIO.indexOf(nombre) };
}

/**
 * Devuelve la figura cambiada. Siempre es distinta de la original y cambia justo lo que
 * corresponde a la sutileza (ver `ParamsCambio.sutileza`).
 */
export function aplicarCambio(azar: Azar, figura: FiguraCambio, sutileza: number): FiguraCambio {
  const formas = formasEnJuego(sutileza);
  const colores = coloresEnJuego(sutileza);
  if (sutileza <= 0) {
    return { forma: otro(azar, figura.forma, formas), color: otro(azar, figura.color, colores), relleno: figura.relleno };
  }
  if (sutileza === 1) {
    return azar.probabilidad(0.5)
      ? { ...figura, color: otro(azar, figura.color, colores) }
      : { ...figura, forma: otro(azar, figura.forma, formas) };
  }
  if (sutileza === 2) {
    return azar.probabilidad(0.6) ? aParecida(azar, figura) : { ...figura, color: otro(azar, figura.color, colores) };
  }
  return azar.probabilidad(0.5)
    ? { ...figura, relleno: otro(azar, figura.relleno, RELLENOS_CAMBIO.length) }
    : aParecida(azar, figura);
}

/**
 * Lo que aporta un ensayo a la estimación de capacidad (al estilo de la K de Cowan): con N
 * figuras, un acierto cuenta N y un fallo resta lo justo para que acertar por pura suerte
 * (1 de cada N) dé una media de cero. La media de los ensayos estima cuántas figuras se
 * retienen de verdad.
 */
export function aporteCapacidad(elementos: number, acierto: boolean): number {
  if (elementos <= 1) return acierto ? 1 : 0;
  return ((elementos * (acierto ? 1 : 0) - 1) * elementos) / (elementos - 1);
}

export const cambio: GameDefinition<ParamsCambio> = {
  id: 'cambio',
  numero: 4,
  nombre: '¿Qué ha cambiado?',
  categoria: 'memoria',
  area: 'memoria',
  otrasAreas: ['atencion'],
  lema: 'Memoriza las figuras y encuentra la que cambia.',
  descripcion:
    'Verás unas figuras durante un momento. Desaparecen y vuelven a aparecer con una sola distinta: tócala. Cuantas más figuras y más breve el vistazo, más difícil.',
  entrena:
    'Memoria visual a corto plazo: retener varios objetos a la vez (su forma, su color y dónde están) durante unos segundos.',
  base: 'Tarea de detección de cambios (Luck y Vogel, 1997).',
  instrucciones: [
    'Memoriza las figuras: qué son y dónde están.',
    'Tras la pausa volverán a aparecer con una sola distinta.',
    'Toca la figura que ha cambiado.',
  ],
  controles: { tactil: 'Toca la figura', teclado: 'Tecla de cada figura (1-9, 0)' },
  duracion: 90,
  adaptacion: 'ensayo',
  pasoEscalera: 1.2,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 40, premio: 7, castigo: 6 },
  ensayosZen: 10,
  aciertosTutorial: 2,
  niveles: nivelesCambio,
  columnas: [
    { titulo: 'Figuras', valor: (p) => `${p.elementos} figuras` },
    { titulo: 'Vistazo', valor: (p) => segundos(p.exposicion, 2) },
    { titulo: 'Pausa', valor: (p) => `pausa de ${segundos(p.retencion, 2)}` },
    { titulo: 'Cambio', valor: (p) => NOMBRE_SUTILEZA[p.sutileza] ?? NOMBRE_SUTILEZA[0]! },
  ],
  metricas: [
    {
      clave: 'capacidad',
      titulo: 'Capacidad estimada',
      formato: (v) => `${decimal(v, 1)} figuras`,
      ayuda: 'Cuántas figuras retienes a la vez, descontando lo que se acierta por pura suerte.',
    },
    {
      clave: 'elementosMax',
      titulo: 'Máximo con acierto',
      formato: (v) => `${Math.round(v)} figuras`,
      ayuda: 'El conjunto más grande en el que encontraste el cambio.',
    },
  ],
  cargar: () => import('./juego'),
};
