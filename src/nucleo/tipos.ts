/**
 * Tipos básicos compartidos por toda la app (sin dependencias de DOM ni de librerías).
 */

/** Las 8 áreas cognitivas que se miden y se muestran en el radar. */
export type AreaId =
  | 'memoria'
  | 'atencion'
  | 'velocidad'
  | 'reflejos'
  | 'flexibilidad'
  | 'razonamiento'
  | 'calculo'
  | 'lenguaje';

/** Las 6 familias en las que se agrupan los juegos (y sus sonidos por defecto). */
export type CategoriaId =
  | 'memoria'
  | 'atencion'
  | 'velocidad'
  | 'flexibilidad'
  | 'razonamiento'
  | 'lenguaje';

/**
 * Cómo se decide la dificultad de una partida:
 *  - adaptativo: escalera automática (por defecto).
 *  - fijo: una de las 5 dificultades.
 *  - nivel: uno de los 50 niveles, elegido a mano.
 *  - evaluacion / medidor / reto: partidas lanzadas por la evaluación, el medidor de
 *    reflejos diario o un reto; se guardan aparte para no mezclar condiciones.
 */
export type ModoJuego = 'adaptativo' | 'fijo' | 'nivel' | 'evaluacion' | 'medidor' | 'reto';

/** Variante de reloj. */
export type Variante = 'normal' | 'zen' | 'contrarreloj';

export type Dificultad = 'facil' | 'normal' | 'dificil' | 'experto' | 'elite';

/** Con qué ha respondido el jugador; las métricas de reacción se separan por este tipo. */
export type TipoEntrada = 'tactil' | 'raton' | 'teclado';

export type TipoDispositivo = 'pc' | 'iphone' | 'web';

export const NIVEL_MIN = 1;
export const NIVEL_MAX = 50;

export const DIFICULTADES: readonly Dificultad[] = ['facil', 'normal', 'dificil', 'experto', 'elite'];

/** Nivel de la tabla de 50 al que equivale cada dificultad fija. */
export const NIVEL_DE_DIFICULTAD: Record<Dificultad, number> = {
  facil: 6,
  normal: 16,
  dificil: 27,
  experto: 38,
  elite: 47,
};

export const NOMBRE_DIFICULTAD: Record<Dificultad, string> = {
  facil: 'Fácil',
  normal: 'Normal',
  dificil: 'Difícil',
  experto: 'Experto',
  elite: 'Élite',
};

export const NOMBRE_VARIANTE: Record<Variante, string> = {
  normal: 'Clásico',
  zen: 'Zen',
  contrarreloj: 'Contrarreloj',
};

/** Resumen estadístico de tiempos de reacción (en milisegundos). */
export interface ResumenTR {
  media: number;
  mediana: number;
  desviacion: number;
  n: number;
}
