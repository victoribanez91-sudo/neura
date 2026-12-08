/**
 * Migraciones del esquema de datos.
 *
 * Regla de oro: ninguna actualización puede borrar ni corromper el progreso. Por eso:
 *  1. Antes de migrar se guarda una copia de seguridad con los datos tal cual estaban.
 *  2. Las migraciones se aplican en cadena (v1→v2→v3…) sobre una copia en memoria.
 *  3. Si una migración lanza un error, no se escribe nada: los datos antiguos siguen intactos.
 *  4. Si los datos son de una versión MÁS NUEVA que la app, no se tocan (solo lectura).
 *
 * Para añadir una migración: sube VERSION_ESQUEMA en `esquema.ts` y añade aquí la función
 * que convierte de la versión anterior a la nueva, con su prueba en `pruebas/migraciones.test.ts`.
 */
import { VERSION_ESQUEMA } from './esquema';

/** Instantánea sin tipar: lo que había en disco, en la versión que fuera. */
export interface InstantaneaCruda {
  estado: Record<string, unknown>;
  partidas: Record<string, unknown>[];
}

/** Convierte de la versión N (la clave) a la N+1. Debe devolver datos nuevos o los mismos modificados. */
export type Migracion = (datos: InstantaneaCruda) => InstantaneaCruda;

/**
 * Tabla de migraciones reales. Clave = versión de origen.
 * (La versión 1 es la primera publicada, así que todavía no hay ninguna.)
 */
export const MIGRACIONES: Record<number, Migracion> = {};

export interface ResultadoMigracion {
  datos: InstantaneaCruda;
  desde: number;
  hasta: number;
  /** Verdadero si se ha aplicado al menos una migración. */
  migrado: boolean;
}

export class ErrorVersionFutura extends Error {
  constructor(readonly version: number) {
    super(`Los datos son de una versión más nueva (${version}) que esta app.`);
    this.name = 'ErrorVersionFutura';
  }
}

export class ErrorMigracion extends Error {
  constructor(
    readonly version: number,
    readonly causa: unknown,
  ) {
    super(`No se ha podido actualizar el formato de los datos desde la versión ${version}.`);
    this.name = 'ErrorMigracion';
  }
}

/**
 * Lleva los datos desde `desde` hasta `hasta`. No modifica el original: trabaja sobre una
 * copia profunda, de modo que un fallo a medias no deja nada a medio migrar.
 */
export function migrar(
  datos: InstantaneaCruda,
  desde: number,
  hasta: number = VERSION_ESQUEMA,
  tabla: Record<number, Migracion> = MIGRACIONES,
): ResultadoMigracion {
  if (desde > hasta) throw new ErrorVersionFutura(desde);
  if (desde === hasta) return { datos, desde, hasta, migrado: false };

  let actual = JSON.parse(JSON.stringify(datos)) as InstantaneaCruda;
  for (let v = desde; v < hasta; v++) {
    const paso = tabla[v];
    if (!paso) throw new ErrorMigracion(v, new Error(`Falta la migración de la versión ${v} a la ${v + 1}.`));
    try {
      actual = paso(actual);
    } catch (e) {
      throw new ErrorMigracion(v, e);
    }
    if (!actual || typeof actual.estado !== 'object' || !Array.isArray(actual.partidas)) {
      throw new ErrorMigracion(v, new Error('La migración ha devuelto datos con forma incorrecta.'));
    }
    actual.estado.version = v + 1;
  }
  return { datos: actual, desde, hasta, migrado: true };
}
