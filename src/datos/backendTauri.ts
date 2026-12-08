/**
 * Backend del .exe (Tauri): archivos JSON legibles en la carpeta `NeuraData/`.
 *
 * En modo portable la carpeta está junto al ejecutable (USB, OneDrive, Google Drive…);
 * en la versión instalada, en la carpeta de datos del usuario. La decisión y todas las
 * operaciones de disco las hace el lado nativo (src-tauri/src/datos.rs):
 *
 *   NeuraData/
 *     estado.json            ← ajustes, progreso, plan, logros…
 *     estado.json.bak        ← versión anterior (respaldo)
 *     partidas/2026-12.json  ← diario de partidas de cada mes
 *     copias/diaria-2026-12-08.neura, mensual-2026-12.neura, …
 *
 * La escritura es atómica: se escribe en un archivo temporal, se vuelca a disco (fsync) y
 * se renombra encima del definitivo.
 */
import { invoke } from '@tauri-apps/api/core';
import type { Backend, EntradaCopia } from './backend';
import { aBase64, deBase64 } from './compresion';

interface InfoDatos {
  carpeta: string;
  portable: boolean;
  equipo: string;
}

interface InfoArchivo {
  nombre: string;
  bytes: number;
  modificado: number;
}

const PREFIJO_PARTIDAS = 'partidas-';

function rutaDocumento(nombre: string): string {
  if (nombre.startsWith(PREFIJO_PARTIDAS)) return `partidas/${nombre.slice(PREFIJO_PARTIDAS.length)}.json`;
  return `${nombre}.json`;
}

function rutaCopia(id: string): string {
  return `copias/${id}.neura`;
}

export class BackendTauri implements Backend {
  readonly tipo = 'tauri' as const;
  info: InfoDatos = { carpeta: 'NeuraData', portable: true, equipo: 'PC' };

  /** Pregunta al lado nativo dónde está la carpeta de datos (y la crea si no existe). */
  async iniciar(): Promise<void> {
    this.info = await invoke<InfoDatos>('datos_info');
  }

  async ubicacion(): Promise<string> {
    return this.info.carpeta;
  }

  leer(nombre: string): Promise<string | null> {
    return invoke<string | null>('datos_leer', { ruta: rutaDocumento(nombre) });
  }

  escribir(nombre: string, contenido: string): Promise<void> {
    return invoke<void>('datos_escribir', { ruta: rutaDocumento(nombre), contenido });
  }

  leerRespaldo(nombre: string): Promise<string | null> {
    return invoke<string | null>('datos_leer', { ruta: rutaDocumento(nombre) + '.bak' });
  }

  async listar(prefijo: string): Promise<string[]> {
    if (prefijo !== PREFIJO_PARTIDAS) return [];
    const archivos = await invoke<InfoArchivo[]>('datos_listar', { carpeta: 'partidas' });
    return archivos
      .filter((a) => a.nombre.endsWith('.json'))
      .map((a) => PREFIJO_PARTIDAS + a.nombre.slice(0, -'.json'.length))
      .sort();
  }

  async borrar(nombre: string): Promise<void> {
    const ruta = rutaDocumento(nombre);
    await invoke<void>('datos_borrar', { ruta });
    await invoke<void>('datos_borrar', { ruta: ruta + '.bak' });
  }

  async listarCopias(): Promise<EntradaCopia[]> {
    const archivos = await invoke<InfoArchivo[]>('datos_listar', { carpeta: 'copias' });
    return archivos
      .filter((a) => a.nombre.endsWith('.neura'))
      .map((a) => ({
        id: a.nombre.slice(0, -'.neura'.length),
        creada: a.modificado,
        bytes: a.bytes,
      }));
  }

  async leerCopia(id: string): Promise<Uint8Array | null> {
    const b64 = await invoke<string | null>('datos_leer_binario', { ruta: rutaCopia(id) });
    return b64 === null ? null : deBase64(b64);
  }

  escribirCopia(id: string, datos: Uint8Array): Promise<void> {
    return invoke<void>('datos_escribir_binario', { ruta: rutaCopia(id), base64: aBase64(datos) });
  }

  borrarCopia(id: string): Promise<void> {
    return invoke<void>('datos_borrar', { ruta: rutaCopia(id) });
  }

  /** Abre la carpeta de datos en el Explorador de Windows. */
  abrirCarpeta(): Promise<void> {
    return invoke<void>('datos_abrir_carpeta');
  }
}
