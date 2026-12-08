/**
 * Juego 12 · Ojo de halcón (velocidad perceptiva).
 *
 * Tarea de «campo visual útil»: un destello muy breve enseña a la vez una figura en el
 * centro y un punto en la periferia. Después hay que decir qué figura era Y dónde estaba el
 * punto. Mide cuánta información visual se recoge de un solo vistazo, sin mover los ojos, y
 * con qué rapidez.
 *
 * Curva de dificultad (50 niveles):
 *  - el destello se acorta de 500 ms a 60 ms (rápido al principio, fino al final);
 *  - el punto aparece cada vez más lejos del centro (250 → 460 unidades);
 *  - desde el nivel 12 la periferia se llena de distractores (4 → 24 triángulos tenues);
 *  - las dos figuras posibles del centro (estrella de cuatro puntas y rombo) se parecen cada
 *    vez más: la estrella se va «rellenando» hasta ser casi un rombo.
 *
 * No se mide el tiempo de respuesta: aquí la velocidad está en el destello, no en la mano.
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, porcentaje } from '../../nucleo/formato';

export interface ParamsHalcon {
  /** Duración del destello (ms). */
  exposicion: number;
  /** Distancia del punto al centro (unidades del tablero). */
  excentricidad: number;
  /** Distractores en la periferia. */
  distractores: number;
  /** Parecido entre las dos figuras centrales (0 = muy distintas; 1 = casi iguales). */
  similitud: number;
}

export function nivelesHalcon(n: number): ParamsHalcon {
  const k = (n - 1) / 49;
  return {
    exposicion: Math.round((60 + 440 * Math.pow(1 - k, 1.8)) / 10) * 10,
    excentricidad: Math.round(escalar(n, 1, 50, 250, 460)),
    distractores: n < 12 ? 0 : Math.round(escalar(n, 12, 50, 4, 24)),
    similitud: Math.round(escalar(n, 1, 50, 0, 1) * 100) / 100,
  };
}

/** Las 8 direcciones del punto, en sentido horario empezando por la derecha. */
export const DIRECCIONES = 8;

/**
 * Tecla de cada dirección, con la disposición del teclado numérico (8 arriba, 6 derecha,
 * 2 abajo, 4 izquierda y las diagonales en las esquinas). Las mismas cifras valen en la fila
 * de números.
 */
export const TECLA_DIRECCION: readonly string[] = ['6', '3', '2', '1', '4', '7', '8', '9'];

/** Dirección (0-7) que corresponde a un desplazamiento respecto al centro (y crece hacia abajo). */
export function direccionDe(dx: number, dy: number): number {
  const paso = Math.PI / 4;
  const k = Math.round(Math.atan2(dy, dx) / paso);
  return ((k % DIRECCIONES) + DIRECCIONES) % DIRECCIONES;
}

/**
 * Radio interior (fracción del exterior) de la estrella de cuatro puntas. Con 0,707 la
 * estrella sería exactamente un rombo; el parecido la acerca a ese valor sin alcanzarlo.
 */
export function interiorEstrella(similitud: number): number {
  const s = Math.min(1, Math.max(0, similitud));
  return 0.32 + 0.24 * s;
}

/** Peso del ensayo: vale más cuanto más breve es el destello (1 con 500 ms o más; 2 con 60 ms). */
export function pesoDestello(exposicionMs: number): number {
  return 1 + Math.min(1, Math.max(0, (500 - exposicionMs) / 440));
}

export const halcon: GameDefinition<ParamsHalcon> = {
  id: 'halcon',
  numero: 12,
  nombre: 'Ojo de halcón',
  categoria: 'velocidad',
  area: 'velocidad',
  otrasAreas: ['atencion'],
  lema: 'Un destello: ¿qué había en el centro y dónde estaba el punto?',
  descripcion:
    'Mira al centro. Un destello muy breve enseña una figura en el centro y, a la vez, un punto en algún lugar alrededor. Después di qué figura era y señala dónde estaba el punto.',
  entrena:
    'Velocidad perceptiva y amplitud del campo visual útil: recoger de un vistazo lo que hay en el centro y en la periferia a la vez.',
  base: 'Tarea de campo visual útil (UFOV; Ball y Owsley).',
  instrucciones: [
    'Mira al centro y espera el destello.',
    'Primero di qué figura había en el centro.',
    'Después señala en qué dirección estaba el punto.',
  ],
  controles: { tactil: 'Toca la figura y luego la dirección', teclado: '← → para la figura · cifras 1-9 para la dirección' },
  duracion: 75,
  adaptacion: 'ensayo',
  pasoEscalera: 1,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 40, premio: 4, castigo: 5 },
  ensayosZen: 12,
  aciertosTutorial: 2,
  niveles: nivelesHalcon,
  columnas: [
    { titulo: 'Destello', valor: (p) => milisegundos(p.exposicion) },
    { titulo: 'Distancia', valor: (p) => `punto a ${p.excentricidad} u` },
    { titulo: 'Distractores', valor: (p) => (p.distractores === 0 ? 'Sin distractores' : `${p.distractores} distractores`) },
    { titulo: 'Figuras', valor: (p) => `figuras ${porcentaje(p.similitud)} parecidas` },
  ],
  metricas: [
    {
      clave: 'exposicionMin',
      titulo: 'Destello más breve acertado',
      formato: milisegundos,
      ayuda: 'El destello más corto en el que acertaste la figura y la dirección.',
      menorEsMejor: true,
    },
    { clave: 'aciertoCentro', titulo: 'Figura del centro', formato: porcentaje },
    { clave: 'aciertoPeriferia', titulo: 'Dirección del punto', formato: porcentaje },
  ],
  cargar: () => import('./juego'),
};
