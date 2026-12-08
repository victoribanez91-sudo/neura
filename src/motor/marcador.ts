/**
 * Marcador de una partida: cuenta ensayos, aciertos y tipos de error, lleva la racha y la
 * puntuación, guarda los tiempos de reacción separados por tipo de entrada y mueve la
 * escalera adaptativa. Es código puro (sin DOM ni PixiJS) para poder probarlo.
 *
 * Reglas de medición:
 *  - Un tiempo de reacción por debajo de 150 ms no es una respuesta al estímulo sino una
 *    anticipación: no se guarda (el juego debe llamar a `anticipada()`).
 *  - Si hubo una pausa durante el ensayo, su tiempo de reacción no se guarda.
 *  - Los tiempos de reacción son solo de respuestas correctas.
 */
import { Escalera } from '../nucleo/escalera';
import { limitar, resumirTR } from '../nucleo/estadistica';
import { multiplicadorRacha, puntosEnsayo } from '../nucleo/puntuacion';
import { NIVEL_MAX, NIVEL_MIN, type ResumenTR, type TipoEntrada } from '../nucleo/tipos';

/** Por debajo de esto (ms) una respuesta se considera anticipada. */
export const TR_MINIMO = 150;

export type TipoFallo = 'error' | 'omision' | 'comision';

export interface OpcionesAcierto {
  /** Tiempo de reacción en ms. */
  tr?: number;
  /** Tiempo límite del ensayo en ms (da la bonificación por velocidad). */
  limite?: number;
  /** Peso del ensayo (p. ej. la longitud de la secuencia recordada). */
  peso?: number;
  entrada?: TipoEntrada;
  /** Dónde ocurrió (unidades del tablero): sitúa las partículas y el sonido en el estéreo. */
  x?: number;
  y?: number;
  /** Sin sonido ni efectos del motor (el juego pone los suyos). */
  callado?: boolean;
  /** No mueve la escalera (acierto parcial dentro de un ensayo). */
  fijo?: boolean;
}

export interface OpcionesFallo {
  tipo?: TipoFallo;
  entrada?: TipoEntrada;
  x?: number;
  y?: number;
  callado?: boolean;
  fijo?: boolean;
}

/** A quién avisa el marcador (el motor pone sonido, efectos y actualiza el marcador en pantalla). */
export interface OyenteMarcador {
  acierto(puntos: number, o: OpcionesAcierto): void;
  fallo(tipo: TipoFallo, o: OpcionesFallo): void;
  anticipada(o: OpcionesFallo): void;
  nivel(nuevo: number, anterior: number): void;
}

export interface OpcionesMarcador {
  nivelInicial: number;
  /** Escalera por ensayo (modo adaptativo o evaluación en juegos con `adaptacion: 'ensayo'`). */
  escalera: boolean;
  /** Tope superior de la escalera. */
  techo?: number;
  /** Niveles que sube la escalera con cada acierto (por defecto 0,4). */
  paso?: number;
  /** Práctica: cuenta aciertos pero no puntúa. */
  practica?: boolean;
}

const ENTRADAS: readonly TipoEntrada[] = ['tactil', 'raton', 'teclado'];

export class Marcador {
  puntos = 0;
  racha = 0;
  rachaMax = 0;
  ensayos = 0;
  aciertos = 0;
  /** Total de errores (incluye omisiones y comisiones). */
  errores = 0;
  omisiones = 0;
  comisiones = 0;
  anticipadas = 0;

  /** Nivel con decimales (el de la escalera, o el fijo). */
  nivel: number;
  readonly nivelInicial: number;
  readonly escalera: Escalera | null;
  readonly practica: boolean;

  /** Tipo de entrada del último evento del jugador (lo actualiza el motor). */
  entradaActual: TipoEntrada = 'raton';
  /** Verdadero si hubo una pausa durante el ensayo en curso (su TR no vale). */
  trInvalido = false;

  oyente: OyenteMarcador | null = null;

  private trs: Record<TipoEntrada, number[]> = { tactil: [], raton: [], teclado: [] };
  private usos: Record<TipoEntrada, number> = { tactil: 0, raton: 0, teclado: 0 };
  private sumaVelocidad = 0;
  private cuentaVelocidad = 0;

