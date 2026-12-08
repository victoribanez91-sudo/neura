/**
 * Generador pseudoaleatorio con semilla (sfc32 sembrado con splitmix32).
 *
 * Toda la generación de contenido de los juegos pasa por aquí: la misma semilla produce
 * exactamente la misma partida (útil para pruebas y para reproducir un fallo), y como cada
 * partida recibe una semilla nueva, ninguna se repite.
 */
export class Azar {
  readonly semilla: number;
  private a: number;
  private b: number;
  private c: number;
  private d: number;
  private gaussGuardado: number | null = null;

  constructor(semilla: number = Azar.semillaNueva()) {
    this.semilla = semilla >>> 0;
    let s = this.semilla;
    const mezcla = (): number => {
      s = (s + 0x9e3779b9) | 0;
      let z = s;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
      return (z ^ (z >>> 16)) >>> 0;
    };
    this.a = mezcla();
    this.b = mezcla();
    this.c = mezcla();
    this.d = mezcla();
    for (let i = 0; i < 12; i++) this.siguiente();
  }

  /** Semilla impredecible (entropía del sistema si está disponible). */
  static semillaNueva(): number {
    const c = (globalThis as { crypto?: Crypto }).crypto;
    if (c && typeof c.getRandomValues === 'function') {
      const v = new Uint32Array(1);
      c.getRandomValues(v);
      return v[0]!;
    }
    return (Math.random() * 0x100000000) >>> 0;
  }

  /** Número en [0, 1). */
  siguiente(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }

  /** Real en [min, max). */
  rango(min: number, max: number): number {
    return min + (max - min) * this.siguiente();
  }

  /** Entero en [min, max] (ambos incluidos). */
  entero(min: number, max: number): number {
    return min + Math.floor(this.siguiente() * (max - min + 1));
  }

  /** Verdadero con probabilidad p. */
  probabilidad(p: number): boolean {
    return this.siguiente() < p;
  }

  /** +1 o -1. */
  signo(): 1 | -1 {
    return this.siguiente() < 0.5 ? -1 : 1;
  }

  /** Elemento al azar de una lista no vacía. */
  elegir<T>(lista: readonly T[]): T {
    return lista[Math.floor(this.siguiente() * lista.length)]!;
  }

  /** Elemento al azar distinto de `excluido` (si hay alternativa). */
  elegirDistinto<T>(lista: readonly T[], excluido: T): T {
    if (lista.length <= 1) return lista[0]!;
    let v = this.elegir(lista);
    let intentos = 0;
    while (v === excluido && intentos++ < 32) v = this.elegir(lista);
    return v;
  }

  /** Elige según pesos (no negativos). Devuelve el índice. */
  ponderado(pesos: readonly number[]): number {
    let total = 0;
    for (let i = 0; i < pesos.length; i++) total += Math.max(0, pesos[i]!);
    if (total <= 0) return Math.floor(this.siguiente() * pesos.length);
    let r = this.siguiente() * total;
    for (let i = 0; i < pesos.length; i++) {
      r -= Math.max(0, pesos[i]!);
      if (r < 0) return i;
    }
    return pesos.length - 1;
  }

  /** Baraja la lista en el sitio (Fisher-Yates) y la devuelve. */
  barajar<T>(lista: T[]): T[] {
    for (let i = lista.length - 1; i > 0; i--) {
      const j = Math.floor(this.siguiente() * (i + 1));
      const tmp = lista[i]!;
      lista[i] = lista[j]!;
      lista[j] = tmp;
    }
    return lista;
  }

  /** Copia barajada. */
  barajado<T>(lista: readonly T[]): T[] {
    return this.barajar(lista.slice());
  }

  /** n elementos distintos de la lista (o todos si n >= longitud). */
  muestra<T>(lista: readonly T[], n: number): T[] {
    return this.barajado(lista).slice(0, Math.max(0, Math.min(n, lista.length)));
  }

  /** n enteros distintos en [0, total). */
  indices(total: number, n: number): number[] {
    const todos: number[] = [];
    for (let i = 0; i < total; i++) todos.push(i);
    return this.barajar(todos).slice(0, Math.max(0, Math.min(n, total)));
  }

  /** Normal estándar (Box-Muller). */
  gauss(): number {
    if (this.gaussGuardado !== null) {
      const g = this.gaussGuardado;
      this.gaussGuardado = null;
      return g;
    }
    let u = 0;
    while (u < 1e-12) u = this.siguiente();
    const v = this.siguiente();
    const r = Math.sqrt(-2 * Math.log(u));
    this.gaussGuardado = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  }

  /** Generador hijo independiente (para subsistemas: escena, sonido…). */
  derivar(): Azar {
    return new Azar((this.siguiente() * 0x100000000) >>> 0);
  }
}

/** Hash de texto a entero de 32 bits (para derivar semillas de fechas, ids…). */
export function hashTexto(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}
