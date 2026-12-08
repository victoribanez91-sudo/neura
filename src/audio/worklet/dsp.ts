/**
 * Bloques básicos de síntesis (DSP) que se ejecutan en el hilo de audio (AudioWorklet).
 *
 * Reglas de este archivo y de todo lo que corre en el worklet:
 *  - Nada de reservar memoria mientras suena: todo se crea en el constructor.
 *  - Todo es determinista a partir de una semilla (así se puede probar con Vitest).
 *  - Sin dependencias del DOM ni de Web Audio: son clases de TypeScript puro.
 */

export const DOS_PI = Math.PI * 2;

/** Ruido blanco rápido (xorshift32). `sig()` devuelve valores en [-1, 1). */
export class Ruido {
  private s: number;

  constructor(semilla: number) {
    this.s = semilla | 0 || 0x1234abcd;
    for (let i = 0; i < 8; i++) this.sig();
  }

  sig(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x;
    return (x | 0) / 2147483648;
  }

  /** Uniforme en [0, 1). */
  uni(): number {
    return (this.sig() + 1) * 0.5;
  }

  /** Uniforme en [a, b). */
  entre(a: number, b: number): number {
    return a + (b - a) * this.uni();
  }

  /** Entero en [0, n). */
  indice(n: number): number {
    return Math.min(n - 1, Math.floor(this.uni() * n));
  }
}

/** Ruido rosa (filtro de Paul Kellet). Entrada: ruido blanco. Salida ≈ ±1. */
export class Rosa {
  private b0 = 0;
  private b1 = 0;
  private b2 = 0;
  private b3 = 0;
  private b4 = 0;
  private b5 = 0;
  private b6 = 0;

  proc(blanco: number): number {
    this.b0 = 0.99886 * this.b0 + blanco * 0.0555179;
    this.b1 = 0.99332 * this.b1 + blanco * 0.0750759;
    this.b2 = 0.969 * this.b2 + blanco * 0.153852;
    this.b3 = 0.8665 * this.b3 + blanco * 0.3104856;
    this.b4 = 0.55 * this.b4 + blanco * 0.5329522;
    this.b5 = -0.7616 * this.b5 - blanco * 0.016898;
    const y = this.b0 + this.b1 + this.b2 + this.b3 + this.b4 + this.b5 + this.b6 + blanco * 0.5362;
    this.b6 = blanco * 0.115926;
    return y * 0.11;
  }
}

/** Ruido marrón: integrador con fugas del ruido blanco. Salida ≈ ±1. */
export class Marron {
  private y = 0;

  proc(blanco: number): number {
    this.y = (this.y + 0.02 * blanco) / 1.02;
    return this.y * 3.5;
  }
}

/**
 * Filtro de variable de estado (topología TPT de Zavalishin). Estable aunque la frecuencia
 * de corte se module rápido. Tras `proc`, las tres salidas quedan en `lp`, `bp` y `hp`.
 */
export class Svf {
  lp = 0;
  bp = 0;
  hp = 0;
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 1;
  private a2 = 0;
  private a3 = 0;
  private k = 1;

  /** Fija corte (Hz) y resonancia Q. Se puede llamar a ritmo de control (una vez por bloque). */
  ajustar(fc: number, q: number, fs: number): void {
    const f = fc < 10 ? 10 : fc > fs * 0.45 ? fs * 0.45 : fc;
    const g = Math.tan((Math.PI * f) / fs);
    this.k = 1 / (q < 0.1 ? 0.1 : q);
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }

  proc(v0: number): void {
    const v3 = v0 - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2;
    this.bp = v1;
    this.hp = v0 - this.k * v1 - v2;
  }

  /** Paso bajo. */
  bajo(v0: number): number {
    this.proc(v0);
    return this.lp;
  }

  /** Paso banda (ganancia 1/k en el centro: con Q alto, resuena). */
  banda(v0: number): number {
    this.proc(v0);
    return this.bp;
  }

  /** Paso alto. */
  alto(v0: number): number {
    this.proc(v0);
    return this.hp;
  }

  reiniciar(): void {
    this.ic1 = 0;
    this.ic2 = 0;
    this.lp = 0;
    this.bp = 0;
    this.hp = 0;
  }
}

