/**
 * Captura de la entrada del jugador con el máximo rigor temporal:
 *  - Se escucha `pointerdown` y `keydown` (nunca `click`, que llega tarde y sin precisión).
 *  - La marca de tiempo es la del propio evento del sistema (`event.timeStamp`, mismo reloj
 *    que `performance.now()`), no el momento en que el código llega a procesarlo.
 *  - Los eventos se encolan y el motor los procesa al principio del siguiente fotograma, en
 *    orden: así toda la lógica del juego corre dentro del bucle y es reproducible.
 *
 * Los objetos de evento se reutilizan (no se reserva memoria por cada toque).
 */
import type { TipoEntrada } from '../nucleo/tipos';
import type { Entrada, TipoEvento } from './tipos';

export type Conversor = (clienteX: number, clienteY: number, salida: { x: number; y: number }) => void;

const CAPACIDAD = 48;

/** Teclas cuyo comportamiento por defecto molesta durante una partida (desplazar, volver atrás…). */
const TECLAS_RESERVADAS = new Set([
  'Space',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Backspace',
  'Enter',
  'NumpadEnter',
  'Tab',
]);

function vacia(): Entrada {
  return {
    tipo: 'abajo',
    t: 0,
    x: 0,
    y: 0,
    puntero: 0,
    entrada: 'raton',
    codigo: '',
    caracter: '',
    zona: null,
    repetida: false,
  };
}

/** Marca de tiempo fiable de un evento (algunos navegadores antiguos usan otro reloj). */
function sello(e: Event): number {
  const ahora = performance.now();
  const t = e.timeStamp;
  return t > 0 && Math.abs(ahora - t) < 5000 ? Math.min(t, ahora) : ahora;
}

export class CapturaEntrada {
  /** Posición del puntero (unidades del tablero), para resaltar lo que hay debajo. */
  punteroX = -1e6;
  punteroY = -1e6;
  /** Verdadero mientras la captura acepta eventos de teclado. */
  teclado = true;

  alPerderFoco: (() => void) | null = null;

  private cola: Entrada[] = [];
  private n = 0;
  private pulsados = new Set<number>();
  private punto = { x: 0, y: 0 };
  private conectada = false;

  constructor(
    private readonly lienzo: HTMLElement,
    private readonly convertir: Conversor,
  ) {
    for (let i = 0; i < CAPACIDAD; i++) this.cola.push(vacia());
  }

  conectar(): void {
    if (this.conectada) return;
    this.conectada = true;
    const l = this.lienzo;
    l.addEventListener('pointerdown', this.alBajar);
    l.addEventListener('pointermove', this.alMover);
    l.addEventListener('pointerup', this.alSubir);
    l.addEventListener('pointercancel', this.alSubir);
    l.addEventListener('pointerleave', this.alSalir);
    l.addEventListener('contextmenu', this.anular);
    l.addEventListener('touchstart', this.anular, { passive: false });
    l.addEventListener('dragstart', this.anular);
    window.addEventListener('keydown', this.alTeclear);
    window.addEventListener('keyup', this.alSoltar);
    window.addEventListener('blur', this.alDesenfocar);
  }

  desconectar(): void {
    if (!this.conectada) return;
    this.conectada = false;
    const l = this.lienzo;
    l.removeEventListener('pointerdown', this.alBajar);
    l.removeEventListener('pointermove', this.alMover);
    l.removeEventListener('pointerup', this.alSubir);
    l.removeEventListener('pointercancel', this.alSubir);
    l.removeEventListener('pointerleave', this.alSalir);
    l.removeEventListener('contextmenu', this.anular);
    l.removeEventListener('touchstart', this.anular);
    l.removeEventListener('dragstart', this.anular);
    window.removeEventListener('keydown', this.alTeclear);
    window.removeEventListener('keyup', this.alSoltar);
    window.removeEventListener('blur', this.alDesenfocar);
    this.n = 0;
    this.pulsados.clear();
  }

  /** Entrega los eventos pendientes, en orden, y vacía la cola. */
  vaciar(fn: (e: Entrada) => void): void {
    // Los eventos que lleguen mientras se procesan estos esperan al siguiente fotograma.
    const n = this.n;
    for (let i = 0; i < n; i++) fn(this.cola[i]!);
    if (this.n > n) {
      for (let i = n; i < this.n; i++) {
        const tmp = this.cola[i - n]!;
        this.cola[i - n] = this.cola[i]!;
        this.cola[i] = tmp;
      }
    }
    this.n -= n;
  }

