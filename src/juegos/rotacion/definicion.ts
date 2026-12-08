/**
 * Juego 17 · Rotación (flexibilidad espacial).
 *
 * Rotación mental de Shepard y Metzler: se ven dos figuras, la segunda girada, y hay que
 * decidir si es la misma o su imagen en un espejo. Para saberlo hay que girarla «en la
 * cabeza», y por eso el tiempo de respuesta crece con el ángulo: esa pendiente (milisegundos
 * por grado) es la medida clásica de la tarea.
 *
 * Las figuras son poliominós (casillas unidas por los lados) generados al azar y siempre
 * quirales: ninguna rotación de la figura coincide con su reflejo, así que «igual» y «espejo»
 * nunca son ambiguos.
 *
 * Curva de dificultad (50 niveles):
 *  - las figuras crecen de 4 a 7 casillas;
 *  - los giros pasan de cuartos de vuelta (niveles 1-8) a múltiplos de 45° (9-20) y a
 *    cualquier ángulo en pasos de 15° (21-50), y el giro máximo sube de 90° a 180°;
 *  - el tiempo para responder baja de 8 s a 3 s;
 *  - desde el nivel 30 también la figura de referencia aparece girada.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { decimal, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsRotacion {
  /** Casillas de la figura. */
  casillas: number;
  /** Los giros son múltiplos de este ángulo (grados). */
  pasoAngulo: number;
  /** Giro máximo entre las dos figuras (grados). */
  anguloMax: number;
  /** Tiempo para responder (ms). */
  limite: number;
  /** La figura de referencia también aparece girada. */
  referenciaGirada: boolean;
}

export function nivelesRotacion(n: number): ParamsRotacion {
  const k = (n - 1) / 49;
  const pasoAngulo = n <= 8 ? 90 : n <= 20 ? 45 : 15;
  return {
    casillas: n < 8 ? 4 : n < 20 ? 5 : n < 36 ? 6 : 7,
    pasoAngulo,
    anguloMax: Math.max(pasoAngulo, Math.round(escalar(n, 1, 40, 90, 180) / pasoAngulo) * pasoAngulo),
    limite: Math.round((3000 + 5000 * Math.pow(1 - k, 1.3)) / 50) * 50,
    referenciaGirada: n >= 30,
  };
}

// ───────────────────────────── Poliominós ─────────────────────────────

export interface Celda {
  x: number;
  y: number;
}

/** Lleva la figura a la esquina (mínimos en 0) y ordena sus casillas: forma canónica. */
export function normalizar(celdas: readonly Celda[]): Celda[] {
  let minX = Infinity;
  let minY = Infinity;
  for (const c of celdas) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
  }
  return celdas.map((c) => ({ x: c.x - minX, y: c.y - minY })).sort((a, b) => a.y - b.y || a.x - b.x);
}

/** Texto único por figura (independiente de dónde esté y del orden de sus casillas). */
export function claveDe(celdas: readonly Celda[]): string {
  return normalizar(celdas)
    .map((c) => `${c.x},${c.y}`)
    .join(';');
}

/** Un cuarto de vuelta. */
export function rotar90(celdas: readonly Celda[]): Celda[] {
  return celdas.map((c) => ({ x: -c.y, y: c.x }));
}

/** Imagen en un espejo vertical. */
export function reflejar(celdas: readonly Celda[]): Celda[] {
  return celdas.map((c) => ({ x: -c.x, y: c.y }));
}

/**
 * ¿Es quiral? Lo es si ninguna de sus cuatro rotaciones coincide con su reflejo. (Para una
 * figura hecha de casillas basta probar los cuartos de vuelta: cualquier otro giro deja las
 * casillas torcidas y no puede coincidir.)
 */
export function esQuiral(celdas: readonly Celda[]): boolean {
  const espejo = claveDe(reflejar(celdas));
  let giro: Celda[] = celdas.slice();
  for (let i = 0; i < 4; i++) {
    if (claveDe(giro) === espejo) return false;
    giro = rotar90(giro);
  }
  return true;
}

/** ¿Están todas las casillas unidas por los lados? */
export function esConexa(celdas: readonly Celda[]): boolean {
  if (celdas.length === 0) return false;
  const todas = new Set(celdas.map((c) => `${c.x},${c.y}`));
  if (todas.size !== celdas.length) return false;
  const vistas = new Set<string>();
  const cola: Celda[] = [celdas[0]!];
  vistas.add(`${celdas[0]!.x},${celdas[0]!.y}`);
  while (cola.length > 0) {
    const c = cola.pop()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const k = `${c.x + dx},${c.y + dy}`;
      if (todas.has(k) && !vistas.has(k)) {
        vistas.add(k);
        cola.push({ x: c.x + dx, y: c.y + dy });
      }
    }
  }
  return vistas.size === celdas.length;
}

