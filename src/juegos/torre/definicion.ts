/**
 * Juego 20 · Torre (planificación).
 *
 * Torre de Londres (Shallice, 1982): tres varillas de distinta altura y unas bolas de
 * colores. Hay que pasar de la colocación inicial a la colocación objetivo moviendo cada vez
 * la bola de arriba de una varilla a otra, en el menor número de movimientos posible. Lo que
 * se mide no es la rapidez de la mano, sino la capacidad de planificar varios pasos por
 * adelantado antes de mover.
 *
 * Curva de dificultad (50 niveles):
 *  - con tres bolas (varillas de 3, 2 y 1), el mínimo de movimientos sube de 2 a 8;
 *  - desde el nivel 35 hay cuatro bolas (varillas de 4, 3 y 2) y el mínimo va de 5 a 8;
 *  - el margen de movimientos de sobra baja de 2 a 0: en los niveles altos solo vale la
 *    solución más corta;
 *  - el plazo por puzle baja de 30 s a 20 s.
 *
 * El mínimo de cada puzle se calcula con una búsqueda en anchura sobre todas las
 * colocaciones posibles (36 con tres bolas, 264 con cuatro).
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsTorre {
  /** Movimientos mínimos con los que se resuelve el puzle. */
  minimo: number;
  /** Bolas en juego (3 o 4). */
  bolas: number;
  /** Movimientos de sobra permitidos sobre el mínimo. */
  margen: number;
  /** Plazo por puzle (ms). */
  limite: number;
}

/** Mínimo de movimientos por nivel: [primer nivel del tramo, mínimo]. */
const TRAMOS_MINIMO: ReadonlyArray<readonly [number, number]> = [
  [1, 2],
  [5, 3],
  [10, 4],
  [16, 5],
  [22, 6],
  [28, 7],
  [32, 8],
  [35, 5],
  [39, 6],
  [43, 7],
  [47, 8],
];

export function nivelesTorre(n: number): ParamsTorre {
  let minimo = 2;
  for (const [desde, valor] of TRAMOS_MINIMO) {
    if (n >= desde) minimo = valor;
  }
  return {
    minimo,
    bolas: n < 35 ? 3 : 4,
    margen: n < 10 ? 2 : n < 26 ? 1 : n < 35 ? 0 : n < 41 ? 1 : 0,
    limite: Math.round(escalar(n, 1, 50, 30000, 20000) / 100) * 100,
  };
}

// ───────────────────────────── Modelo ─────────────────────────────

/** Colocación: por cada varilla, sus bolas de abajo arriba. */
export type EstadoTorre = number[][];

/** Capacidad de cada varilla según el número de bolas. */
export function capacidadesTorre(bolas: number): readonly number[] {
  return bolas >= 4 ? [4, 3, 2] : [3, 2, 1];
}

export function claveTorre(estado: EstadoTorre): string {
  return estado.map((v) => v.join('')).join('|');
}

export function estadoDeClave(clave: string): EstadoTorre {
  return clave.split('|').map((v) => v.split('').map(Number));
}

export function copiarTorre(estado: EstadoTorre): EstadoTorre {
  return estado.map((v) => v.slice());
}

/** ¿Se puede mover la bola de arriba de la varilla `de` a la varilla `a`? */
export function movimientoValido(estado: EstadoTorre, capacidades: readonly number[], de: number, a: number): boolean {
  return de !== a && estado[de]!.length > 0 && estado[a]!.length < capacidades[a]!;
}

/** Mueve (en el propio estado) la bola de arriba de `de` a `a`. No comprueba nada. */
export function moverTorre(estado: EstadoTorre, de: number, a: number): void {
  estado[a]!.push(estado[de]!.pop()!);
}

/**
 * Búsqueda en anchura desde `origen`: distancia (en movimientos) a todas las colocaciones.
 * Como todo movimiento se puede deshacer, la distancia es la misma en los dos sentidos.
 */
