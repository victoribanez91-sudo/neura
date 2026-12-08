/**
 * Clase base de los juegos: guarda el contexto y da atajos para lo más habitual, de modo
 * que cada juego contenga solo su propia lógica.
 */
import { Container, Graphics, type Text } from 'pixi.js';
import type { Azar } from '../nucleo/azar';
import type { OpcionesAnimacion, Destino, Animable } from './animacion';
import type { Boton, OpcionesBoton, OpcionesTexto } from './kit';
import type { Marcador } from './marcador';
import { TR_MINIMO } from './marcador';
import type { Contexto, Entrada, Juego, ResultadoJuego } from './tipos';

export abstract class JuegoBase<P> implements Juego {
  protected readonly ctx: Contexto<P>;
  protected readonly raiz: Container;
  protected readonly azar: Azar;
  protected readonly marcador: Marcador;

  constructor(ctx: Contexto<P>) {
    this.ctx = ctx;
    this.raiz = ctx.raiz;
    this.azar = ctx.azar;
    this.marcador = ctx.marcador;
  }

  abstract init(): void;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  update(_dt: number): void {
    // Por defecto no hay lógica por fotograma (juegos dirigidos por temporizadores).
  }

  render(): void {
    // Por defecto la escena ya está al día (se cambia al ocurrir las cosas).
  }

  abstract onInput(e: Entrada): void;

  getResult(): ResultadoJuego {
    return {};
  }

  resize(): void {
    // Los juegos con maquetación propia la recalculan aquí.
  }

  destroy(): void {
    // Nada que liberar fuera de `ctx.raiz`.
  }

  // ───────────────────────────── Atajos ─────────────────────────────

  /** Parámetros del nivel en vigor. */
  protected get p(): P {
    return this.ctx.params;
  }

  protected despues(segundos: number, fn: () => void): number {
    return this.ctx.despues(segundos, fn);
  }

  protected animar(obj: Animable, destino: Destino, dur: number, opciones?: OpcionesAnimacion): void {
    this.ctx.anim.a(obj, destino, dur, opciones);
  }

  /** Crea un texto y lo añade al tablero (o a `padre`). */
  protected texto(cadena: string, o: OpcionesTexto, padre: Container = this.raiz): Text {
    const t = this.ctx.ui.texto(cadena, o);
    padre.addChild(t);
    return t;
  }

  protected boton(o: OpcionesBoton): Boton {
    return this.ctx.ui.boton(o);
  }

  /** Añade un `Graphics` nuevo al tablero (o a `padre`). */
  protected grafico(padre: Container = this.raiz): Graphics {
    const g = new Graphics();
    padre.addChild(g);
    return g;
  }

  /** Añade un contenedor nuevo al tablero (o a `padre`). */
  protected contenedor(padre: Container = this.raiz): Container {
    const c = new Container();
    padre.addChild(c);
    return c;
  }

  /**
   * Tiempo de reacción de una respuesta, o null si fue anticipada (antes del estímulo o por
   * debajo de 150 ms): en ese caso ya queda anotada como anticipada.
   */
  protected trValido(e: Entrada): number | null {
    const tr = this.ctx.tr(e);
    if (tr < TR_MINIMO) {
      this.marcador.anticipada();
      return null;
    }
    return tr;
  }
}
