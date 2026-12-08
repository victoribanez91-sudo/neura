/**
 * Juego 22 · Matrices (razonamiento abstracto).
 *
 * Matrices progresivas, al estilo de las de Raven: una cuadrícula de 3 × 3 figuras sigue un
 * patrón por filas y columnas, falta la casilla de abajo a la derecha y hay que elegir, entre
 * seis opciones, la que lo completa. No hace falta saber nada: solo descubrir la regla.
 *
 * Cada figura tiene seis atributos (forma, color, relleno, cantidad, tamaño y giro) y cada
 * atributo sigue una de estas reglas:
 *  - constante: igual en toda la matriz;
 *  - por fila: igual dentro de cada fila y distinto de una fila a otra;
 *  - progresión: avanza de columna en columna (1, 2, 3 figuras; pequeño, mediano, grande;
 *    un cuarto de vuelta más cada vez);
 *  - reparto de tres: cada fila y cada columna contienen los tres valores, en distinto orden.
 *
 * Curva de dificultad (50 niveles):
 *  - 1-10: un solo atributo con regla (por fila → progresión → reparto);
 *  - 11-25: dos atributos con regla a la vez;
 *  - 26-50: tres; desde el 41, dos repartos de tres más una progresión;
 *  - las opciones incorrectas se parecen cada vez más a la correcta (al final, todas se
 *    diferencian de ella en un único atributo);
 *  - el plazo por matriz baja de 40 s a 25 s.
 *
 * El generador garantiza que exactamente una opción completa el patrón: las incorrectas
 * difieren de la correcta en al menos un atributo visible, y cambiar cualquier atributo de la
 * última casilla rompe su regla (ver `completaPatron`).
 */
import type { Forma } from '../../motor/figuras';
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { segundos } from '../../nucleo/formato';

export interface ParamsMatrices {
  /** Atributos que siguen una regla (los demás son constantes). */
  reglas: number;
  /** De ellos, cuántos siguen un reparto de tres. */
  repartos: number;
  /** Y cuántos una progresión (el resto de los que tienen regla van «por fila»). */
  progresiones: number;
  /** De 0 a 1: cuánto se parecen las opciones incorrectas a la correcta. */
  parecido: number;
  /** Plazo por matriz (ms). */
  limite: number;
}

/** Tramos: [último nivel del tramo, atributos con regla, repartos, progresiones]. */
const TRAMOS: ReadonlyArray<readonly [number, number, number, number]> = [
  [5, 1, 0, 0],
  [8, 1, 0, 1],
  [10, 1, 1, 0],
  [15, 2, 0, 1],
  [20, 2, 1, 0],
  [25, 2, 1, 1],
  [30, 3, 0, 1],
  [35, 3, 1, 1],
  [40, 3, 2, 0],
  [50, 3, 2, 1],
];

export function nivelesMatrices(n: number): ParamsMatrices {
  const tramo = TRAMOS.find(([hasta]) => n <= hasta) ?? TRAMOS[TRAMOS.length - 1]!;
  return {
    reglas: tramo[1],
    repartos: tramo[2],
    progresiones: tramo[3],
    parecido: Math.round(escalar(n, 1, 50, 0.2, 1) * 100) / 100,
    limite: Math.round(escalar(n, 1, 50, 40000, 25000) / 100) * 100,
  };
}

// ───────────────────────────── Modelo ─────────────────────────────

export type Atributo = 'forma' | 'color' | 'relleno' | 'cantidad' | 'tamano' | 'giro';

export const ATRIBUTOS: readonly Atributo[] = ['forma', 'color', 'relleno', 'cantidad', 'tamano', 'giro'];

export type Regla = 'constante' | 'porFila' | 'progresion' | 'reparto';

/**
 * Una casilla: el valor de cada atributo. `forma` indexa `FORMAS_MATRIZ`; `color`, la paleta
 * de estímulos; `relleno` 0-2; `cantidad` 0-2 (una, dos o tres figuras); `tamano` 0-2;
 * `giro` 0-3 (cuartos de vuelta).
 */
export type Celda = Record<Atributo, number>;

/** Formas de las matrices. Las seis primeras valen siempre; el resto, solo cuando el giro cuenta. */
export const FORMAS_MATRIZ: readonly Forma[] = [
  'circulo',
  'cuadrado',
  'triangulo',
  'rombo',
  'estrella',
  'hexagono',
  'gota',
  'corazon',
  'luna',
];

