/**
 * Pruebas de amplitud (span): Dígitos, Cubos de Corsi y Letras y números. Código puro.
 *
 * El procedimiento es el que describe el estudio de los baremos (Tamayo et al., 2012), que
 * siguió las reglas del WAIS-III y de la WMS-III:
 *  - se empieza por la secuencia más corta;
 *  - cada longitud tiene un número fijo de intentos y se hacen TODOS, aunque el primero
 *    salga bien;
 *  - la prueba termina al fallar todos los intentos de una misma longitud;
 *  - se anotan dos puntuaciones: la amplitud y el total de intentos correctos.
 *
 * Las secuencias se generan por programa con una semilla: no se copia ningún elemento de
 * los tests publicados, y cada evaluación usa secuencias distintas.
 */
import type { Azar } from '../../nucleo/azar';
import type { EnsayoSpan, ResultadoSpan } from '../tipos';

export interface ConfigSpan {
  /** Longitudes en orden (una por elemento de la prueba). */
  longitudes: readonly number[];
  /** Intentos por longitud. */
  intentos: number;
  /** Cómo se expresa la amplitud: la longitud superada o el número de elemento superado. */
  amplitud: 'longitud' | 'elemento';
}

/** Dígitos directos: de 2 a 9, dos intentos (amplitud máxima 9). */
export const DIGITOS_DIRECTOS: ConfigSpan = { longitudes: [2, 3, 4, 5, 6, 7, 8, 9], intentos: 2, amplitud: 'longitud' };
/** Dígitos inversos: de 2 a 8, dos intentos (amplitud máxima 8). */
export const DIGITOS_INVERSOS: ConfigSpan = { longitudes: [2, 3, 4, 5, 6, 7, 8], intentos: 2, amplitud: 'longitud' };
/** Cubos de Corsi, directo e inverso: de 2 a 9 cubos, dos intentos (total máximo 16). */
export const CORSI: ConfigSpan = { longitudes: [2, 3, 4, 5, 6, 7, 8, 9], intentos: 2, amplitud: 'longitud' };
/** Letras y números: 7 elementos de 2 a 8 caracteres, tres intentos (total máximo 21). */
export const LETRAS_NUMEROS: ConfigSpan = { longitudes: [2, 3, 4, 5, 6, 7, 8], intentos: 3, amplitud: 'elemento' };

/** Lleva la cuenta de una prueba de amplitud: qué toca ahora y cuándo se acaba. */
export class ProcedimientoSpan {
  readonly ensayos: EnsayoSpan[] = [];
  private nivel = 0;
  private intento = 0;
  private aciertosNivel = 0;
  private acabado = false;

  constructor(readonly config: ConfigSpan) {}

  /** Longitud e intento que tocan, o `null` si la prueba ha terminado. */
  actual(): { longitud: number; intento: number } | null {
    if (this.acabado) return null;
    return { longitud: this.config.longitudes[this.nivel]!, intento: this.intento + 1 };
  }

  registrar(presentado: string, respuesta: string, correcto: boolean): void {
    const a = this.actual();
    if (!a) throw new Error('La prueba ya ha terminado.');
    this.ensayos.push({ longitud: a.longitud, intento: a.intento, presentado, respuesta, correcto });
    if (correcto) this.aciertosNivel++;
    this.intento++;
    if (this.intento < this.config.intentos) return;
    // Se han hecho todos los intentos de esta longitud.
    if (this.aciertosNivel === 0 || this.nivel === this.config.longitudes.length - 1) {
      this.acabado = true;
      return;
    }
    this.nivel++;
    this.intento = 0;
    this.aciertosNivel = 0;
  }

  resultado(): Omit<ResultadoSpan, 'modalidad'> {
    let span = 0;
    let total = 0;
    for (const e of this.ensayos) {
      if (!e.correcto) continue;
      total++;
      const valor = this.config.amplitud === 'longitud' ? e.longitud : this.config.longitudes.indexOf(e.longitud) + 1;
      if (valor > span) span = valor;
    }
    return { tipo: 'span', span, total, ensayos: this.ensayos.slice() };
  }
}