const VECINOS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Poliominó al azar: crece casilla a casilla desde una, siempre pegado a lo que ya hay. */
export function generarPoliomino(azar: Azar, casillas: number): Celda[] {
  const n = Math.max(1, Math.round(casillas));
  const celdas: Celda[] = [{ x: 0, y: 0 }];
  const ocupadas = new Set<string>(['0,0']);
  while (celdas.length < n) {
    const base = azar.elegir(celdas);
    const [dx, dy] = azar.elegir(VECINOS);
    const x = base.x + dx;
    const y = base.y + dy;
    const k = `${x},${y}`;
    if (ocupadas.has(k)) continue;
    ocupadas.add(k);
    celdas.push({ x, y });
  }
  return normalizar(celdas);
}

/** Una «L» de n casillas: quiral para n ≥ 4. Es la figura de reserva si el azar no da otra. */
export function figuraEnL(casillas: number): Celda[] {
  const n = Math.max(4, Math.round(casillas));
  const celdas: Celda[] = [];
  for (let y = 0; y < n - 1; y++) celdas.push({ x: 0, y });
  celdas.push({ x: 1, y: n - 2 });
  return normalizar(celdas);
}

/** Poliominó quiral al azar de `casillas` casillas (mínimo 4: con menos no los hay). */
export function generarFiguraQuiral(azar: Azar, casillas: number): Celda[] {
  const n = Math.max(4, Math.round(casillas));
  for (let intento = 0; intento < 200; intento++) {
    const figura = generarPoliomino(azar, n);
    if (esQuiral(figura)) return figura;
  }
  return figuraEnL(n);
}

/** Giros posibles (en grados, positivos) para un paso y un máximo dados. */
export function girosPosibles(paso: number, maximo: number): number[] {
  const giros: number[] = [];
  for (let a = paso; a <= maximo + 0.001; a += paso) giros.push(a);
  return giros.length > 0 ? giros : [paso];
}

/**
 * Tamaño de la figura: ancho y alto en casillas y radio (en casillas) del círculo centrado
 * en su caja que la contiene entera, gire como gire.
 */
export function medidas(celdas: readonly Celda[]): { ancho: number; alto: number; radio: number } {
  let maxX = 0;
  let maxY = 0;
  for (const c of celdas) {
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }
  const ancho = maxX + 1;
  const alto = maxY + 1;
  let radio = 0;
  for (const c of celdas) {
    // Esquina de la casilla más alejada del centro de la caja.
    const dx = Math.max(Math.abs(c.x - ancho / 2), Math.abs(c.x + 1 - ancho / 2));
    const dy = Math.max(Math.abs(c.y - alto / 2), Math.abs(c.y + 1 - alto / 2));
    radio = Math.max(radio, Math.hypot(dx, dy));
  }
  return { ancho, alto, radio };
}

export const rotacion: GameDefinition<ParamsRotacion> = {
  id: 'rotacion',
  numero: 17,
  nombre: 'Rotación',
  categoria: 'flexibilidad',
  area: 'flexibilidad',
  otrasAreas: ['razonamiento'],
  lema: '¿Es la misma figura girada o su reflejo?',
  descripcion:
    'Verás dos figuras. La segunda está girada: decide si es la misma que la primera o su imagen en un espejo. Para saberlo tendrás que darle la vuelta mentalmente.',
  entrena:
    'Rotación mental y flexibilidad espacial: transformar una imagen en la cabeza y mirarla desde otro punto de vista.',
  base: 'Tarea de rotación mental de Shepard y Metzler (1971).',
  instrucciones: [
    'Compara las dos figuras.',
    'Gira mentalmente la segunda hasta ponerla como la primera.',
    'Si encajan, pulsa «Igual»; si es su reflejo, pulsa «Espejo».',
  ],
  controles: { tactil: 'Toca «Espejo» o «Igual»', teclado: '← espejo · → igual' },
  duracion: 75,
  adaptacion: 'ensayo',
  pasoEscalera: 0.6,
  alAgotar: 'cortar',
  contrarreloj: { inicio: 35, premio: 3, castigo: 4 },
  ensayosZen: 20,
  niveles: nivelesRotacion,
  columnas: [
    { titulo: 'Figura', valor: (p) => `${p.casillas} casillas` },
    { titulo: 'Giro', valor: (p) => `hasta ${p.anguloMax}° en pasos de ${p.pasoAngulo}°` },
    { titulo: 'Referencia', valor: (p) => (p.referenciaGirada ? 'Referencia girada' : 'Referencia derecha') },
    { titulo: 'Tiempo', valor: (p) => segundos(p.limite, 1) },
  ],
  metricas: [
    {
      clave: 'msPorGrado',
      titulo: 'Tiempo por grado',
      formato: (v) => `${decimal(v, 1)} ms/°`,
      ayuda: 'Cuánto tardas de más por cada grado que hay que girar la figura. Cuanto menor, más ágil es tu rotación mental.',
      menorEsMejor: true,
    },
    { clave: 'precisionEspejo', titulo: 'Aciertos con reflejos', formato: porcentaje },
  ],
  cargar: () => import('./juego'),
};