/** Formas en las que se nota un cuarto de vuelta (las únicas que se usan cuando el giro tiene regla). */
const ORIENTABLES: readonly number[] = [2, 6, 7, 8];
const LIBRES: readonly number[] = [0, 1, 2, 3, 4, 5];

/** Valores posibles de cada atributo. */
export const VALORES: Record<Atributo, number> = { forma: 9, color: 6, relleno: 3, cantidad: 3, tamano: 3, giro: 4 };

export function esOrientable(forma: number): boolean {
  return ORIENTABLES.includes(forma);
}

export interface PuzleMatriz {
  /** Las nueve casillas, por filas. La última (abajo a la derecha) es la que falta. */
  celdas: Celda[];
  /** Seis opciones; `correcta` es el índice de la que completa el patrón. */
  opciones: Celda[];
  correcta: number;
  /** Regla de cada atributo. */
  reglas: Record<Atributo, Regla>;
}

/** Clave de lo que SE VE de una casilla (el giro no cuenta en las formas que no lo delatan). */
export function claveVisible(c: Celda): string {
  return `${c.forma}${c.color}${c.relleno}${c.cantidad}${c.tamano}${esOrientable(c.forma) ? c.giro : 0}`;
}

const FILAS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
];
const COLUMNAS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];

function uniformes(v: readonly number[], lineas: ReadonlyArray<readonly [number, number, number]>): boolean {
  return lineas.every(([a, b, c]) => v[a] === v[b] && v[b] === v[c]);
}

/**
 * ¿Siguen estos nueve valores (por filas) alguna de las reglas del juego? Constante, igual
 * dentro de cada fila, igual dentro de cada columna (así se ve una progresión) o reparto de
 * tres (todas las filas y columnas son permutaciones de los mismos tres valores).
 */
export function cumpleRegla(v: readonly number[]): boolean {
  if (uniformes(v, FILAS) || uniformes(v, COLUMNAS)) return true;
  const a = v[0]!;
  const b = v[1]!;
  const c = v[2]!;
  if (a === b || b === c || a === c) return false;
  const esPermutacion = ([i, j, k]: readonly [number, number, number]): boolean => {
    const x = v[i]!;
    const y = v[j]!;
    const z = v[k]!;
    return x !== y && y !== z && x !== z && [x, y, z].every((w) => w === a || w === b || w === c);
  };
  return FILAS.every(esPermutacion) && COLUMNAS.every(esPermutacion);
}

/** ¿Completa esta opción el patrón de la matriz? (todas sus reglas, atributo por atributo). */
export function completaPatron(celdas: readonly Celda[], opcion: Celda): boolean {
  for (const atributo of ATRIBUTOS) {
    const valores: number[] = [];
    for (let i = 0; i < 8; i++) valores.push(celdas[i]![atributo]);
    valores.push(opcion[atributo]);
    if (!cumpleRegla(valores)) return false;
  }
  return true;
}

// ───────────────────────────── Generador ─────────────────────────────

interface ReglaAtributo {
  regla: Regla;
  /** constante: [v] · por fila: un valor por fila · progresión: un valor por columna · reparto: los tres valores. */
  valores: number[];
  /** Reparto: cuánto se desplaza cada fila respecto a la anterior (1 o 2). */
  salto: number;
}

function valorEn(r: ReglaAtributo, fila: number, columna: number): number {
  switch (r.regla) {
    case 'constante':
      return r.valores[0]!;
    case 'porFila':
      return r.valores[fila]!;
    case 'progresion':
      return r.valores[columna]!;
    case 'reparto':
      return r.valores[(columna + fila * r.salto) % 3]!;
  }
}