/** ¿Hay tres seguidos en escalera (1-2-3 o 3-2-1)? Se evitan porque son más fáciles de recordar. */
function tieneEscalera(v: readonly number[]): boolean {
  for (let i = 2; i < v.length; i++) {
    const a = v[i - 1]! - v[i - 2]!;
    const b = v[i]! - v[i - 1]!;
    if (a === b && Math.abs(a) === 1) return true;
  }
  return false;
}

/** Secuencia de dígitos del 1 al 9, sin repetir ninguno y sin escaleras. */
export function secuenciaDigitos(azar: Azar, longitud: number): number[] {
  for (let intento = 0; intento < 200; intento++) {
    const v = azar.barajado([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, longitud);
    if (!tieneEscalera(v)) return v;
  }
  return azar.barajado([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, longitud);
}

/** Secuencia de cubos (índices 0-8) sin repetir ninguno. */
export function secuenciaCubos(azar: Azar, longitud: number): number[] {
  return azar.barajado([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, longitud);
}

/**
 * Letras de Letras y números. Solo las que se distinguen bien al oído en español (se evitan
 * be/ve/de/pe/te/ce/ge, eme/ene…), con el nombre que se dicta.
 */
export const LETRAS: readonly { letra: string; nombre: string }[] = [
  { letra: 'A', nombre: 'a' },
  { letra: 'F', nombre: 'efe' },
  { letra: 'H', nombre: 'hache' },
  { letra: 'J', nombre: 'jota' },
  { letra: 'K', nombre: 'ka' },
  { letra: 'L', nombre: 'ele' },
  { letra: 'R', nombre: 'erre' },
  { letra: 'S', nombre: 'ese' },
  { letra: 'U', nombre: 'u' },
  { letra: 'X', nombre: 'equis' },
  { letra: 'Z', nombre: 'zeta' },
];

export const NOMBRE_DIGITO = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'] as const;

/** Respuesta correcta de Letras y números: primero los números de menor a mayor, luego las letras por orden alfabético. */
export function ordenarLetrasNumeros(secuencia: readonly string[]): string[] {
  const numeros = secuencia.filter((c) => /\d/.test(c)).sort();
  const letras = secuencia.filter((c) => !/\d/.test(c)).sort((a, b) => a.localeCompare(b, 'es'));
  return [...numeros, ...letras];
}

/** Secuencia mezclada de dígitos y letras, sin repetir, que no esté ya ordenada. */
export function secuenciaLetrasNumeros(azar: Azar, longitud: number): string[] {
  const nNumeros = longitud === 2 ? 1 : azar.entero(Math.floor(longitud / 2), Math.ceil(longitud / 2));
  for (let intento = 0; intento < 200; intento++) {
    const numeros = azar.muestra(['1', '2', '3', '4', '5', '6', '7', '8', '9'], nNumeros);
    const letras = azar.muestra(
      LETRAS.map((l) => l.letra),
      longitud - nNumeros,
    );
    const v = azar.barajar([...numeros, ...letras]);
    if (v.join('') !== ordenarLetrasNumeros(v).join('')) return v;
  }
  throw new Error('No se ha podido generar la secuencia.');
}

/** Cómo se dicta un carácter de Letras y números. */
export function nombreCaracter(c: string): string {
  if (/\d/.test(c)) return NOMBRE_DIGITO[Number(c)]!;
  return LETRAS.find((l) => l.letra === c)?.nombre ?? c.toLowerCase();
}

/**
 * Tablero de Corsi: 9 cubos en posiciones irregulares, como coordenadas (0-1) del centro de
 * cada cubo sobre un tablero de proporción 5:4. Es una disposición irregular del tipo de la
 * del tablero clásico; NO son las medidas exactas de ningún tablero publicado (no se han
 * podido verificar en una fuente abierta).
 */
export const TABLERO_CORSI: readonly { x: number; y: number }[] = [
  { x: 0.2, y: 0.14 },
  { x: 0.6, y: 0.1 },
  { x: 0.86, y: 0.26 },
  { x: 0.4, y: 0.32 },
  { x: 0.1, y: 0.48 },
  { x: 0.66, y: 0.5 },
  { x: 0.3, y: 0.68 },
  { x: 0.88, y: 0.72 },
  { x: 0.56, y: 0.88 },
];