export function distanciasTorre(origen: EstadoTorre, capacidades: readonly number[]): Map<string, number> {
  const distancias = new Map<string, number>();
  const cola: string[] = [claveTorre(origen)];
  distancias.set(cola[0]!, 0);
  for (let i = 0; i < cola.length; i++) {
    const clave = cola[i]!;
    const d = distancias.get(clave)!;
    const estado = estadoDeClave(clave);
    for (let de = 0; de < estado.length; de++) {
      for (let a = 0; a < estado.length; a++) {
        if (!movimientoValido(estado, capacidades, de, a)) continue;
        moverTorre(estado, de, a);
        const siguiente = claveTorre(estado);
        moverTorre(estado, a, de);
        if (!distancias.has(siguiente)) {
          distancias.set(siguiente, d + 1);
          cola.push(siguiente);
        }
      }
    }
  }
  return distancias;
}

/** Mínimo de movimientos para ir de `inicio` a `objetivo` (−1 si fuera imposible). */
export function resolverTorre(inicio: EstadoTorre, objetivo: EstadoTorre, capacidades: readonly number[]): number {
  return distanciasTorre(objetivo, capacidades).get(claveTorre(inicio)) ?? -1;
}

/** Una solución de longitud mínima: lista de movimientos [de, a]. */
export function caminoTorre(
  inicio: EstadoTorre,
  objetivo: EstadoTorre,
  capacidades: readonly number[],
): Array<[number, number]> {
  const distancias = distanciasTorre(objetivo, capacidades);
  const estado = copiarTorre(inicio);
  const camino: Array<[number, number]> = [];
  let d = distancias.get(claveTorre(estado)) ?? -1;
  while (d > 0) {
    let avanzado = false;
    for (let de = 0; de < estado.length && !avanzado; de++) {
      for (let a = 0; a < estado.length && !avanzado; a++) {
        if (!movimientoValido(estado, capacidades, de, a)) continue;
        moverTorre(estado, de, a);
        if (distancias.get(claveTorre(estado)) === d - 1) {
          camino.push([de, a]);
          d--;
          avanzado = true;
        } else {
          moverTorre(estado, a, de);
        }
      }
    }
    if (!avanzado) break;
  }
  return camino;
}

export interface PuzleTorre {
  inicio: EstadoTorre;
  objetivo: EstadoTorre;
  capacidades: readonly number[];
  /** Mínimo real de movimientos (el pedido, o el más cercano que exista). */
  minimo: number;
}

/** Colocación al azar de `bolas` bolas respetando las capacidades. */
function estadoAlAzar(azar: Azar, bolas: number, capacidades: readonly number[]): EstadoTorre {
  const estado: EstadoTorre = capacidades.map(() => []);
  const orden = azar.barajar(Array.from({ length: bolas }, (_, i) => i));
  for (const bola of orden) {
    const libres: number[] = [];
    for (let v = 0; v < capacidades.length; v++) {
      if (estado[v]!.length < capacidades[v]!) libres.push(v);
    }
    estado[azar.elegir(libres)]!.push(bola);
  }
  return estado;
}

/**
 * Con tres bolas el espacio es tan pequeño (36 colocaciones) que se tabulan todas las
 * parejas (inicio, objetivo) por distancia: `parejas[d]` son las que distan `d` movimientos.
 */
let parejasDeTres: Array<Array<[string, string]>> | null = null;

function tablaDeTres(): Array<Array<[string, string]>> {
  if (parejasDeTres) return parejasDeTres;
  const capacidades = capacidadesTorre(3);
  const tabla: Array<Array<[string, string]>> = [];
  const todas = Array.from(distanciasTorre([[0, 1, 2], [], []], capacidades).keys());
  for (const objetivo of todas) {
    for (const [inicio, d] of distanciasTorre(estadoDeClave(objetivo), capacidades)) {
      if (d === 0) continue;
      let lista = tabla[d];
      if (!lista) {
        lista = [];
        tabla[d] = lista;
      }
      lista.push([inicio, objetivo]);
    }
  }
  parejasDeTres = tabla;
  return tabla;
}

