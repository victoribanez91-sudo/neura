/**
 * Rotación mental en tres dimensiones (figuras de cubos al estilo de Shepard y Metzler).
 * Código puro: genera las figuras, comprueba que su reflejo no se pueda obtener girándolas
 * y las proyecta para dibujarlas. Sin comparación poblacional.
 */
import type { Azar } from '../../nucleo/azar';

export type Vec = readonly [number, number, number];
export type Matriz = readonly [Vec, Vec, Vec];

const EJES: readonly Vec[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

const punto = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const aplicar = (m: Matriz, v: Vec): Vec => [punto(m[0], v), punto(m[1], v), punto(m[2], v)];

export function multiplicar(a: Matriz, b: Matriz): Matriz {
  const col = (j: number): Vec => [b[0][j]!, b[1][j]!, b[2][j]!];
  const fila = (f: Vec): Vec => [punto(f, col(0)), punto(f, col(1)), punto(f, col(2))];
  return [fila(a[0]), fila(a[1]), fila(a[2])];
}

export function giroY(grados: number): Matriz {
  const a = (grados * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    [c, 0, s],
    [0, 1, 0],
    [-s, 0, c],
  ];
}

export function giroX(grados: number): Matriz {
  const a = (grados * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    [1, 0, 0],
    [0, c, -s],
    [0, s, c],
  ];
}

/** Las 24 orientaciones de un cubo (matrices de permutación con signo y determinante +1). */
export function orientaciones(): Matriz[] {
  const salida: Matriz[] = [];
  for (const x of EJES) {
    for (const y of EJES) {
      if (punto(x, y) !== 0) continue;
      const z: Vec = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      // Columnas x, y, z.
      salida.push([
        [x[0], y[0], z[0]],
        [x[1], y[1], z[1]],
        [x[2], y[2], z[2]],
      ]);
    }
  }
  return salida;
}

function normalizada(cubos: readonly Vec[]): string {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  for (const c of cubos) for (let i = 0; i < 3; i++) min[i] = Math.min(min[i]!, c[i]!);
  return cubos
    .map((c) => `${c[0] - min[0]},${c[1] - min[1]},${c[2] - min[2]}`)
    .sort()
    .join(';');
}

export const reflejar = (cubos: readonly Vec[]): Vec[] => cubos.map((c) => [-c[0], c[1], c[2]]);

/** ¿Se puede llevar una figura a la otra solo girándola? */
export function mismaFigura(a: readonly Vec[], b: readonly Vec[]): boolean {
  const objetivo = normalizada(b);
  return orientaciones().some((m) => normalizada(a.map((c) => aplicar(m, c))) === objetivo);
}

const BRAZOS: readonly (readonly number[])[] = [
  [3, 2, 3, 2],
  [2, 3, 2, 3],
  [4, 2, 2, 2],
  [2, 2, 3, 3],
  [3, 3, 2, 2],
  [2, 3, 3, 2],
];

/** Figura de 10 cubos en cuatro brazos perpendiculares, distinta de su reflejo. */
export function generarFigura(azar: Azar): Vec[] {
  for (let intento = 0; intento < 500; intento++) {
    const brazos = azar.elegir(BRAZOS);
    const d1 = azar.elegir(EJES);
    const d2 = azar.elegir(EJES.filter((e) => punto(e, d1) === 0));
    const d3 = azar.elegir(EJES.filter((e) => punto(e, d1) === 0 && punto(e, d2) === 0));
    const d4 = azar.elegir(EJES.filter((e) => punto(e, d3) === 0));
    const cubos: Vec[] = [[0, 0, 0]];
    let ok = true;
    [d1, d2, d3, d4].forEach((d, i) => {
      const pasos = i === 0 ? brazos[0]! - 1 : brazos[i]!;
      for (let k = 0; k < pasos; k++) {
        const u = cubos[cubos.length - 1]!;
        const n: Vec = [u[0] + d[0], u[1] + d[1], u[2] + d[2]];
        if (cubos.some((c) => c[0] === n[0] && c[1] === n[1] && c[2] === n[2])) ok = false;
        cubos.push(n);
      }
    });
    if (ok && cubos.length === 10 && !mismaFigura(cubos, reflejar(cubos))) return cubos;
  }
  throw new Error('No se ha podido generar la figura.');
}

export interface ElementoRotacion {
  cubos: Vec[];
  /** La figura de la derecha: la misma girada, o su reflejo girado. */
  otra: Vec[];
  igual: boolean;
  /** Giro de la figura de la derecha respecto a la de la izquierda (grados, eje vertical). */
  giro: number;
  /** Segundo giro, sobre el eje horizontal (solo en la mitad difícil). */
  inclinacion: number;
}

const GIROS = [50, 80, 110, 140, 170] as const;

export function generarRotaciones(azar: Azar, cuantos = 16): ElementoRotacion[] {
  const iguales = azar.barajar(Array.from({ length: cuantos }, (_, i) => i % 2 === 0));
  return iguales.map((igual, i) => {
    const cubos = generarFigura(azar);
    return {
      cubos,
      otra: igual ? cubos : reflejar(cubos),
      igual,
      giro: azar.elegir(GIROS) * azar.signo(),
      inclinacion: i >= cuantos / 2 ? azar.elegir([-40, 40, 70]) : 0,
    };
  });
}

export interface CaraProyectada {
  /** Cuatro vértices en pantalla (unidades de cubo, centrados en la figura). */
  puntos: [number, number][];
  /** Luz de la cara (0-1). */
  luz: number;
  profundidad: number;
}

/** Vista con la que se enseña la figura de referencia. */
export const VISTA_BASE: Matriz = multiplicar(giroX(-24), giroY(-32));

const LUZ: Vec = [-0.35, 0.8, 0.5];

/** Proyecta la figura (ortográfica) y devuelve sus caras visibles, de la más lejana a la más cercana. */
export function proyectar(cubos: readonly Vec[], vista: Matriz): CaraProyectada[] {
  const ocupados = new Set(cubos.map((c) => c.join(',')));
  const centro: Vec = [0, 1, 2].map((i) => cubos.reduce((s, c) => s + c[i]!, 0) / cubos.length) as unknown as Vec;
  const caras: CaraProyectada[] = [];
  for (const c of cubos) {
    for (const n of EJES) {
      if (ocupados.has([c[0] + n[0], c[1] + n[1], c[2] + n[2]].join(','))) continue;
      const normal = aplicar(vista, n);
      if (normal[2] <= 1e-6) continue; // Mira hacia atrás.
      // Los dos ejes del plano de la cara.
      const u: Vec = n[0] !== 0 ? [0, 1, 0] : [1, 0, 0];
      const v: Vec = n[2] !== 0 ? [0, 1, 0] : n[0] !== 0 ? [0, 0, 1] : [0, 0, 1];
      const puntos: [number, number][] = [];
      let prof = 0;
      for (const [su, sv] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        const p: Vec = [
          c[0] - centro[0] + 0.5 * n[0] + 0.5 * su * u[0] + 0.5 * sv * v[0],
          c[1] - centro[1] + 0.5 * n[1] + 0.5 * su * u[1] + 0.5 * sv * v[1],
          c[2] - centro[2] + 0.5 * n[2] + 0.5 * su * u[2] + 0.5 * sv * v[2],
        ];
        const r = aplicar(vista, p);
        puntos.push([r[0], -r[1]]);
        prof += r[2] / 4;
      }
      const modulo = Math.hypot(...LUZ);
      caras.push({ puntos, luz: Math.max(0, punto(normal, LUZ) / modulo) * 0.75 + 0.25, profundidad: prof });
    }
  }
  return caras.sort((a, b) => a.profundidad - b.profundidad);
}
