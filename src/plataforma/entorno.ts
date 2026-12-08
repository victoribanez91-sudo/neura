/**
 * Detección del entorno (exe de Windows, PWA en iPhone, navegador) y creación del backend
 * de datos que corresponde a cada uno.
 */
import { hashTexto } from '../nucleo/azar';
import { nuevoId } from '../nucleo/ids';
import type { TipoEntrada } from '../nucleo/tipos';
import { BackendMemoria, type Backend } from '../datos/backend';
import { BackendIndexedDB } from '../datos/backendIndexedDB';
import { BackendTauri } from '../datos/backendTauri';
import type { InfoDispositivo } from '../datos/esquema';

/** ¿Estamos dentro del ejecutable de Tauri? */
export function esTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/** ¿iPhone / iPad? (el iPad moderno se presenta como Mac con pantalla táctil). */
export function esIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** ¿Instalada en la pantalla de inicio (modo standalone)? */
export function esInstalada(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

/** ¿El dispositivo principal de entrada es táctil? */
export function esTactil(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

/** Entrada por defecto si aún no se ha visto ninguna interacción. */
export function entradaPorDefecto(): TipoEntrada {
  return esTactil() ? 'tactil' : 'raton';
}

export interface Entorno {
  backend: Backend;
  dispositivo: InfoDispositivo;
  /** Verdadero si no se ha podido usar almacenamiento persistente (los datos no se guardan). */
  sinGuardado: boolean;
  /** Algo anómalo sobre dónde se guardan los datos que el usuario debe saber. */
  aviso?: string;
}

function idNavegador(): string {
  const CLAVE = 'neura.dispositivo';
  try {
    let id = localStorage.getItem(CLAVE);
    if (!id) {
      id = nuevoId();
      localStorage.setItem(CLAVE, id);
    }
    return id;
  } catch {
    return nuevoId();
  }
}

/** Crea el backend adecuado y describe el dispositivo. Nunca lanza. */
export async function prepararEntorno(): Promise<Entorno> {
  // En el .exe, si la carpeta NeuraData no se puede usar, no se calla: los datos irán al
  // almacenamiento interno de la aplicación y se le dice al usuario.
  let aviso: string | undefined;
  if (esTauri()) {
    const backend = new BackendTauri();
    try {
      await backend.iniciar();
      const equipo = backend.info.equipo || 'PC';
      return {
        backend,
        dispositivo: { id: 'pc-' + hashTexto(equipo).toString(16), tipo: 'pc', nombre: equipo },
        sinGuardado: false,
      };
    } catch (e) {
      console.error('No se ha podido abrir la carpeta de datos', e);
      aviso =
        'No se ha podido abrir la carpeta NeuraData. Mientras tanto, el progreso se guarda dentro de la propia aplicación en este equipo y no viaja con el ejecutable. Comprueba que la carpeta de Neura permite escribir y vuelve a abrir el programa.';
    }
  }

  const dispositivo: InfoDispositivo = {
    id: idNavegador(),
    tipo: esTauri() ? 'pc' : esIOS() ? 'iphone' : 'web',
    nombre: esTauri() ? 'PC' : esIOS() ? 'iPhone' : 'Navegador',
  };
  const entorno = (backend: Backend, sinGuardado: boolean): Entorno => {
    const e: Entorno = { backend, dispositivo, sinGuardado };
    if (aviso) e.aviso = aviso;
    return e;
  };
  try {
    const backend = new BackendIndexedDB();
    await backend.iniciar();
    return entorno(backend, false);
  } catch (e) {
    console.error('IndexedDB no está disponible; los datos no se guardarán', e);
    return entorno(new BackendMemoria(), true);
  }
}
