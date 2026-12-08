/**
 * Juego 7 · Enjambre (atención sostenida y dividida).
 *
 * Seguimiento de múltiples objetos (MOT): se marcan unos puntos, todos se vuelven iguales y
 * se mueven mezclándose; al parar hay que señalar cuáles eran los marcados. Mide cuántos
 * objetos se pueden atender a la vez mientras se mueven.
 *
 * Curva de dificultad (50 niveles):
 *  - los puntos a seguir pasan de 2 a 6;
 *  - el enjambre crece (5 → 14 puntos): más distractores entre los que perderlos;
 *  - se mueven más deprisa (150 → 430 unidades por segundo) y durante más tiempo (5 → 9 s).
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsEnjambre {
  /** Puntos que hay que seguir. */
  objetivos: number;
  /** Puntos en total. */
  total: number;
  /** Velocidad (unidades del tablero por segundo). */
  velocidad: number;
  /** Tiempo de movimiento (ms). */
  duracion: number;
}

export const MAX_PUNTOS = 14;

export function nivelesEnjambre(n: number): ParamsEnjambre {
  const objetivos = n < 6 ? 2 : n < 16 ? 3 : n < 28 ? 4 : n < 40 ? 5 : 6;
  return {
    objetivos,
    total: Math.min(MAX_PUNTOS, objetivos * 2 + 1 + Math.floor(n / 15)),
    velocidad: Math.round(escalar(n, 1, 50, 150, 430) / 5) * 5,
    duracion: Math.round(escalar(n, 1, 50, 5000, 9000) / 100) * 100,
  };
}

export const enjambre: GameDefinition<ParamsEnjambre> = {
  id: 'enjambre',
  numero: 7,
  nombre: 'Enjambre',
  categoria: 'atencion',
  area: 'atencion',
  lema: 'No pierdas de vista los puntos marcados.',
  descripcion:
    'Unos puntos se iluminan un momento. Después todos se vuelven iguales y empiezan a moverse. Cuando paren, señala los que estaban iluminados.',
  entrena:
    'Atención dividida y sostenida: seguir varios objetos a la vez mientras se mueven y se cruzan con otros idénticos.',
  base: 'Tarea de seguimiento de múltiples objetos (Pylyshyn y Storm, 1988).',
  instrucciones: [
    'Fíjate en los puntos que se iluminan.',
    'Síguelos con la mirada mientras todos se mueven.',
    'Cuando paren, toca los que estaban iluminados.',
  ],
  controles: { tactil: 'Toca los puntos', teclado: 'Teclas de cada punto (1-9, 0, Q-R)' },
  duracion: 90,
  adaptacion: 'ensayo',
  pasoEscalera: 2,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 45, premio: 10, castigo: 8 },
  ensayosZen: 6,
  aciertosTutorial: 2,
  niveles: nivelesEnjambre,
  columnas: [
    { titulo: 'A seguir', valor: (p) => `${p.objetivos} puntos` },
    { titulo: 'Enjambre', valor: (p) => `${p.total} en total` },
    { titulo: 'Velocidad', valor: (p) => `${p.velocidad} u/s` },
    { titulo: 'Duración', valor: (p) => segundos(p.duracion, 0) },
  ],
  metricas: [
    {
      clave: 'aciertoParcial',
      titulo: 'Puntos bien seguidos',
      formato: porcentaje,
      ayuda: 'De todos los puntos que había que seguir, cuántos señalaste bien (aunque fallaras el ensayo).',
    },
    { clave: 'objetivosMax', titulo: 'Máximo seguido a la vez', formato: (v) => `${Math.round(v)} puntos` },
  ],
  cargar: () => import('./juego'),
};
