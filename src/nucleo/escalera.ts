/**
 * Escalera adaptativa de dificultad (método "arriba-abajo ponderado", Kaernbach 1991).
 *
 * Idea: cada acierto sube un poco el nivel y cada fallo lo baja más. El punto de equilibrio
 * está donde lo que se gana con los aciertos compensa lo que se pierde con los fallos:
 *
 *     p · subida = (1 − p) · bajada   →   bajada = subida · p / (1 − p)
 *
 * Con un objetivo del 80 % de acierto, la bajada es 4 veces la subida. Así el jugador se
 * mantiene de forma estable entre el 75 % y el 85 % de acierto, que es la zona en la que
 * la tarea exige sin frustrar.
 *
 * Detalles:
 *  - Arranque rápido: hasta el primer fallo, las subidas valen el doble (se llega antes a
 *    la zona útil si el nivel de partida se quedó corto).
 *  - Afinado: a partir de la sexta inversión de sentido, los pasos se reducen para
 *    estabilizar la estimación.
 *  - `estimacion()` devuelve la media del nivel visitado una vez pasada la fase de arranque,
 *    que es la mejor medida del nivel real del jugador en esa partida.
 */
import { limitar } from './estadistica';
import { NIVEL_MAX, NIVEL_MIN } from './tipos';

export interface OpcionesEscalera {
  nivelInicial: number;
  min?: number;
  max?: number;
  /** Proporción de aciertos a la que converge (por defecto 0,8). */
  objetivo?: number;
  /** Subida base por acierto, en niveles (por defecto 0,4). */
  paso?: number;
  /** Subidas dobles hasta el primer fallo (por defecto sí). */
  arranqueRapido?: boolean;
}

export class Escalera {
  nivel: number;
  readonly min: number;
  readonly max: number;
  readonly objetivo: number;
  readonly paso: number;

  ensayos = 0;
  aciertos = 0;
  inversiones = 0;

  private readonly arranqueRapido: boolean;
  private haFallado = false;
  private ultimaDireccion: -1 | 0 | 1 = 0;
  private sumaNiveles = 0;
  private cuentaNiveles = 0;

  constructor(o: OpcionesEscalera) {
    this.min = o.min ?? NIVEL_MIN;
    this.max = o.max ?? NIVEL_MAX;
    this.objetivo = limitar(o.objetivo ?? 0.8, 0.55, 0.95);
    this.paso = o.paso ?? 0.4;
    this.arranqueRapido = o.arranqueRapido ?? true;
    this.nivel = limitar(o.nivelInicial, this.min, this.max);
  }

  /** Nivel entero actual (el que se usa para leer la tabla de niveles). */
  get nivelEntero(): number {
    return Math.round(this.nivel);
  }

  /** Registra el resultado de un ensayo y devuelve el nuevo nivel (con decimales). */
  registrar(acierto: boolean): number {
    this.ensayos++;
    if (acierto) this.aciertos++;

    const direccion = acierto ? 1 : -1;
    if (this.ultimaDireccion !== 0 && direccion !== this.ultimaDireccion) this.inversiones++;
    this.ultimaDireccion = direccion;

    const fino = this.inversiones >= 6 ? 0.6 : 1;
    if (acierto) {
      const rapido = this.arranqueRapido && !this.haFallado ? 2 : 1;
      this.nivel += this.paso * fino * rapido;
    } else {
      this.haFallado = true;
      this.nivel -= (this.paso * fino * this.objetivo) / (1 - this.objetivo);
    }
    this.nivel = limitar(this.nivel, this.min, this.max);

    // La estimación solo cuenta los ensayos posteriores a la fase de arranque.
    if (this.haFallado || !this.arranqueRapido) {
      this.sumaNiveles += this.nivel;
      this.cuentaNiveles++;
    }
    return this.nivel;
  }

  /** Mejor estimación del nivel del jugador en esta partida. */
  estimacion(): number {
    if (this.cuentaNiveles >= 6) return this.sumaNiveles / this.cuentaNiveles;
    return this.nivel;
  }

  /** Proporción de aciertos acumulada. */
  get precision(): number {
    return this.ensayos === 0 ? 0 : this.aciertos / this.ensayos;
  }
}

/**
 * Regla por partida para los juegos en los que el nivel no puede cambiar a mitad de bloque
 * (p. ej. n-back: cambiar N a medias rompería la secuencia). Devuelve cuántos niveles se
 * sube o se baja para la próxima partida, buscando la misma zona del 75-85 %.
 */
export function ajustePorPartida(precision: number): number {
  if (precision >= 0.93) return 2;
  if (precision >= 0.85) return 1;
  if (precision >= 0.72) return 0;
  if (precision >= 0.58) return -1;
  return -2;
}

/** Nivel con el que empezar la siguiente partida adaptativa (pequeño retroceso para calentar). */
export function nivelDeArranque(nivelEstimado: number): number {
  return limitar(nivelEstimado - 0.5, NIVEL_MIN, NIVEL_MAX);
}