  constructor(o: OpcionesMarcador) {
    this.nivelInicial = limitar(o.nivelInicial, NIVEL_MIN, NIVEL_MAX);
    this.nivel = this.nivelInicial;
    this.practica = o.practica ?? false;
    this.escalera = o.escalera
      ? new Escalera({ nivelInicial: this.nivelInicial, max: o.techo ?? NIVEL_MAX, paso: o.paso })
      : null;
  }

  get nivelEntero(): number {
    return limitar(Math.round(this.nivel), NIVEL_MIN, NIVEL_MAX);
  }

  /** Aciertos / ensayos (0 si aún no hay ensayos). */
  get precision(): number {
    return this.ensayos === 0 ? 0 : this.aciertos / this.ensayos;
  }

  /** Multiplicador que se aplicará al próximo acierto. */
  get multiplicador(): number {
    return multiplicadorRacha(this.racha);
  }

  /** Registra un acierto y devuelve los puntos que ha dado. */
  acierto(o: OpcionesAcierto = {}): number {
    const entrada = o.entrada ?? this.entradaActual;
    this.ensayos++;
    this.aciertos++;
    this.usos[entrada]++;
    const puntos = this.practica ? 0 : puntosEnsayo(this.nivelEntero, this.racha, o.tr, o.limite, o.peso ?? 1);
    this.puntos += puntos;
    this.racha++;
    if (this.racha > this.rachaMax) this.rachaMax = this.racha;

    if (o.tr !== undefined && o.tr >= TR_MINIMO && !this.trInvalido) {
      this.trs[entrada].push(o.tr);
      if (o.limite !== undefined && o.limite > 0) {
        this.sumaVelocidad += limitar(1 - o.tr / o.limite, 0, 1);
        this.cuentaVelocidad++;
      }
    }
    if (!o.fijo) this.moverEscalera(true);
    this.oyente?.acierto(puntos, o);
    return puntos;
  }

  /** Registra un fallo: error (respuesta equivocada), omisión o comisión (falsa alarma). */
  fallo(o: OpcionesFallo = {}): void {
    const tipo = o.tipo ?? 'error';
    this.ensayos++;
    this.errores++;
    if (tipo === 'omision') this.omisiones++;
    else {
      if (tipo === 'comision') this.comisiones++;
      this.usos[o.entrada ?? this.entradaActual]++;
    }
    this.racha = 0;
    if (!o.fijo) this.moverEscalera(false);
    this.oyente?.fallo(tipo, o);
  }

  /** Respuesta antes de tiempo (< 150 ms o antes del estímulo): no cuenta como ensayo. */
  anticipada(o: OpcionesFallo = {}): void {
    this.anticipadas++;
    this.oyente?.anticipada(o);
  }

  /** Guarda un tiempo de reacción medido fuera de `acierto` (p. ej. cada toque de una serie). */
  anotarTR(tr: number, entrada: TipoEntrada = this.entradaActual): void {
    if (tr >= TR_MINIMO && !this.trInvalido) this.trs[entrada].push(tr);
  }

  private moverEscalera(acierto: boolean): void {
    if (!this.escalera) return;
    const antes = this.nivelEntero;
    this.nivel = this.escalera.registrar(acierto);
    const ahora = this.nivelEntero;
    if (ahora !== antes) this.oyente?.nivel(ahora, antes);
  }

  /** Velocidad media 0..1 (1 = instantáneo, 0 = agotando el límite); null si no se ha medido. */
  velocidad(): number | null {
    return this.cuentaVelocidad === 0 ? null : this.sumaVelocidad / this.cuentaVelocidad;
  }

  /** Tipo de entrada más usado en la partida. */
  entradaPrincipal(): TipoEntrada {
    let mejor: TipoEntrada = this.entradaActual;
    let max = -1;
    for (const e of ENTRADAS) {
      if (this.usos[e] > max) {
        max = this.usos[e];
        mejor = e;
      }
    }
    return max <= 0 ? this.entradaActual : mejor;
  }

  /** Resumen de tiempos de reacción: global y por tipo de entrada. */
  resumenTR(): { tr: ResumenTR | null; trEntrada: Partial<Record<TipoEntrada, ResumenTR>> } {
    const todos: number[] = [];
    const trEntrada: Partial<Record<TipoEntrada, ResumenTR>> = {};
    for (const e of ENTRADAS) {
      const lista = this.trs[e];
      if (lista.length === 0) continue;
      const r = resumirTR(lista);
      if (r) trEntrada[e] = r;
      for (const v of lista) todos.push(v);
    }
    return { tr: resumirTR(todos), trEntrada };
  }
}
