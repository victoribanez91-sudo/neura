/**
 * Formato de copia / exportación: archivo `.neura`.
 *
 * Es un sobre JSON (con suma de comprobación) que contiene la instantánea completa
 * —estado + todas las partidas—, comprimido con gzip. Las copias automáticas, las manuales
 * y los archivos exportados usan exactamente el mismo formato, así que cualquier copia de
 * `NeuraData/copias/` se puede importar tal cual en otro dispositivo.
 */
import { comprimir, descomprimir } from './compresion';
import type { InfoDispositivo, Instantanea } from './esquema';
import { abrirSobre, envolver } from './integridad';
import type { InstantaneaCruda } from './migraciones';

interface ContenidoPaquete {
  estado: unknown;
  partidas: unknown;
  dispositivo?: InfoDispositivo;
}

export async function empaquetar(
  inst: Instantanea,
  dispositivo: InfoDispositivo,
  version: number,
  ahora: number,
): Promise<Uint8Array> {
  const contenido: ContenidoPaquete = { estado: inst.estado, partidas: inst.partidas, dispositivo };
  const texto = await envolver('copia', version, contenido, ahora);
  return comprimir(texto);
}

export type ResultadoPaquete =
  | {
      ok: true;
      /** Versión del esquema con la que se guardó. */
      version: number;
      guardado: number;
      datos: InstantaneaCruda;
      dispositivo?: InfoDispositivo;
    }
  | { ok: false; motivo: 'ilegible' | 'formato' | 'suma' };

/** Abre y verifica un archivo .neura. Nunca lanza. */
export async function desempaquetar(bytes: Uint8Array): Promise<ResultadoPaquete> {
  let texto: string;
  try {
    texto = await descomprimir(bytes);
  } catch {
    return { ok: false, motivo: 'ilegible' };
  }
  const r = await abrirSobre<ContenidoPaquete>(texto, 'copia');
  if (!r.ok) {
    return { ok: false, motivo: r.motivo === 'suma' ? 'suma' : r.motivo === 'formato' ? 'formato' : 'ilegible' };
  }
  const d = r.sobre.datos;
  if (typeof d !== 'object' || d === null || typeof d.estado !== 'object' || d.estado === null || !Array.isArray(d.partidas)) {
    return { ok: false, motivo: 'formato' };
  }
  return {
    ok: true,
    version: r.sobre.version,
    guardado: r.sobre.guardado,
    datos: {
      estado: d.estado as Record<string, unknown>,
      partidas: d.partidas as Record<string, unknown>[],
    },
    dispositivo: d.dispositivo,
  };
}

/** Nombre de archivo para una exportación: neura-AAAA-MM-DD.neura */
export function nombreExportacion(dia: string): string {
  return `neura-${dia}.neura`;
}
