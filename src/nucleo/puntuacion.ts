/**
 * Puntuación común a todos los juegos.
 *
 * Cada acierto vale:  base(nivel) × factorVelocidad × multiplicadorRacha × peso
 *
 *  - base(nivel): los niveles altos puntúan más (50 + 10·nivel).
 *  - factorVelocidad: hasta +50 % por responder rápido respecto al tiempo límite del ensayo.
 *  - multiplicadorRacha: +5 % por acierto seguido, hasta ×2 con 20 seguidos.
 *  - peso: lo fija cada juego (p. ej. una secuencia de 7 vale más que una de 3).
 *
 * Los fallos no restan puntos: cortan la racha (y en adaptativo bajan el nivel).
 */
import { limitar } from './estadistica';
import { NIVEL_MAX } from './tipos';

export function puntosBase(nivel: number): number {
  return 50 + 10 * limitar(nivel, 1, NIVEL_MAX);
}

export function factorVelocidad(tr?: number, limite?: number): number {
  if (tr === undefined || limite === undefined || limite <= 0) return 1;
  return 1 + 0.5 * limitar(1 - tr / limite, 0, 1);
}

export function multiplicadorRacha(racha: number): number {
  return 1 + Math.min(Math.max(racha, 0), 20) * 0.05;
}

export function puntosEnsayo(
  nivel: number,
  racha: number,
  tr?: number,
  limite?: number,
  peso = 1,
): number {
  return Math.round(puntosBase(nivel) * factorVelocidad(tr, limite) * multiplicadorRacha(racha) * peso);
}

/**
 * Estrellas (0-3) de una partida a nivel fijo, según precisión y velocidad (0..1, donde
 * 1 es "tan rápido como permite el juego" y 0 "agotando el tiempo").
 */
export function calcularEstrellas(precision: number, velocidad: number): 0 | 1 | 2 | 3 {
  if (precision >= 0.9 && velocidad >= 0.55) return 3;
  if (precision >= 0.8 && velocidad >= 0.3) return 2;
  if (precision >= 0.6) return 1;
  return 0;
}

/**
 * "Nivel efectivo" de una partida: en adaptativo es la estimación de la escalera; a nivel
 * fijo se corrige el nivel jugado según la precisión (80 % = el nivel tal cual).
 */
export function nivelEfectivo(adaptativo: boolean, nivel: number, estimado: number, precision: number): number {
  if (adaptativo) return limitar(estimado, 0, NIVEL_MAX);
  const factor = limitar(0.5 + 0.5 * (precision / 0.8), 0.25, 1.125);
  return limitar(nivel * factor, 0, NIVEL_MAX);
}

/** Índice de rendimiento de una partida (0-1000): 20 puntos por nivel efectivo. */
export function indiceDeNivel(nivelEf: number): number {
  return Math.round(limitar(nivelEf, 0, NIVEL_MAX) * 20);
}
