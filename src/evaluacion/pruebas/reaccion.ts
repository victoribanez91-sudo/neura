/**
 * Tiempo de reacción simple visual. Código puro.
 *
 * Paradigma parecido al de Woods et al. (2015): aparece una diana a la izquierda o a la
 * derecha del centro y hay que pulsar en cuanto se vea. Los intervalos entre estímulos van
 * de 1 a 2 segundos, para que no se pueda adivinar el momento. 20 ensayos de práctica y 100
 * de prueba. Solo cuentan las respuestas entre 110 y 1000 ms, como en el artículo.
 */
import type { Azar } from '../../nucleo/azar';
import { desviacion, media, mediana } from '../../nucleo/estadistica';
import type { ResultadoReaccion } from '../tipos';

export const ENSAYOS_PRACTICA = 20;
export const ENSAYOS_PRUEBA = 100;
export const RT_MIN = 110;
export const RT_MAX = 1000;
/** Intervalos posibles entre un estímulo y el siguiente (ms). */
export const INTERVALOS = [1000, 1250, 1500, 1750, 2000] as const;

export interface EnsayoReaccion {
  espera: number;
  lado: -1 | 1;
}

export function planReaccion(azar: Azar, cuantos: number): EnsayoReaccion[] {
  const plan: EnsayoReaccion[] = [];
  for (let i = 0; i < cuantos; i++) {
    plan.push({ espera: INTERVALOS[i % INTERVALOS.length]!, lado: i % 2 === 0 ? -1 : 1 });
  }
  return azar.barajar(plan);
}

/** `tiempos`: ms de cada respuesta válida. */
export function resumirReaccion(tiempos: readonly number[], anticipaciones: number, omisiones: number): ResultadoReaccion {
  const validos = tiempos.filter((t) => t >= RT_MIN && t <= RT_MAX);
  return {
    tipo: 'reaccion',
    media: validos.length ? Math.round(media(validos) * 10) / 10 : 0,
    mediana: validos.length ? Math.round(mediana(validos) * 10) / 10 : 0,
    desviacion: validos.length > 1 ? Math.round(desviacion(validos) * 10) / 10 : 0,
    validos: validos.length,
    anticipaciones,
    omisiones: omisiones + (tiempos.length - validos.length),
  };
}
