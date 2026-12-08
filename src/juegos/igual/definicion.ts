/**
 * Juego 10 · ¿Igual que antes? (velocidad de procesamiento).
 *
 * Comparación sucesiva: aparece una figura y hay que decidir, lo antes posible, si es igual
 * que la anterior. Es una tarea de velocidad perceptiva: la decisión es sencilla y lo que se
 * mide es cuántas comparaciones correctas caben en el tiempo.
 *
 * Curva de dificultad (50 niveles):
 *  - el tiempo por figura baja de 2,2 s a 0,6 s;
 *  - cada vez hay más formas y más parecidas entre sí;
 *  - desde el nivel 9 también cuenta el color (misma forma con otro color = distinta) y desde
 *    el 24, además, el relleno;
 *  - suben las «casi iguales»: figuras que comparten con la anterior todo menos un rasgo.
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsIgual {
  /** Tiempo para responder (ms). */
  limite: number;
  /** Formas distintas en juego. */
  formas: number;
  /** Colores en juego (1 = el color no cuenta). */
  colores: number;
  /** Rellenos en juego (1 = el relleno no cuenta). */
  rellenos: number;
  /** De las figuras distintas, proporción que solo cambia en un rasgo. */
  casiIguales: number;
}

export function nivelesIgual(n: number): ParamsIgual {
  const k = (n - 1) / 49;
  return {
    limite: Math.round((600 + 1600 * Math.pow(1 - k, 1.7)) / 10) * 10,
    formas: Math.min(10, 3 + Math.floor((n - 1) / 6)),
    colores: n < 9 ? 1 : n < 20 ? 2 : n < 34 ? 3 : 4,
    rellenos: n < 24 ? 1 : n < 40 ? 2 : 3,
    casiIguales: n < 9 ? 0 : Math.round(escalar(n, 9, 50, 0.3, 0.75) * 100) / 100,
  };
}

export const igual: GameDefinition<ParamsIgual> = {
  id: 'igual',
  numero: 10,
  nombre: '¿Igual que antes?',
  categoria: 'velocidad',
  area: 'velocidad',
  otrasAreas: ['memoria'],
  lema: 'Decide rápido si la figura es igual que la anterior.',
  descripcion:
    'Las figuras aparecen una tras otra. Para cada una, di si es exactamente igual que la anterior. En niveles altos también cuentan el color y el relleno.',
  entrena:
    'Velocidad de procesamiento: comparar y decidir sobre información sencilla en muy poco tiempo, manteniendo la precisión.',
  base: 'Tareas de comparación sucesiva y velocidad perceptiva (como los subtests de búsqueda de símbolos).',
  instrucciones: [
    'Fíjate en la primera figura.',
    'Cuando cambie, di si la nueva es igual o distinta que la anterior.',
    'Ve tan rápido como puedas sin fallar.',
  ],
  controles: { tactil: 'Toca «Distinta» o «Igual»', teclado: '← distinta · → igual' },
  duracion: 60,
  adaptacion: 'ensayo',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 25, premio: 1, castigo: 3 },
  ensayosZen: 50,
  niveles: nivelesIgual,
  columnas: [
    { titulo: 'Tiempo', valor: (p) => segundos(p.limite, 2) },
    { titulo: 'Formas', valor: (p) => `${p.formas} formas` },
    {
      titulo: 'Rasgos',
      valor: (p) => (p.colores === 1 ? 'Solo forma' : p.rellenos === 1 ? 'Forma y color' : 'Forma, color y relleno'),
    },
    { titulo: 'Casi iguales', valor: (p) => (p.casiIguales === 0 ? 'Sin trampas' : `${porcentaje(p.casiIguales)} casi iguales`) },
  ],
  metricas: [
    {
      clave: 'porMinuto',
      titulo: 'Aciertos por minuto',
      formato: (v) => String(Math.round(v)),
      ayuda: 'Comparaciones correctas por minuto: tu ritmo de trabajo.',
    },
    { clave: 'trIgual', titulo: 'Tiempo en «igual»', formato: milisegundos, menorEsMejor: true },
    { clave: 'trDistinta', titulo: 'Tiempo en «distinta»', formato: milisegundos, menorEsMejor: true },
  ],
  cargar: () => import('./juego'),
};
