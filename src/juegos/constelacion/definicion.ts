/**
 * Juego 1 · Constelación (memoria visoespacial).
 *
 * Tarea de bloques de Corsi: unas estrellas se encienden una a una y hay que tocarlas después
 * en el mismo orden. La longitud máxima que se recuerda sin fallar es la «amplitud
 * visoespacial».
 *
 * Curva de dificultad (50 niveles):
 *  - la secuencia crece de 3 a 9 estrellas;
 *  - hay cada vez más estrellas en el cielo (6 → 16), es decir, más sitios donde equivocarse;
 *  - el ritmo de presentación se acelera (0,85 s → 0,42 s por estrella);
 *  - desde el nivel 28 la constelación gira antes de responder (30° → 180°): ya no basta con
 *    recordar puntos de la pantalla, hay que recordar la figura.
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { decimal, segundos } from '../../nucleo/formato';

export interface ParamsConstelacion {
  /** Estrellas de la secuencia. */
  longitud: number;
  /** Estrellas en el cielo. */
  estrellas: number;
  /** Tiempo que brilla cada estrella (ms). */
  ritmo: number;
  /** Grados que gira la constelación antes de responder. */
  giro: number;
}

const GIROS = [30, 45, 60, 90, 120, 150, 180];

export function nivelesConstelacion(n: number): ParamsConstelacion {
  const longitud = n < 5 ? 3 : n < 11 ? 4 : n < 18 ? 5 : n < 26 ? 6 : n < 34 ? 7 : n < 42 ? 8 : 9;
  return {
    longitud,
    estrellas: Math.max(longitud + 2, Math.round(escalar(n, 1, 50, 6, 16))),
    ritmo: Math.round(escalar(n, 1, 50, 850, 420) / 10) * 10,
    giro: n < 28 ? 0 : GIROS[Math.min(GIROS.length - 1, Math.floor((n - 28) / 3.3))]!,
  };
}

export const constelacion: GameDefinition<ParamsConstelacion> = {
  id: 'constelacion',
  numero: 1,
  nombre: 'Constelación',
  categoria: 'memoria',
  area: 'memoria',
  lema: 'Repite el orden en que se encienden las estrellas.',
  descripcion:
    'Unas estrellas se iluminan una tras otra. Cuando terminen, tócalas en el mismo orden. Cada acierto alarga la secuencia.',
  entrena:
    'Memoria de trabajo visoespacial: retener durante unos segundos una serie de posiciones y su orden.',
  base: 'Tarea de bloques de Corsi.',
  instrucciones: [
    'Mira qué estrellas se encienden y en qué orden.',
    'Cuando sea tu turno, tócalas en ese mismo orden.',
    'Un fallo acorta la siguiente secuencia; un acierto la alarga.',
  ],
  controles: { tactil: 'Toca las estrellas', teclado: 'Teclas de cada estrella (1-9, 0, Q-Y)' },
  duracion: 90,
  adaptacion: 'ensayo',
  pasoEscalera: 1.5,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 40, premio: 8, castigo: 6 },
  ensayosZen: 10,
  niveles: nivelesConstelacion,
  columnas: [
    { titulo: 'Secuencia', valor: (p) => `${p.longitud} estrellas` },
    { titulo: 'Cielo', valor: (p) => `${p.estrellas} en el cielo` },
    { titulo: 'Ritmo', valor: (p) => segundos(p.ritmo, 2) },
    { titulo: 'Giro', valor: (p) => (p.giro === 0 ? 'Sin giro' : `Gira ${p.giro}°`) },
  ],
  metricas: [
    {
      clave: 'amplitudMax',
      titulo: 'Amplitud máxima',
      formato: (v) => `${Math.round(v)} estrellas`,
      ayuda: 'La secuencia más larga que has repetido sin fallar.',
    },
    { clave: 'amplitudMedia', titulo: 'Amplitud media', formato: (v) => decimal(v, 1) },
  ],
  cargar: () => import('./juego'),
};