/** Decide qué atributos llevan regla y cuál. */
function repartirReglas(azar: Azar, p: ParamsMatrices): Record<Atributo, Regla> {
  const reglas: Record<Atributo, Regla> = {
    forma: 'constante',
    color: 'constante',
    relleno: 'constante',
    cantidad: 'constante',
    tamano: 'constante',
    giro: 'constante',
  };
  // Con una sola regla se usan los atributos que más saltan a la vista.
  const sencillo = p.reglas <= 1;
  const candidatos: Atributo[] = sencillo ? ['cantidad', 'tamano'] : ['cantidad', 'tamano', 'giro'];
  const progresivos = azar.barajar(candidatos);
  const visibles: readonly Atributo[] = sencillo ? ['forma', 'color', 'cantidad', 'tamano'] : ATRIBUTOS;
  const libres = new Set<Atributo>(visibles);
  let pendientes = Math.min(p.reglas, ATRIBUTOS.length);
  for (let i = 0; i < p.progresiones && i < progresivos.length && pendientes > 0; i++) {
    const a = progresivos[i]!;
    reglas[a] = 'progresion';
    libres.delete(a);
    pendientes--;
  }
  const resto = azar.barajar(Array.from(libres));
  let repartos = p.repartos;
  for (const a of resto) {
    if (pendientes <= 0) break;
    reglas[a] = repartos > 0 ? 'reparto' : 'porFila';
    if (repartos > 0) repartos--;
    pendientes--;
  }
  return reglas;
}

/** Elige los valores concretos de la regla de un atributo. */
function concretar(azar: Azar, atributo: Atributo, regla: Regla, dominio: readonly number[]): ReglaAtributo {
  switch (regla) {
    case 'constante': {
      let v: number;
      if (atributo === 'cantidad') v = azar.ponderado([6, 2.5, 1.5]);
      else if (atributo === 'tamano') v = azar.ponderado([1, 4, 2]);
      else if (atributo === 'giro') v = 0;
      else v = azar.elegir(dominio);
      return { regla, valores: [v], salto: 1 };
    }
    case 'progresion': {
      if (atributo === 'giro') {
        // Un cuarto de vuelta más (o menos) en cada columna.
        const base = azar.entero(0, 3);
        const paso = azar.signo();
        return { regla, valores: [base, (base + paso + 4) % 4, (base + 2 * paso + 4) % 4], salto: 1 };
      }
      return { regla, valores: azar.probabilidad(0.7) ? [0, 1, 2] : [2, 1, 0], salto: 1 };
    }
    default:
      return { regla, valores: azar.muestra(dominio, 3), salto: azar.entero(1, 2) };
  }
}

function dominioDe(atributo: Atributo, giroCuenta: boolean): readonly number[] {
  if (atributo === 'forma') return giroCuenta ? ORIENTABLES : LIBRES;
  const lista: number[] = [];
  for (let v = 0; v < VALORES[atributo]; v++) lista.push(v);
  return lista;
}

/** Opciones incorrectas: la correcta con uno o dos atributos cambiados. */
function distractores(
  azar: Azar,
  correcta: Celda,
  reglas: Record<Atributo, ReglaAtributo>,
  giroCuenta: boolean,
  parecido: number,
): Celda[] {
  const conRegla: Array<[Atributo, number]> = [];
  const sinRegla: Array<[Atributo, number]> = [];
  for (const atributo of ATRIBUTOS) {
    // Un giro distinto solo es una opción distinta si la forma lo delata.
    if (atributo === 'giro' && !esOrientable(correcta.forma)) continue;
    const r = reglas[atributo];
    // Con regla, los otros valores que ya están en la matriz (los más tentadores); sin ella, cualquiera.
    const candidatos =
      r.regla === 'constante' || atributo === 'giro' ? dominioDe(atributo, giroCuenta) : r.valores;
    for (const v of candidatos) {
      if (v !== correcta[atributo]) (r.regla === 'constante' ? sinRegla : conRegla).push([atributo, v]);
    }
  }
  azar.barajar(conRegla);
  azar.barajar(sinRegla);
  const cambios = conRegla.concat(sinRegla);

  const elegidas: Celda[] = [];
  const vistas = new Set<string>([claveVisible(correcta)]);
  const anadir = (c: Celda): void => {
    const clave = claveVisible(c);
    if (vistas.has(clave)) return;
    vistas.add(clave);
    elegidas.push(c);
  };
  // Las «cercanas» cambian un solo atributo (primero, los que tienen regla).
  const cercanas = Math.max(1, Math.min(5, Math.round(5 * parecido)));
  for (const [atributo, v] of cambios) {
    if (elegidas.length >= cercanas) break;
    anadir({ ...correcta, [atributo]: v });
  }
  // El resto cambia dos atributos a la vez.
  for (let vueltas = 0; elegidas.length < 5 && vueltas < 300; vueltas++) {
    const [a1, v1] = azar.elegir(cambios);
    const [a2, v2] = azar.elegir(cambios);
    if (a1 !== a2) anadir({ ...correcta, [a1]: v1, [a2]: v2 });
  }
  // Por si faltara alguna (no debería): más cambios de un atributo.
  for (const [atributo, v] of cambios) {
    if (elegidas.length >= 5) break;
    anadir({ ...correcta, [atributo]: v });
  }
  return elegidas;
}

