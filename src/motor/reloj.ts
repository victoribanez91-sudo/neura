/**
 * Temporizadores en tiempo de juego (se congelan con la pausa). Los huecos se reutilizan.
 *
 * Los fotogramas cuantizan el tiempo: un temporizador no puede dispararse «entre» dos
 * fotogramas. Para no acumular siempre el error hacia el mismo lado, se dispara en el
 * fotograma MÁS CERCANO a su hora (medio fotograma de tolerancia), no en el primero que la
 * supera. Así, 100 ms a 60 Hz son 6 fotogramas exactos.
 */

interface Hueco {
  id: number;
  cuando: number;
  fn: (() => void) | null;
}

export class Temporizadores {
  private huecos: Hueco[] = [];
  private siguienteId = 1;
  private pendientes = 0;

  /** Programa `fn` para el instante `cuando` (segundos de juego). */
  programar(cuando: number, fn: () => void): number {
    let libre: Hueco | null = null;
    for (const h of this.huecos) {
      if (h.fn === null) {
        libre = h;
        break;
      }
    }
    if (!libre) {
      libre = { id: 0, cuando: 0, fn: null };
      this.huecos.push(libre);
    }
    libre.id = this.siguienteId++;
    libre.cuando = cuando;
    libre.fn = fn;
    this.pendientes++;
    return libre.id;
  }

  cancelar(id: number): void {
    for (const h of this.huecos) {
      if (h.fn !== null && h.id === id) {
        h.fn = null;
        this.pendientes--;
        return;
      }
    }
  }

  /**
   * Dispara los temporizadores que tocan. `t` es el tiempo de juego y `medioFotograma` la
   * tolerancia (la mitad del periodo de refresco).
   */
  actualizar(t: number, medioFotograma: number): void {
    if (this.pendientes === 0) return;
    // Solo los que ya existían al empezar: los que se programen ahora esperan al siguiente paso.
    const tope = this.siguienteId;
    const limite = t + medioFotograma;
    const n = this.huecos.length;
    for (let i = 0; i < n; i++) {
      const h = this.huecos[i]!;
      if (h.fn === null || h.id >= tope || h.cuando > limite) continue;
      const fn = h.fn;
      h.fn = null;
      this.pendientes--;
      fn();
    }
  }

  limpiar(): void {
    for (const h of this.huecos) h.fn = null;
    this.pendientes = 0;
  }
}
