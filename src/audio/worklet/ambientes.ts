/**
 * Fábrica de ambientes: de un identificador a su generador, más el nivel de calibración de
 * cada uno para que todos suenen con una sonoridad parecida al cambiar de uno a otro.
 */
import type { IdAmbiente } from '../tipos';
import {
  Chimenea,
  Lluvia,
  Olas,
  Rio,
  RuidoBlanco,
  RuidoMarron,
  RuidoRosa,
  Tormenta,
  Viento,
  type Generador,
} from './ambientes1';
import { Biblioteca, Bosque, Cafeteria, Espacio, Flujo } from './ambientes2';

export function crearAmbiente(id: IdAmbiente, fs: number, semilla: number): Generador {
  switch (id) {
    case 'lluvia':
      return new Lluvia(fs, semilla);
    case 'tormenta':
      return new Tormenta(fs, semilla);
    case 'bosque':
      return new Bosque(fs, semilla);
    case 'rio':
      return new Rio(fs, semilla);
    case 'olas':
      return new Olas(fs, semilla);
    case 'viento':
      return new Viento(fs, semilla);
    case 'chimenea':
      return new Chimenea(fs, semilla);
    case 'cafeteria':
      return new Cafeteria(fs, semilla);
    case 'biblioteca':
      return new Biblioteca(fs, semilla);
    case 'espacio':
      return new Espacio(fs, semilla);
    case 'flujo':
      return new Flujo(fs, semilla);
    case 'marron':
      return new RuidoMarron(fs, semilla);
    case 'rosa':
      return new RuidoRosa(fs, semilla);
    case 'blanco':
      return new RuidoBlanco(fs, semilla);
  }
}

/**
 * Ganancia de calibración por ambiente. Se ajusta con las mediciones de
 * `pruebas/audio/ambientes.test.ts` para que el nivel medio (RMS) de todos quede en la
 * misma zona; los ruidos agudos van algo más bajos porque el oído los percibe más fuertes.
 */
export const NIVEL_AMBIENTE: Record<IdAmbiente, number> = {
  lluvia: 1.4,
  tormenta: 1.05,
  bosque: 1,
  rio: 0.85,
  olas: 0.5,
  viento: 1.6,
  chimenea: 0.55,
  cafeteria: 0.85,
  biblioteca: 1.3,
  espacio: 1.1,
  flujo: 1.05,
  marron: 0.7,
  rosa: 0.55,
  blanco: 0.5,
};
