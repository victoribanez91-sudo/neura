/**
 * Guardar y abrir archivos del usuario (copias .neura, el informe en PNG o PDF), en cada
 * plataforma:
 *  - .exe de Windows: diálogo nativo «Guardar como».
 *  - iPhone y otros móviles: hoja de compartir del sistema (Guardar en Archivos, AirDrop,
 *    correo…), que es la forma natural de sacar un archivo de una app instalada.
 *  - Navegador de escritorio: descarga normal.
 */
import { aBase64 } from '../datos/compresion';
import { esIOS, esTactil, esTauri } from './entorno';

export type ResultadoGuardar = 'guardado' | 'compartido' | 'descargado' | 'cancelado';

export interface FiltroArchivo {
  /** Nombre del tipo, para el diálogo («Copia de Neura»). */
  nombre: string;
  /** Extensiones sin punto. */
  extensiones: string[];
}

function descargar(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.rel = 'noopener';
  enlace.style.display = 'none';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  // El navegador necesita un momento para empezar la descarga antes de soltar la dirección.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Guarda un archivo donde el usuario elija. Lanza si la plataforma falla al escribir. */
export async function guardarArchivo(nombre: string, datos: Uint8Array | Blob, tipo: string, filtro?: FiltroArchivo): Promise<ResultadoGuardar> {
  const blob = datos instanceof Blob ? datos : new Blob([datos as BlobPart], { type: tipo });

  if (esTauri()) {
    const [{ save }, { invoke }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/api/core')]);
    const ruta = await save({ defaultPath: nombre, filters: filtro ? [{ name: filtro.nombre, extensions: filtro.extensiones }] : [] });
    if (!ruta) return 'cancelado';
    const bytes = datos instanceof Blob ? new Uint8Array(await datos.arrayBuffer()) : datos;
    await invoke('guardar_archivo', { ruta, base64: aBase64(bytes) });
    return 'guardado';
  }

  // En móviles, compartir; si el sistema no admite ese tipo de archivo, se descarga.
  if (esIOS() || esTactil()) {
    try {
      const archivo = new File([blob], nombre, { type: tipo });
      if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [archivo] })) {
        await navigator.share({ files: [archivo], title: nombre });
        return 'compartido';
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelado';
      // Cualquier otro fallo de compartir: se intenta la descarga.
    }
  }
  descargar(blob, nombre);
  return 'descargado';
}

/**
 * Pide al usuario que elija un archivo y devuelve su contenido (null si cancela).
 * `extensiones` (sin punto) limita lo que se puede elegir donde el sistema lo permite.
 */
export function elegirArchivo(extensiones: string[] = []): Promise<{ nombre: string; bytes: Uint8Array } | null> {
  return new Promise((resolver) => {
    const entrada = document.createElement('input');
    entrada.type = 'file';
    // El selector de iPhone no conoce la extensión .neura y deshabilitaría todos los archivos.
    if (extensiones.length > 0 && !esIOS()) entrada.accept = extensiones.map((e) => '.' + e).join(',');
    entrada.style.display = 'none';
    let resuelto = false;
    const terminar = (valor: { nombre: string; bytes: Uint8Array } | null): void => {
      if (resuelto) return;
      resuelto = true;
      entrada.remove();
      resolver(valor);
    };
    entrada.addEventListener('change', () => {
      const archivo = entrada.files?.[0];
      if (!archivo) return terminar(null);
      archivo
        .arrayBuffer()
        .then((b) => terminar({ nombre: archivo.name, bytes: new Uint8Array(b) }))
        .catch(() => terminar(null));
    });
    entrada.addEventListener('cancel', () => terminar(null));
    document.body.appendChild(entrada);
    entrada.click();
  });
}

/** Texto para el aviso tras guardar, según lo que haya pasado. */
export function textoDeGuardado(resultado: ResultadoGuardar, que: string): string | null {
  switch (resultado) {
    case 'guardado':
      return `${que} guardado.`;
    case 'descargado':
      return `${que} descargado: búscalo en tu carpeta de descargas.`;
    case 'compartido':
      return `${que} compartido.`;
    default:
      return null;
  }
}
