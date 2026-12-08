/**
 * Juego 14 · Diana (reflejos y precisión del movimiento).
 *
 * Puntería rápida: aparecen dianas en puntos al azar y hay que tocarlas cuanto antes y lo más
 * cerca posible del centro, antes de que se cierren. Es la situación que describe la ley de
 * Fitts: cuanto más pequeño y lejano es el blanco, más cuesta acertar deprisa.
 *
 * Curva de dificultad (50 niveles):
 *  - las dianas encogen (radio 110 → 40 unidades) y duran menos (2,2 s → 0,75 s);
 *  - hay más a la vez: 1 (niveles 1-13), 2 (14-31) y 3 (32-50);
 *  - desde el nivel 10 se cuelan señuelos (un cuadrado con un aspa) que NO hay que tocar
 *    (8 % → 30 %);
 *  - desde el 22 las dianas se mueven (40 → 180 unidades por segundo).
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsDiana {
  /** Radio de la diana (unidades del tablero). */
  radio: number;
  /** Tiempo que permanece la diana (ms). */
  vida: number;
  /** Dianas (o señuelos) a la vez en el tablero. */
  simultaneas: number;
  /** Probabilidad de que lo que aparece sea un señuelo. */
  senuelos: number;
  /** Velocidad a la que se mueven (unidades por segundo). */
  velocidad: number;
}

/** Como mucho, tantas a la vez. */
export const MAX_DIANAS = 3;

export function nivelesDiana(n: number): ParamsDiana {
  const k = (n - 1) / 49;
  return {
    radio: Math.round(escalar(n, 1, 50, 110, 40)),
    vida: Math.round((750 + 1450 * Math.pow(1 - k, 1.4)) / 10) * 10,
    simultaneas: n < 14 ? 1 : n < 32 ? 2 : MAX_DIANAS,
    senuelos: n < 10 ? 0 : Math.round(escalar(n, 10, 50, 0.08, 0.3) * 100) / 100,
    velocidad: n < 22 ? 0 : Math.round(escalar(n, 22, 50, 40, 180) / 5) * 5,
  };
}

/**
 * Peso del acierto según la puntería: 1,5 en el centro exacto y 1 en el borde de la diana.
 * `distancia` y `radio` van en las mismas unidades.
 */
export function pesoPunteria(distancia: number, radio: number): number {
  if (radio <= 0) return 1;
  const dentro = Math.min(1, Math.max(0, 1 - distancia / radio));
  return 1 + 0.5 * dentro;
}

export const diana: GameDefinition<ParamsDiana> = {
  id: 'diana',
  numero: 14,
  nombre: 'Diana',
  categoria: 'velocidad',
  area: 'reflejos',
  lema: 'Toca cada diana rápido y en el centro.',
  descripcion:
    'Las dianas aparecen en cualquier punto y se van cerrando. Tócalas antes de que desaparezcan y lo más cerca posible del centro. En niveles altos se mueven, salen varias a la vez y hay señuelos que no debes tocar.',
  entrena:
    'Rapidez y precisión del movimiento hacia un blanco: localizarlo, apuntar y acertar en muy poco tiempo.',
  base: 'Tareas de puntería rápida y ley de Fitts (1954).',
  instrucciones: [
    'Toca cada diana antes de que su aro se cierre.',
    'Cuanto más cerca del centro, más puntos.',
    'Si aparece un cuadrado con un aspa, no lo toques.',
  ],
  controles: { tactil: 'Toca las dianas', teclado: 'Ratón, o las teclas 1-3 de cada diana' },
  duracion: 60,
  adaptacion: 'ensayo',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 25, premio: 0.8, castigo: 3 },
  ensayosZen: 40,
  niveles: nivelesDiana,
  columnas: [
    { titulo: 'Tamaño', valor: (p) => `radio ${p.radio}` },
    { titulo: 'Duración', valor: (p) => segundos(p.vida, 2) },
    { titulo: 'A la vez', valor: (p) => (p.simultaneas === 1 ? '1 diana' : `${p.simultaneas} a la vez`) },
    {
      titulo: 'Extras',
      valor: (p) => {
        const partes: string[] = [];
        if (p.senuelos > 0) partes.push(`${porcentaje(p.senuelos)} señuelos`);
        if (p.velocidad > 0) partes.push(`se mueven a ${p.velocidad} u/s`);
        return partes.length === 0 ? 'Quietas, sin señuelos' : partes.join(', ');
      },
    },
  ],
  metricas: [
    {
      clave: 'errorMedio',
      titulo: 'Desvío medio',
      formato: (v) => `${Math.round(v)} u`,
      ayuda: 'Distancia media entre tu toque y el centro de la diana (el tablero mide 1000 unidades de lado corto).',
      menorEsMejor: true,
    },
    { clave: 'trMedio', titulo: 'Tiempo hasta tocar', formato: milisegundos, menorEsMejor: true },
  ],
  cargar: () => import('./juego'),
};
