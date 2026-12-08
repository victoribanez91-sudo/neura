/**
 * Actividad por día: qué días se ha entrenado, cuánto, y la racha de días seguidos.
 * Código puro.
 */
import type { RegistroPartida, SesionEnfoque } from '../datos/esquema';
import { claveDia, sumarDias } from '../nucleo/fechas';

export interface DiaActividad {
  dia: string;
  partidas: number;
  /** Segundos de juego. */
  segundos: number;
  /** Minutos de concentración (modo Enfoque) y de respiración. */
  minutosEnfoque: number;
}

function dos(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

/**
 * Día local en el que se jugó una partida, según el huso horario que tenía el dispositivo en
 * ese momento (así una partida jugada de viaje cuenta en el día en que de verdad se jugó).
 */
export function diaDePartida(p: Pick<RegistroPartida, 'fecha' | 'desfase'>): string {
  const local = new Date(p.fecha - p.desfase * 60000);
  return `${local.getUTCFullYear()}-${dos(local.getUTCMonth() + 1)}-${dos(local.getUTCDate())}`;
}

/** Agrupa partidas y sesiones de enfoque por día. */
export function actividadPorDia(
  partidas: readonly RegistroPartida[],
  enfoque: readonly SesionEnfoque[] = [],
): Map<string, DiaActividad> {
  const dias = new Map<string, DiaActividad>();
  const dia = (clave: string): DiaActividad => {
    let d = dias.get(clave);
    if (!d) {
      d = { dia: clave, partidas: 0, segundos: 0, minutosEnfoque: 0 };
      dias.set(clave, d);
    }
    return d;
  };
  for (const p of partidas) {
    const d = dia(diaDePartida(p));
    d.partidas++;
    d.segundos += p.duracion;
  }
  for (const s of enfoque) {
    if (s.minutos <= 0) continue;
    dia(claveDia(s.fecha)).minutosEnfoque += s.minutos;
  }
  return dias;
}

export interface Racha {
  /** Días seguidos hasta hoy (si hoy aún no se ha hecho nada, hasta ayer). */
  actual: number;
  /** La racha más larga de la historia. */
  mejor: number;
  /** Hoy ya cuenta. */
  hoyHecho: boolean;
}

/** Racha de días seguidos con actividad. */
export function calcularRacha(dias: ReadonlyMap<string, DiaActividad> | ReadonlySet<string>, hoy: string = claveDia()): Racha {
  const activo = (clave: string): boolean => dias.has(clave);
  const hoyHecho = activo(hoy);
  let actual = 0;
  let cursor = hoyHecho ? hoy : sumarDias(hoy, -1);
  while (activo(cursor)) {
    actual++;
    cursor = sumarDias(cursor, -1);
  }
  // Racha más larga: se recorren los días activos en orden.
  const claves = Array.from(dias.keys()).sort();
  let mejor = 0;
  let corrida = 0;
  let anterior = '';
  for (const c of claves) {
    corrida = anterior !== '' && sumarDias(anterior, 1) === c ? corrida + 1 : 1;
    if (corrida > mejor) mejor = corrida;
    anterior = c;
  }
  return { actual, mejor: Math.max(mejor, actual), hoyHecho };
}
