/**
 * Fechas en hora local. Las claves de día ("2026-12-08") son la unidad con la que se
 * calculan rachas, copias diarias, mapa de calor y periodización.
 */

export const MS_DIA = 86_400_000;

function dos(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

/** Clave de día local AAAA-MM-DD. */
export function claveDia(ms: number = Date.now()): string {
  const f = new Date(ms);
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}

/** Clave de mes local AAAA-MM. */
export function claveMes(ms: number = Date.now()): string {
  const f = new Date(ms);
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}`;
}

/** Medianoche local del día de `ms`. */
export function inicioDia(ms: number = Date.now()): number {
  const f = new Date(ms);
  return new Date(f.getFullYear(), f.getMonth(), f.getDate()).getTime();
}

/** Convierte una clave AAAA-MM-DD en la medianoche local de ese día. */
export function fechaDeClave(clave: string): number {
  const [a, m, d] = clave.split('-').map((x) => parseInt(x, 10));
  return new Date(a ?? 1970, (m ?? 1) - 1, d ?? 1).getTime();
}

/** Días de calendario completos entre dos instantes (b − a), en hora local. */
export function diasEntre(a: number, b: number): number {
  return Math.round((inicioDia(b) - inicioDia(a)) / MS_DIA);
}

/** Suma días de calendario a una clave. */
export function sumarDias(clave: string, dias: number): string {
  const f = new Date(fechaDeClave(clave));
  f.setDate(f.getDate() + dias);
  return claveDia(f.getTime());
}

/** Lunes (medianoche local) de la semana de `ms`. */
export function inicioSemana(ms: number = Date.now()): number {
  const f = new Date(inicioDia(ms));
  const dia = (f.getDay() + 6) % 7; // lunes = 0
  f.setDate(f.getDate() - dia);
  return f.getTime();
}

/** Clave de semana: la clave de día de su lunes. */
export function claveSemana(ms: number = Date.now()): string {
  return claveDia(inicioSemana(ms));
}

/** 0 = lunes … 6 = domingo. */
export function diaSemana(ms: number = Date.now()): number {
  return (new Date(ms).getDay() + 6) % 7;
}

export function esFinDeSemana(ms: number = Date.now()): boolean {
  return diaSemana(ms) >= 5;
}

export const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const;
export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;
export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;

/** "lunes, 8 de diciembre". */
export function fechaLarga(ms: number = Date.now()): string {
  const f = new Date(ms);
  return `${DIAS[diaSemana(ms)]}, ${f.getDate()} de ${MESES[f.getMonth()]}`;
}

/** "8 dic 2026". */
export function fechaCorta(ms: number): string {
  const f = new Date(ms);
  return `${f.getDate()} ${MESES_CORTOS[f.getMonth()]} ${f.getFullYear()}`;
}

/** "8 dic". */
export function fechaMuyCorta(ms: number): string {
  const f = new Date(ms);
  return `${f.getDate()} ${MESES_CORTOS[f.getMonth()]}`;
}

/** "8 dic 2026, 18:42". */
export function fechaHora(ms: number): string {
  const f = new Date(ms);
  return `${fechaCorta(ms)}, ${dos(f.getHours())}:${dos(f.getMinutes())}`;
}

/** "diciembre de 2026". */
export function mesLargo(clave: string): string {
  const [a, m] = clave.split('-');
  return `${MESES[parseInt(m ?? '1', 10) - 1]} de ${a}`;
}

/** Saludo según la hora local. */
export function saludo(ms: number = Date.now()): string {
  const h = new Date(ms).getHours();
  if (h >= 6 && h < 13) return 'Buenos días';
  if (h >= 13 && h < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

/** "hace 3 días", "ayer", "hoy"… */
export function haceCuanto(ms: number, ahora: number = Date.now()): string {
  const d = diasEntre(ms, ahora);
  if (d <= 0) {
    const min = Math.floor((ahora - ms) / 60000);
    if (min < 1) return 'ahora mismo';
    if (min < 60) return `hace ${min} min`;
    return 'hoy';
  }
  if (d === 1) return 'ayer';
  if (d < 7) return `hace ${d} días`;
  if (d < 31) {
    const s = Math.floor(d / 7);
    return s === 1 ? 'hace 1 semana' : `hace ${s} semanas`;
  }
  if (d < 365) {
    const m = Math.floor(d / 30);
    return m === 1 ? 'hace 1 mes' : `hace ${m} meses`;
  }
  const a = Math.floor(d / 365);
  return a === 1 ? 'hace 1 año' : `hace ${a} años`;
}

/** Duración "12 min" / "1 h 05 min" a partir de segundos. */
export function duracionTexto(segundos: number): string {
  const min = Math.round(segundos / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${dos(min % 60)} min`;
}

/** Reloj "m:ss". */
export function reloj(segundos: number): string {
  const s = Math.max(0, Math.ceil(segundos));
  return `${Math.floor(s / 60)}:${dos(s % 60)}`;
}

/** Franja horaria de un instante (para "mejor hora del día"). */
export type Franja = 'madrugada' | 'manana' | 'mediodia' | 'tarde' | 'noche';

export const NOMBRE_FRANJA: Record<Franja, string> = {
  madrugada: 'De madrugada (0-6 h)',
  manana: 'Por la mañana (6-12 h)',
  mediodia: 'A mediodía (12-16 h)',
  tarde: 'Por la tarde (16-21 h)',
  noche: 'Por la noche (21-24 h)',
};

/** Hora local (0-23) teniendo en cuenta el desfase guardado con la partida. */
export function horaLocal(ms: number, desfaseMin?: number): number {
  if (desfaseMin === undefined) return new Date(ms).getHours();
  // desfaseMin es el valor de getTimezoneOffset() en el momento de jugar (UTC − local).
  const local = new Date(ms - desfaseMin * 60000);
  return local.getUTCHours();
}

export function franjaDeHora(h: number): Franja {
  if (h < 6) return 'madrugada';
  if (h < 12) return 'manana';
  if (h < 16) return 'mediodia';
  if (h < 21) return 'tarde';
  return 'noche';
}