/** Genera una matriz con una única opción correcta para los parámetros de un nivel. */
export function generarMatriz(azar: Azar, p: ParamsMatrices): PuzleMatriz {
  const tipos = repartirReglas(azar, p);
  const giroCuenta = tipos.giro !== 'constante';
  const reglas = {} as Record<Atributo, ReglaAtributo>;
  for (const atributo of ATRIBUTOS) {
    reglas[atributo] = concretar(azar, atributo, tipos[atributo], dominioDe(atributo, giroCuenta));
  }
  const celdas: Celda[] = [];
  for (let fila = 0; fila < 3; fila++) {
    for (let columna = 0; columna < 3; columna++) {
      const celda = {} as Celda;
      for (const atributo of ATRIBUTOS) celda[atributo] = valorEn(reglas[atributo], fila, columna);
      celdas.push(celda);
    }
  }
  const correcta = celdas[8]!;
  const opciones = azar.barajar([correcta, ...distractores(azar, correcta, reglas, giroCuenta, p.parecido)]);
  return { celdas, opciones, correcta: opciones.indexOf(correcta), reglas: tipos };
}

// ───────────────────────────── Definición ─────────────────────────────

export const matrices: GameDefinition<ParamsMatrices> = {
  id: 'matrices',
  numero: 22,
  nombre: 'Matrices',
  categoria: 'razonamiento',
  area: 'razonamiento',
  lema: 'Descubre el patrón y elige la figura que falta.',
  descripcion:
    'Una cuadrícula de 3 × 3 sigue un patrón por filas y columnas, pero le falta la última casilla. Elige, entre seis opciones, la figura que la completa.',
  entrena:
    'Razonamiento abstracto: descubrir reglas (qué se repite, qué avanza, qué se reparte) y aplicarlas a un caso nuevo.',
  base: 'Matrices progresivas de Raven.',
  instrucciones: [
    'Observa cómo cambian las figuras en cada fila y en cada columna.',
    'Fíjate en forma, color, relleno, cantidad, tamaño y giro.',
    'Elige la opción que completa el patrón.',
  ],
  controles: { tactil: 'Toca la opción', teclado: 'Teclas 1 a 6' },
  duracion: 120,
  adaptacion: 'ensayo',
  pasoEscalera: 1.5,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 60, premio: 12, castigo: 8 },
  ensayosZen: 8,
  aciertosTutorial: 2,
  niveles: nivelesMatrices,
  columnas: [
    { titulo: 'Reglas', valor: (p) => (p.reglas === 1 ? '1 regla' : `${p.reglas} reglas a la vez`) },
    {
      titulo: 'Tipo',
      valor: (p) =>
        p.repartos === 0 && p.progresiones === 0
          ? 'Por filas'
          : p.repartos === 0
            ? 'Progresión'
            : p.progresiones === 0
              ? `${p.repartos === 1 ? 'Reparto' : '2 repartos'} de tres`
              : `${p.repartos === 1 ? 'Reparto' : '2 repartos'} y progresión`,
    },
    { titulo: 'Opciones', valor: (p) => (p.parecido < 0.5 ? 'Opciones distintas' : p.parecido < 0.8 ? 'Opciones parecidas' : 'Opciones casi iguales') },
    { titulo: 'Plazo', valor: (p) => segundos(p.limite, 0) },
  ],
  metricas: [
    {
      clave: 'trMedio',
      titulo: 'Tiempo por matriz resuelta',
      formato: (v) => segundos(v, 1),
      ayuda: 'Lo que tardas, de media, en dar con la figura correcta.',
      menorEsMejor: true,
    },
    {
      clave: 'reglasMax',
      titulo: 'Reglas a la vez',
      formato: (v) => String(Math.round(v)),
      ayuda: 'El mayor número de reglas simultáneas de una matriz que has resuelto.',
    },
  ],
  cargar: () => import('./juego'),
};
