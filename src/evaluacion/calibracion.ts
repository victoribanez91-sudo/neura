/**
 * Calibración de latencia antes de las pruebas de velocidad.
 *
 * Qué se puede medir por programa y qué no: se mide la frecuencia real de la pantalla, lo
 * regulares que son sus fotogramas y cuánto tarda la app en recibir una pulsación desde que
 * el sistema la anota. NO se puede medir lo que tardan el ratón, el teclado y el panel de la
 * pantalla: eso solo se estima, y por eso el resultado lleva un margen de duda.
 */
import { desviacion, media, mediana } from '../nucleo/estadistica';
import type { Calibracion } from './tipos';

/** Fotogramas que se observan. */
const FOTOGRAMAS = 150;

/**
 * Retardo fijo que se supone al equipo además del de los fotogramas (ms): ratón o teclado
 * USB y panel de la pantalla. Es una suposición razonable para un PC corriente, no una
 * medida, y por eso se suma a la duda.
 */
const RETARDO_PERIFERICOS = 10;

export function resumirCalibracion(intervalos: readonly number[], retardosEntrada: readonly number[]): Calibracion {
  const periodo = mediana(intervalos);
  const variacion = desviacion(intervalos);
  const retardoEntrada = retardosEntrada.length ? Math.max(0, media(retardosEntrada)) : 0;
  // El estímulo se pinta en el fotograma siguiente a pedirlo y aparece, de media, fotograma y
  // medio después; a eso se suma lo que tarda la pulsación en llegar.
  const retardoEstimado = 1.5 * periodo + retardoEntrada + RETARDO_PERIFERICOS;
  const hz = 1000 / periodo;
  return {
    hz: Math.round(hz * 10) / 10,
    periodo: Math.round(periodo * 100) / 100,
    variacion: Math.round(variacion * 100) / 100,
    retardoEntrada: Math.round(retardoEntrada * 10) / 10,
    retardoEstimado: Math.round(retardoEstimado * 10) / 10,
    duda: Math.round((periodo + RETARDO_PERIFERICOS) * 10) / 10,
    fiable: hz >= 50 && variacion < periodo * 0.35,
  };
}

/** Observa los fotogramas de la pantalla. `alAvanzar` recibe el progreso (0-1). */
export function medirFotogramas(alAvanzar?: (p: number) => void): Promise<number[]> {
  return new Promise((resolver) => {
    const intervalos: number[] = [];
    let anterior = 0;
    const paso = (t: number): void => {
      if (anterior > 0) intervalos.push(t - anterior);
      anterior = t;
      alAvanzar?.(intervalos.length / FOTOGRAMAS);
      if (intervalos.length < FOTOGRAMAS) requestAnimationFrame(paso);
      else resolver(intervalos.slice(10)); // Los primeros suelen ser irregulares.
    };
    requestAnimationFrame(paso);
  });
}
