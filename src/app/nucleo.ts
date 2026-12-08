/**
 * Núcleo de la app: arranca el almacén de datos y lo conecta con el sonido y con el tema.
 * Es el único sitio donde se crean estos servicios; el resto de la app los pide aquí.
 */
import { useSyncExternalStore } from 'react';
import { audio } from '../audio/motor';
import { tonicaDelDia } from '../audio/tonalidad';
import { Almacen } from '../datos/almacen';
import type { Ajustes, EstadoApp, Instantanea } from '../datos/esquema';
import { ErrorMigracion } from '../datos/migraciones';
import { hashTexto } from '../nucleo/azar';
import { claveDia } from '../nucleo/fechas';
import { esTactil, prepararEntorno, type Entorno } from '../plataforma/entorno';

declare const __NEURA_VERSION__: string;

/** Versión de la app (la inyecta Vite desde package.json). */
export const VERSION_APP: string = typeof __NEURA_VERSION__ === 'string' ? __NEURA_VERSION__ : 'desarrollo';

export interface Nucleo {
  almacen: Almacen;
  entorno: Entorno;
  /** Si los datos no se han podido cargar, por qué (la app no debe escribir encima). */
  errorCarga: string | null;
}

let nucleo: Nucleo | null = null;
let arrancando: Promise<Nucleo> | null = null;

/** Arranca los servicios (una sola vez). */
export function arrancar(): Promise<Nucleo> {
  if (!arrancando) arrancando = crear();
  return arrancando;
}

async function crear(): Promise<Nucleo> {
  // Solo en desarrollo: con `?demo` en la dirección se abre un perfil de demostración en
  // memoria (no toca los datos reales), y con `?demo=vacio`, un perfil recién estrenado.
  // En la versión publicada este bloque desaparece.
  let entorno: Entorno | null = null;
  let demo: Instantanea | null = null;
  const parametros = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  if (parametros?.has('demo')) {
    const modulo = await import('../dev/demo');
    entorno = modulo.entornoDemo();
    if (parametros.get('demo') !== 'vacio') demo = modulo.crearDemo();
  }
  if (!entorno) entorno = await prepararEntorno();

  const almacen = new Almacen(entorno.backend, entorno.dispositivo);
  let errorCarga: string | null = null;
  try {
    await almacen.abrir();
    if (demo) await almacen.importar(demo, { ajustes: 'conservar' });
  } catch (e) {
    console.error('No se han podido cargar los datos', e);
    errorCarga =
      e instanceof ErrorMigracion
        ? 'No se han podido actualizar tus datos a esta versión. No se ha modificado nada: están intactos.'
        : 'No se han podido leer tus datos. No se ha modificado nada.';
  }
  nucleo = { almacen, entorno, errorCarga };

  // El sonido y el aspecto siguen a los ajustes guardados.
  audio.ponerTonica(tonicaDelDia(hashTexto(claveDia())));
  const sincronizar = (): void => {
    audio.configurar(almacen.estado.ajustes.sonido);
    aplicarAspecto(almacen.estado.ajustes);
  };
  sincronizar();
  almacen.suscribir(sincronizar);

  // Pide al navegador que no borre los datos por falta de espacio (importante en iPhone).
  try {
    if (!entorno.sinGuardado && navigator.storage?.persist) void navigator.storage.persist();
  } catch {
    // Sin API de almacenamiento persistente.
  }
  return nucleo;
}

/** Servicios ya arrancados (solo se puede llamar después de `arrancar()`). */
export function neura(): Nucleo {
  if (!nucleo) throw new Error('La app aún no ha arrancado.');
  return nucleo;
}

/** Refleja tema, movimiento y modo daltónico en el documento (los estilos dependen de ello). */
export function aplicarAspecto(ajustes: Ajustes): void {
  const raiz = document.documentElement;
  if (raiz.dataset.tema !== ajustes.tema) {
    raiz.dataset.tema = ajustes.tema;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', ajustes.tema === 'claro' ? '#f4f5fa' : '#06070c');
  }
  if (raiz.dataset.movimiento !== ajustes.movimiento) raiz.dataset.movimiento = ajustes.movimiento;
  const daltonico = ajustes.daltonico ? 'si' : 'no';
  if (raiz.dataset.daltonico !== daltonico) raiz.dataset.daltonico = daltonico;
}

/** ¿Hay que reducir el movimiento? (ajuste de la app o, si está en «sistema», el del sistema). */
export function movimientoReducido(ajustes: Ajustes): boolean {
  if (ajustes.movimiento === 'reducido') return true;
  if (ajustes.movimiento === 'completo') return false;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export { esTactil };

// ───────────────────────────── Ganchos de React ─────────────────────────────

/** El almacén; el componente se vuelve a pintar con cada cambio guardado. */
export function usarAlmacen(): Almacen {
  const { almacen } = neura();
  useSyncExternalStore(almacen.suscribir, almacen.leerRevision);
  return almacen;
}

export function usarEstado(): EstadoApp {
  return usarAlmacen().estado;
}

export function usarAjustes(): Ajustes {
  return usarAlmacen().estado.ajustes;
}