/**
 * Genera un puzle cuyo mínimo de movimientos es exactamente `minimo`. Con tres bolas se
 * elige al azar entre todas las parejas que distan eso (si se pide más de lo que da la
 * torre, las más lejanas que haya). Con cuatro bolas se sortea un objetivo y se busca un
 * inicio a esa distancia; si no lo hay, se prueba con otro objetivo y, en último caso, se
 * usa el más lejano encontrado.
 */
export function generarTorre(azar: Azar, bolas: number, minimo: number): PuzleTorre {
  const capacidades = capacidadesTorre(bolas);
  if (bolas < 4) {
    const tabla = tablaDeTres();
    const d = Math.max(1, Math.min(minimo, tabla.length - 1));
    const [inicio, objetivo] = azar.elegir(tabla[d]!);
    return { inicio: estadoDeClave(inicio), objetivo: estadoDeClave(objetivo), capacidades, minimo: d };
  }
  let mejor: PuzleTorre | null = null;
  for (let intento = 0; intento < 12; intento++) {
    const objetivo = estadoAlAzar(azar, bolas, capacidades);
    const distancias = distanciasTorre(objetivo, capacidades);
    const candidatas: string[] = [];
    let masLejos = 0;
    for (const [clave, d] of distancias) {
      if (d === minimo) candidatas.push(clave);
      if (d > masLejos && d <= minimo) masLejos = d;
    }
    if (candidatas.length > 0) {
      return { inicio: estadoDeClave(azar.elegir(candidatas)), objetivo, capacidades, minimo };
    }
    if (!mejor || masLejos > mejor.minimo) {
      const lejanas: string[] = [];
      for (const [clave, d] of distancias) {
        if (d === masLejos) lejanas.push(clave);
      }
      mejor = { inicio: estadoDeClave(azar.elegir(lejanas)), objetivo, capacidades, minimo: masLejos };
    }
  }
  return mejor!;
}

// ───────────────────────────── Definición ─────────────────────────────

export const torre: GameDefinition<ParamsTorre> = {
  id: 'torre',
  numero: 20,
  nombre: 'Torre',
  categoria: 'razonamiento',
  area: 'razonamiento',
  lema: 'Coloca las bolas como en el modelo en los mínimos movimientos.',
  descripcion:
    'Arriba se ve la colocación objetivo. Mueve las bolas de una varilla a otra, de una en una y siempre la de arriba, hasta dejarlas igual. Cada varilla admite un número distinto de bolas. Piensa antes de mover: los movimientos están contados.',
  entrena:
    'Planificación: anticipar varios pasos, ordenar submetas y resistir el impulso de mover antes de tener el plan.',
  base: 'Torre de Londres (Shallice, 1982).',
  instrucciones: [
    'Mira la colocación objetivo de arriba.',
    'Toca una varilla para coger su bola de arriba y otra para soltarla.',
    'Los movimientos están contados: planifica antes de mover.',
  ],
  controles: { tactil: 'Toca la varilla de origen y la de destino', teclado: 'Teclas 1, 2 y 3: origen y destino' },
  duracion: 120,
  adaptacion: 'ensayo',
  pasoEscalera: 1.5,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 50, premio: 9, castigo: 6 },
  ensayosZen: 8,
  aciertosTutorial: 2,
  niveles: nivelesTorre,
  columnas: [
    { titulo: 'Mínimo', valor: (p) => `${p.minimo} movimientos` },
    { titulo: 'Bolas', valor: (p) => `${p.bolas} bolas` },
    { titulo: 'Margen', valor: (p) => (p.margen === 0 ? 'Sin margen' : `+${p.margen} de margen`) },
    { titulo: 'Plazo', valor: (p) => segundos(p.limite, 0) },
  ],
  metricas: [
    {
      clave: 'optimas',
      titulo: 'Resueltos en el mínimo',
      formato: porcentaje,
      ayuda: 'Puzles que has resuelto con la solución más corta posible.',
    },
    {
      clave: 'planificacion',
      titulo: 'Tiempo antes del primer movimiento',
      formato: (v) => segundos(v, 1),
      ayuda: 'Lo que dedicas a pensar antes de tocar nada. Aquí, más no es peor.',
    },
  ],
  cargar: () => import('./juego'),
};
