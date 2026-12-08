/**
 * Juego 5 · Rutas (memoria espacial de recorridos).
 *
 * Se dibuja un camino casilla a casilla sobre una rejilla y desaparece; hay que rehacerlo
 * desde la salida. A diferencia de recordar puntos sueltos, aquí cada paso se apoya en el
 * anterior: se retiene una trayectoria, como al memorizar un trayecto en un plano.
 *
 * Curva de dificultad (50 niveles):
 *  - la rejilla crece de 4×4 a 7×7 (más sitios por donde pudo pasar el camino);
 *  - el camino se alarga de 4 a 14 casillas;
 *  - se dibuja cada vez más deprisa (0,45 s → 0,22 s por casilla);
 *  - desde el nivel 25 la casilla de salida ya no se marca al responder: también hay que
 *    recordar por dónde empezaba.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { decimal, segundos } from '../../nucleo/formato';

export interface ParamsRutas {
  /** Casillas por lado de la rejilla. */
  lado: number;
  /** Casillas del camino. */
  longitud: number;
  /** Tiempo que tarda en dibujarse cada casilla (ms). */
  ritmo: number;
  /** La casilla de salida no se marca al responder. */
  salidaOculta: boolean;
}

export const MAX_LADO = 7;

export function nivelesRutas(n: number): ParamsRutas {
  return {
    lado: n <= 10 ? 4 : n <= 24 ? 5 : n <= 38 ? 6 : MAX_LADO,
    longitud: Math.min(14, 4 + Math.floor((n - 1) / 4.5)),
    ritmo: Math.round(escalar(n, 1, 50, 450, 220)),
    salidaOculta: n >= 25,
  };
}

/** Casillas vecinas (arriba, abajo, izquierda, derecha) de una casilla, por índice. */
export function vecinas(celda: number, lado: number): number[] {
  const columna = celda % lado;
  const fila = Math.floor(celda / lado);
  const lista: number[] = [];
  if (fila > 0) lista.push(celda - lado);
  if (fila < lado - 1) lista.push(celda + lado);
  if (columna > 0) lista.push(celda - 1);
  if (columna < lado - 1) lista.push(celda + 1);
  return lista;
}

/**
 * Camino al azar sobre una rejilla de `lado × lado`: `longitud` casillas, cada una vecina de
 * la anterior y sin pasar dos veces por la misma. Las casillas se numeran por filas (la 0 es
 * la de arriba a la izquierda). Se construye con vuelta atrás, así que siempre llega a la
 * longitud pedida mientras quepa en la rejilla.
 */
export function generarCamino(azar: Azar, lado: number, longitud: number): number[] {
  const total = lado * lado;
  const meta = Math.max(1, Math.min(Math.floor(longitud), total));
  const visitada = new Array<boolean>(total).fill(false);
  const camino: number[] = [];

  const extender = (celda: number): boolean => {
    visitada[celda] = true;
    camino.push(celda);
    if (camino.length >= meta) return true;
    for (const vecina of azar.barajar(vecinas(celda, lado))) {
      if (!visitada[vecina] && extender(vecina)) return true;
    }
    visitada[celda] = false;
    camino.pop();
    return false;
  };

  const salidas: number[] = [];
  for (let i = 0; i < total; i++) salidas.push(i);
  for (const salida of azar.barajar(salidas)) {
    if (extender(salida)) break;
  }
  return camino;
}

export const rutas: GameDefinition<ParamsRutas> = {
  id: 'rutas',
  numero: 5,
  nombre: 'Rutas',
  categoria: 'memoria',
  area: 'memoria',
  lema: 'Memoriza el camino y vuelve a trazarlo.',
  descripcion:
    'Un camino se dibuja casilla a casilla sobre la rejilla y desaparece. Rehazlo desde la salida, arrastrando el dedo o tocando las casillas en orden.',
  entrena:
    'Memoria de trabajo espacial: retener una trayectoria, es decir, una serie de posiciones encadenadas y su orden.',
  base: 'Tareas de memoria de recorridos sobre una rejilla, emparentadas con los bloques de Corsi y los laberintos de memoria.',
  instrucciones: [
    'Observa por dónde va el camino, desde la primera casilla.',
    'Cuando desaparezca, rehazlo en el mismo orden.',
    'Puedes arrastrar el dedo o tocar las casillas una a una.',
  ],
  controles: { tactil: 'Arrastra o toca las casillas', teclado: 'Flechas (Espacio para elegir la salida)' },
  duracion: 90,
  adaptacion: 'ensayo',
  pasoEscalera: 1.5,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 40, premio: 8, castigo: 6 },
  ensayosZen: 10,
  aciertosTutorial: 2,
  niveles: nivelesRutas,
  columnas: [
    { titulo: 'Rejilla', valor: (p) => `${p.lado}×${p.lado}` },
    { titulo: 'Camino', valor: (p) => `${p.longitud} casillas` },
    { titulo: 'Ritmo', valor: (p) => segundos(p.ritmo, 2) },
    { titulo: 'Salida', valor: (p) => (p.salidaOculta ? 'Salida sin marcar' : 'Salida marcada') },
  ],
  metricas: [
    {
      clave: 'longitudMax',
      titulo: 'Camino más largo',
      formato: (v) => `${Math.round(v)} casillas`,
      ayuda: 'El camino más largo que has rehecho sin equivocarte.',
    },
    { clave: 'longitudMedia', titulo: 'Longitud media', formato: (v) => decimal(v, 1) },
  ],
  cargar: () => import('./juego'),
};