  /** Descarta lo pendiente (al pausar o cambiar de fase). */
  descartar(): void {
    this.n = 0;
  }

  private hueco(tipo: TipoEvento, puntero: number): Entrada | null {
    // Los movimientos seguidos del mismo puntero se funden en uno (solo importa el último).
    if (tipo === 'mueve' && this.n > 0) {
      const ultimo = this.cola[this.n - 1]!;
      if (ultimo.tipo === 'mueve' && ultimo.puntero === puntero) return ultimo;
    }
    if (this.n >= CAPACIDAD) return tipo === 'mueve' ? null : this.cola[CAPACIDAD - 1]!;
    return this.cola[this.n++]!;
  }

  private encolarPuntero(tipo: TipoEvento, e: PointerEvent): void {
    const h = this.hueco(tipo, e.pointerId);
    if (!h) return;
    this.convertir(e.clientX, e.clientY, this.punto);
    h.tipo = tipo;
    h.t = sello(e);
    h.x = this.punto.x;
    h.y = this.punto.y;
    h.puntero = e.pointerId;
    h.entrada = e.pointerType === 'mouse' ? 'raton' : 'tactil';
    h.codigo = '';
    h.caracter = '';
    h.zona = null;
    h.repetida = false;
  }

  private encolarTecla(tipo: TipoEvento, e: KeyboardEvent): void {
    const h = this.hueco(tipo, -1);
    if (!h) return;
    h.tipo = tipo;
    h.t = sello(e);
    h.x = 0;
    h.y = 0;
    h.puntero = -1;
    h.entrada = 'teclado' satisfies TipoEntrada;
    h.codigo = e.code;
    h.caracter = e.key.length === 1 ? e.key.toLocaleUpperCase('es') : '';
    h.zona = null;
    h.repetida = e.repeat;
  }

  private alBajar = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try {
      this.lienzo.setPointerCapture(e.pointerId);
    } catch {
      // Puntero ya liberado: no pasa nada.
    }
    this.pulsados.add(e.pointerId);
    this.encolarPuntero('abajo', e);
    this.punteroX = this.punto.x;
    this.punteroY = this.punto.y;
  };

  private alMover = (e: PointerEvent): void => {
    if (this.pulsados.has(e.pointerId)) {
      this.encolarPuntero('mueve', e);
    } else {
      this.convertir(e.clientX, e.clientY, this.punto);
    }
    if (e.pointerType === 'mouse' || this.pulsados.has(e.pointerId)) {
      this.punteroX = this.punto.x;
      this.punteroY = this.punto.y;
    }
  };

  private alSubir = (e: PointerEvent): void => {
    if (!this.pulsados.delete(e.pointerId)) return;
    this.encolarPuntero('arriba', e);
    if (e.pointerType !== 'mouse') {
      this.punteroX = -1e6;
      this.punteroY = -1e6;
    }
  };

  private alSalir = (e: PointerEvent): void => {
    if (this.pulsados.has(e.pointerId)) return;
    this.punteroX = -1e6;
    this.punteroY = -1e6;
  };

  private anular = (e: Event): void => {
    e.preventDefault();
  };

  private alTeclear = (e: KeyboardEvent): void => {
    if (!this.teclado || e.ctrlKey || e.metaKey || e.altKey) return;
    // Si el foco está en un control de la interfaz (menú de pausa…), la tecla es suya; Escape
    // (pausar y reanudar) vale siempre.
    const destino = e.target as HTMLElement | null;
    if (e.code !== 'Escape' && destino && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(destino.tagName)) return;
    if (TECLAS_RESERVADAS.has(e.code)) e.preventDefault();
    // La repetición automática solo tiene sentido para borrar.
    if (e.repeat && e.code !== 'Backspace') return;
    this.encolarTecla('tecla', e);
  };

  private alSoltar = (e: KeyboardEvent): void => {
    if (!this.teclado) return;
    this.encolarTecla('suelta', e);
  };

  private alDesenfocar = (): void => {
    this.pulsados.clear();
    this.alPerderFoco?.();
  };
}
