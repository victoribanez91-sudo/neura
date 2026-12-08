/**
 * Navegación: una pila de pantallas. Las cinco pestañas son la base de la pila; todo lo
 * demás se apila encima y «volver» lo desapila.
 *
 * Integración con el «atrás» del sistema (botón del navegador, gesto en el móvil, botón
 * lateral del ratón): mientras haya algo a lo que volver se mantiene UNA entrada en el
 * historial del navegador; al pulsar «atrás» se desapila una pantalla en vez de salir de la
 * app. Una partida en curso puede poner una guardia para pausar en lugar de salir.
 */
import { useSyncExternalStore } from 'react';
import type { OpcionesPartida } from '../motor/tipos';

export type Pestana = 'inicio' | 'juegos' | 'estadisticas' | 'enfoque' | 'mas';

export type Ruta =
  | { p: Pestana }
  /** Ficha de un juego. */
  | { p: 'juego'; id: string }
  /** Partida suelta (partida → resultado → otra vez). */
  | { p: 'jugar'; id: string; opciones: OpcionesPartida }
  /** Sesión guiada: entrenamiento diario, evaluación o reto. */
  | { p: 'sesion'; tipo: 'diaria' | 'evaluacion' | 'reto'; reto?: string }
  | { p: 'respiracion' }
  | { p: 'sonido' }
  | { p: 'ajustes' }
  | { p: 'copias' }
  | { p: 'logros' }
  | { p: 'informe'; mes?: string }
  | { p: 'acerca' }
  /** Evaluación neuropsicológica (solo en el ejecutable de PC). */
  | { p: 'neuro' }
  | { p: 'neuroProtocolo' }
  | { p: 'neuroInforme'; id?: string };

export const PESTANAS: readonly Pestana[] = ['inicio', 'juegos', 'estadisticas', 'enfoque', 'mas'];

function esPestana(p: string): p is Pestana {
  return (PESTANAS as readonly string[]).includes(p);
}

class Navegacion {
  private pila: Ruta[] = [{ p: 'inicio' }];
  private oyentes = new Set<() => void>();
  private centinela = false;
  private ignorarPop = 0;
  private escuchando = false;

  /**
   * Si está puesta y devuelve true, el «atrás» del sistema no desapila (la partida lo usa
   * para pausar en lugar de salir).
   */
  guardia: (() => boolean) | null = null;

  suscribir = (oyente: () => void): (() => void) => {
    this.escuchar();
    this.oyentes.add(oyente);
    return () => {
      this.oyentes.delete(oyente);
    };
  };

  leer = (): Ruta => this.pila[this.pila.length - 1]!;

  /** Pestaña a la que pertenece la pantalla actual (la base de la pila). */
  pestana(): Pestana {
    const base = this.pila[0]!;
    return esPestana(base.p) ? base.p : 'inicio';
  }

  profundidad(): number {
    return this.pila.length;
  }

  private notificar(): void {
    for (const o of this.oyentes) o();
  }

  private escuchar(): void {
    if (this.escuchando || typeof window === 'undefined') return;
    this.escuchando = true;
    window.addEventListener('popstate', this.alRetroceder);
  }

  /** Mantiene (o quita) la entrada del historial que permite interceptar el «atrás». */
  private sincronizar(): void {
    if (typeof window === 'undefined') return;
    const hacefalta = this.pila.length > 1;
    if (hacefalta && !this.centinela) {
      this.centinela = true;
      window.history.pushState({ neura: true }, '');
    } else if (!hacefalta && this.centinela) {
      this.centinela = false;
      this.ignorarPop++;
      window.history.back();
    }
  }

  private alRetroceder = (): void => {
    if (this.ignorarPop > 0) {
      this.ignorarPop--;
      return;
    }
    // El navegador ya ha consumido la entrada centinela.
    this.centinela = false;
    if (this.guardia && this.guardia()) {
      this.sincronizar();
      return;
    }
    if (this.pila.length > 1) this.pila = this.pila.slice(0, -1);
    this.sincronizar();
    this.notificar();
  };

  /** Apila una pantalla. */
  ir(ruta: Ruta): void {
    this.escuchar();
    this.pila = [...this.pila, ruta];
    this.sincronizar();
    this.notificar();
  }

  /** Sustituye la pantalla actual por otra (sin crecer la pila). */
  reemplazar(ruta: Ruta): void {
    this.pila = [...this.pila.slice(0, -1), ruta];
    this.sincronizar();
    this.notificar();
  }

  /** Vuelve a la pantalla anterior. */
  volver(): void {
    if (this.pila.length <= 1) return;
    this.pila = this.pila.slice(0, -1);
    this.sincronizar();
    this.notificar();
  }

  /** Cambia de pestaña (vacía la pila). */
  irAPestana(p: Pestana): void {
    this.pila = [{ p }];
    this.sincronizar();
    this.notificar();
  }

  /** Vuelve a la base de la pestaña actual. */
  alInicio(): void {
    this.pila = [this.pila[0]!];
    this.sincronizar();
    this.notificar();
  }
}

export const nav = new Navegacion();

/** Pantalla actual; el componente se repinta al navegar. */
export function usarRuta(): Ruta {
  return useSyncExternalStore(nav.suscribir, nav.leer);
}
