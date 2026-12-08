/**
 * Pantalla completa (F11): en el .exe la gestiona la ventana nativa de Tauri (y se recuerda
 * entre sesiones); en el navegador, la API de pantalla completa del documento.
 */
import { esTauri } from './entorno';

export async function alternarPantallaCompleta(): Promise<void> {
  try {
    if (esTauri()) {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const ventana = getCurrentWindow();
      await ventana.setFullscreen(!(await ventana.isFullscreen()));
      return;
    }
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (e) {
    console.warn('No se ha podido cambiar la pantalla completa', e);
  }
}

/** ¿Se puede poner en pantalla completa aquí? (en el iPhone, no: ya lo está al instalarla). */
export function hayPantallaCompleta(): boolean {
  return esTauri() || (typeof document !== 'undefined' && document.fullscreenEnabled === true);
}
