/**
 * Limitador maestro con anticipación ("look-ahead").
 *
 * Es la última etapa de toda la mezcla: garantiza que la salida nunca satura, por muchas
 * capas que coincidan (ambiente + música + una ráfaga de efectos). Mira unos milisegundos
 * por delante, de modo que cuando llega un pico la ganancia ya ha bajado suavemente: no
 * hay chasquidos ni distorsión audible.
 */
export class Limitador {
  private readonly techo: number;
  private readonly retardo: number;
  private readonly bufL: Float32Array;
  private readonly bufR: Float32Array;
  private pos = 0;
  /** Ganancia objetivo (ataque instantáneo, recuperación lenta). */
  private env = 1;
  /** Ganancia aplicada (la objetivo, suavizada durante la anticipación). */
  private g = 1;
  private readonly coefRecuperacion: number;
  private readonly coefAtaque: number;

  constructor(fs: number, techo = 0.89, anticipacionMs = 4, recuperacionMs = 140) {
    this.techo = techo;
    this.retardo = Math.max(8, Math.round((fs * anticipacionMs) / 1000));
    this.bufL = new Float32Array(this.retardo);
    this.bufR = new Float32Array(this.retardo);
    this.coefRecuperacion = 1 - Math.exp(-1 / ((fs * recuperacionMs) / 1000));
    // En el tiempo de anticipación la ganancia recorre ~98 % del camino hasta el objetivo.
    this.coefAtaque = 1 - Math.exp(-4 / this.retardo);
  }

  /** Reducción de ganancia actual (1 = sin limitar). */
  get reduccion(): number {
    return this.g;
  }

  procesar(
    inL: Float32Array | undefined,
    inR: Float32Array | undefined,
    outL: Float32Array,
    outR: Float32Array | undefined,
    n: number,
  ): void {
    const techo = this.techo;
    const tam = this.retardo;
    let pos = this.pos;
    let env = this.env;
    let g = this.g;
    for (let i = 0; i < n; i++) {
      const l = inL ? inL[i]! : 0;
      const r = inR ? inR[i]! : l;
      const al = l < 0 ? -l : l;
      const ar = r < 0 ? -r : r;
      const pico = al > ar ? al : ar;
      const objetivo = pico > techo ? techo / pico : 1;
      if (objetivo < env) env = objetivo;
      else env += (1 - env) * this.coefRecuperacion;
      g += (env - g) * this.coefAtaque;

      let yl = this.bufL[pos]! * g;
      let yr = this.bufR[pos]! * g;
      this.bufL[pos] = l;
      this.bufR[pos] = r;
      if (++pos >= tam) pos = 0;

      // Red de seguridad: si algo se escapa, recorte duro justo por debajo del máximo.
      if (yl > 0.98) yl = 0.98;
      else if (yl < -0.98) yl = -0.98;
      if (yr > 0.98) yr = 0.98;
      else if (yr < -0.98) yr = -0.98;
      outL[i] = yl;
      if (outR) outR[i] = yr;
    }
    this.pos = pos;
    // Evita números desnormalizados cuando hay silencio.
    this.env = env > 0.999999 ? 1 : env;
    this.g = g > 0.999999 ? 1 : g;
  }
}