/** Paso bajo de un polo (también sirve para suavizar parámetros). */
export class UnPolo {
  y = 0;
  private a = 1;

  constructor(fc?: number, fs?: number) {
    if (fc !== undefined && fs !== undefined) this.ajustar(fc, fs);
  }

  ajustar(fc: number, fs: number): void {
    this.a = 1 - Math.exp((-DOS_PI * fc) / fs);
  }

  proc(x: number): number {
    this.y += this.a * (x - this.y);
    return this.y;
  }
}

/** Bloqueo de continua (paso alto de un polo ≈ 20 Hz). */
export class SinContinua {
  private x1 = 0;
  private y1 = 0;
  private r: number;

  constructor(fs: number, fc = 20) {
    this.r = 1 - (DOS_PI * fc) / fs;
  }

  proc(x: number): number {
    const y = x - this.x1 + this.r * this.y1;
    this.x1 = x;
    this.y1 = y;
    return y;
  }
}

/**
 * Valor que deambula suavemente entre un mínimo y un máximo: cada cierto tiempo elige un
 * destino nuevo al azar y se acerca a él poco a poco. Es lo que hace que los ambientes no
 * suenen a bucle: ninguna modulación se repite.
 *
 * Se avanza a ritmo de control: una llamada a `paso()` por bloque de audio.
 */
export class Vagabundo {
  valor: number;
  private destino: number;
  private restante = 0;
  private coef = 0;

  /**
   * @param tMin,tMax  segundos entre cambios de destino
   * @param fsControl  llamadas a `paso()` por segundo
   */
  constructor(
    private readonly azar: Ruido,
    private min: number,
    private max: number,
    private readonly tMin: number,
    private readonly tMax: number,
    private readonly fsControl: number,
  ) {
    this.valor = azar.entre(min, max);
    this.destino = this.valor;
    this.nuevoDestino();
  }

  private nuevoDestino(): void {
    this.destino = this.azar.entre(this.min, this.max);
    const t = this.azar.entre(this.tMin, this.tMax);
    this.restante = Math.max(1, Math.floor(t * this.fsControl));
    // Constante de tiempo ≈ un tercio del intervalo: llega casi al destino antes de cambiar.
    this.coef = 1 - Math.exp(-3 / this.restante);
  }

  paso(): number {
    if (--this.restante <= 0) this.nuevoDestino();
    this.valor += this.coef * (this.destino - this.valor);
    return this.valor;
  }

  rango(min: number, max: number): void {
    this.min = min;
    this.max = max;
  }
}

/** Tabla de seno compartida (más barato que Math.sin por muestra). */
const TAM_TABLA = 4096;
const TABLA_SENO = new Float32Array(TAM_TABLA + 1);
for (let i = 0; i <= TAM_TABLA; i++) TABLA_SENO[i] = Math.sin((i / TAM_TABLA) * DOS_PI);

/** Seno de una fase normalizada (0..1, se admite cualquier real). */
export function seno(fase: number): number {
  let f = fase - Math.floor(fase);
  f *= TAM_TABLA;
  const i = f | 0;
  const frac = f - i;
  const a = TABLA_SENO[i]!;
  return a + (TABLA_SENO[i + 1]! - a) * frac;
}

/** Corrección polyBLEP para osciladores de sierra y cuadrada (reduce el aliasing). */
export function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

/** Ganancias de panorámica de potencia constante. pan ∈ [-1, 1]. */
export function panIzq(pan: number): number {
  return Math.cos((pan + 1) * 0.25 * Math.PI);
}

export function panDer(pan: number): number {
  return Math.sin((pan + 1) * 0.25 * Math.PI);
}

/** MIDI → Hz. */
export function midiAHz(nota: number): number {
  return 440 * Math.pow(2, (nota - 69) / 12);
}

/** Limita a [a, b]. */
export function entre(x: number, a: number, b: number): number {
  return x < a ? a : x > b ? b : x;
}

/** Recorte suave (tanh aproximada), para que ningún generador se dispare. */
export function suave(x: number): number {
  if (x > 3) return 1;
  if (x < -3) return -1;
  const x2 = x * x;
  return (x * (27 + x2)) / (27 + 9 * x2);
}
