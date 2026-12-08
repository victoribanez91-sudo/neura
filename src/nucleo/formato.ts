/**
 * Formato de números en español de España (coma decimal, punto de millares, espacio antes
 * de la unidad y del signo %).
 */

/**
 * En español, `Intl` no separa los millares en los números de cuatro cifras («9968»), y en
 * un marcador queda desigual junto a «10.935». Aquí se agrupan siempre.
 */
const OPCIONES_ENTERO: Record<string, unknown> = { maximumFractionDigits: 0, useGrouping: 'always' };
const ENTERO = new Intl.NumberFormat('es-ES', OPCIONES_ENTERO as Intl.NumberFormatOptions);
const DECIMALES: Intl.NumberFormat[] = [];

function formato(d: number): Intl.NumberFormat {
  let f = DECIMALES[d];
  if (!f) {
    f = new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
    DECIMALES[d] = f;
  }
  return f;
}

/** 12345 → «12.345». */
export function entero(n: number): string {
  return ENTERO.format(Math.round(n));
}

/** 1.25 → «1,3» (con `d` decimales). */
export function decimal(n: number, d = 1): string {
  return formato(d).format(n);
}

/** Milisegundos → «1,2 s». */
export function segundos(ms: number, d = 1): string {
  return decimal(ms / 1000, d) + ' s';
}

/** «350 ms». */
export function milisegundos(ms: number): string {
  return entero(ms) + ' ms';
}

/** Minutos → «45 min» o, a partir de dos horas, «7,3 h» (las horas justas, sin decimal: «10 h»). */
export function minutosTexto(minutos: number): string {
  if (minutos < 120) return `${entero(minutos)} min`;
  const horas = Math.round(minutos / 6) / 10;
  return `${Number.isInteger(horas) ? entero(horas) : decimal(horas, 1)} h`;
}

/** Tamaño de archivo: «840 B», «12 kB», «1,4 MB». */
export function tamanoArchivo(bytes: number): string {
  if (bytes < 1000) return `${entero(bytes)} B`;
  if (bytes < 1_000_000) return `${entero(bytes / 1000)} kB`;
  return `${decimal(bytes / 1_000_000, 1)} MB`;
}

/** 0.456 → «46 %». */
export function porcentaje(fraccion: number): string {
  return entero(fraccion * 100) + ' %';
}

/** Con signo: «+12», «−3», «0». */
export function conSigno(n: number, d = 0): string {
  const texto = d === 0 ? entero(Math.abs(n)) : decimal(Math.abs(n), d);
  if (Math.abs(n) < Math.pow(10, -d) / 2) return texto;
  return (n > 0 ? '+' : '−') + texto;
}

/** Singular o plural: `plural(1, 'partida', 'partidas')` → «1 partida». */
export function plural(n: number, uno: string, varios: string): string {
  return `${entero(n)} ${n === 1 ? uno : varios}`;
}
