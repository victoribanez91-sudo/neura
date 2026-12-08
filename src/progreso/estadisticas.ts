/**
 * Estadísticas del panel de progreso. Código puro: todo sale del diario de partidas y del
 * estado, y se recalcula al vuelo (no se guarda nada derivado).
 */
import type { EstadoApp, RegistroPartida } from '../datos/esquema';
import { media, mediana, regresionLineal } from '../nucleo/estadistica';
import { MS_DIA, claveDia, fechaDeClave, franjaDeHora, horaLocal, inicioSemana, sumarDias, type Franja } from '../nucleo/fechas';
import type { AreaId, TipoEntrada } from '../nucleo/tipos';
import { actividadPorDia, calcularRacha, diaDePartida, type DiaActividad, type Racha } from './actividad';
import { calcularIndices, type AreaDeJuego, type Indices } from './indices';
import { cuentaParaIndice } from './resultado';

// ───────────────────────────── Resumen ─────────────────────────────

export interface ResumenGeneral {
  partidas: number;
  /** Minutos de juego (sin pausas). */
  minutosJuego: number;
  /** Minutos de concentración (modo Enfoque y respiración). */
  minutosEnfoque: number;
  /** Sesiones guiadas completadas. */
  sesiones: number;
  diasActivos: number;
  racha: Racha;
}

export function resumenGeneral(estado: EstadoApp, partidas: readonly RegistroPartida[], hoy: string = claveDia()): ResumenGeneral {
  const dias = actividadPorDia(partidas, estado.enfoque);
  let segundos = 0;
  for (const p of partidas) segundos += p.duracion;
  let enfoque = 0;
  for (const s of estado.enfoque) enfoque += s.minutos;
  return {
    partidas: partidas.length,
    minutosJuego: Math.round(segundos / 60),
    minutosEnfoque: Math.round(enfoque),
    sesiones: estado.sesiones.filter((s) => s.completada).length,
    diasActivos: dias.size,
    racha: calcularRacha(dias, hoy),
  };
}

// ───────────────────────────── Evolución por juego ─────────────────────────────

export interface PuntoEvolucion {
  fecha: number;
  indice: number;
  nivel: number;
  puntuacion: number;
}

export type Tendencia = 'subiendo' | 'estable' | 'bajando' | 'pocos-datos';

export interface Evolucion {
  puntos: PuntoEvolucion[];
  /** Puntos de índice que gana (o pierde) por partida, según la recta de regresión. */
  pendiente: number;
  tendencia: Tendencia;
}

/** Evolución de un juego: sus últimas partidas clásicas y la tendencia. */
export function evolucionDeJuego(partidas: readonly RegistroPartida[], juego: string, maximo = 40): Evolucion {
  const lista = partidas
    .filter((p) => p.juego === juego && cuentaParaIndice(p))
    .sort((a, b) => a.fecha - b.fecha)
    .slice(-maximo);
  const puntos = lista.map((p) => ({ fecha: p.fecha, indice: p.indice, nivel: p.nivelFinal, puntuacion: p.puntuacion }));
  if (puntos.length < 4) return { puntos, pendiente: 0, tendencia: 'pocos-datos' };
  const xs = puntos.map((_, i) => i);
  const ys = puntos.map((p) => p.indice);
  const { pendiente } = regresionLineal(xs, ys);
  // Se considera tendencia un cambio de más del 5 % de la media a lo largo de la serie.
  const cambio = pendiente * (puntos.length - 1);
  const umbral = Math.max(10, media(ys) * 0.05);
  const tendencia: Tendencia = cambio > umbral ? 'subiendo' : cambio < -umbral ? 'bajando' : 'estable';
  return { puntos, pendiente, tendencia };
}

// ───────────────────────────── Reflejos ─────────────────────────────

export interface PuntoReflejos {
  dia: string;
  fecha: number;
  /** Mediana del tiempo de reacción de ese día (ms). */
  ms: number;
  entrada: TipoEntrada;
  partidas: number;
}

/**
 * Serie del tiempo de reacción simple (juego Rayo, incluido el medidor diario): un punto por
 * día y por tipo de entrada, porque el dedo, el ratón y el teclado no son comparables.
 */
export function serieReflejos(partidas: readonly RegistroPartida[], juego = 'rayo'): PuntoReflejos[] {
  const grupos = new Map<string, { dia: string; fecha: number; entrada: TipoEntrada; valores: number[] }>();
  for (const p of partidas) {
    if (p.juego !== juego || !p.tr || p.tr.n < 3 || p.variante === 'zen') continue;
    const dia = diaDePartida(p);
    const clave = `${dia}|${p.entrada}`;
    let g = grupos.get(clave);
    if (!g) {
      g = { dia, fecha: fechaDeClave(dia), entrada: p.entrada, valores: [] };
      grupos.set(clave, g);
    }
    g.valores.push(p.trEntrada[p.entrada]?.mediana ?? p.tr.mediana);
  }
  return Array.from(grupos.values())
    .map((g) => ({ dia: g.dia, fecha: g.fecha, ms: Math.round(mediana(g.valores)), entrada: g.entrada, partidas: g.valores.length }))
    .sort((a, b) => a.fecha - b.fecha);
}

// ───────────────────────────── Mapa de calor ─────────────────────────────

export interface CeldaCalor {
  dia: string;
  /** Minutos de actividad (juego + enfoque). */
  minutos: number;
  /** 0 = nada … 4 = mucho. */
  nivel: 0 | 1 | 2 | 3 | 4;
  /** El día aún no ha llegado. */
  futuro: boolean;
}

/** Mapa de calor por semanas (columnas) y días de lunes a domingo (filas), hasta la semana de hoy. */
export function mapaDeCalor(dias: ReadonlyMap<string, DiaActividad>, semanas: number, hoy: string = claveDia()): CeldaCalor[][] {
  const lunes = claveDia(inicioSemana(fechaDeClave(hoy)));
  const primera = sumarDias(lunes, -7 * (semanas - 1));
  const columnas: CeldaCalor[][] = [];
  for (let s = 0; s < semanas; s++) {
    const columna: CeldaCalor[] = [];
    for (let d = 0; d < 7; d++) {
      const dia = sumarDias(primera, s * 7 + d);
      const a = dias.get(dia);
      const minutos = a ? Math.round(a.segundos / 60 + a.minutosEnfoque) : 0;
      const nivel = minutos <= 0 ? (a && a.partidas > 0 ? 1 : 0) : minutos < 5 ? 1 : minutos < 12 ? 2 : minutos < 25 ? 3 : 4;
      columna.push({ dia, minutos, nivel, futuro: dia > hoy });
    }
    columnas.push(columna);
  }
  return columnas;
}

// ───────────────────────────── Mejor hora y mejor ambiente ─────────────────────────────

export interface Comparativa<T extends string> {
  clave: T;
  partidas: number;
  /** Rendimiento relativo frente a la media propia, en % (positivo = mejor que la media). */
  relativo: number;
}

export interface ResultadoComparativa<T extends string> {
  grupos: Comparativa<T>[];
  /** El mejor grupo con datos suficientes (null si no hay). */
  mejor: T | null;
  /** Hay datos bastantes y una diferencia apreciable como para tomársela en serio. */
  fiable: boolean;
}

const MIN_POR_GRUPO = 6;
const MIN_TOTAL = 30;
/** Partidas vecinas (a cada lado) que sirven de referencia a cada partida. */
const VECINAS = 4;
const MIN_VECINAS = 3;

/**
 * Compara el rendimiento por grupos (franja horaria, ambiente…). El resultado dice «cuando
 * X, rindes un tanto por ciento mejor de lo que sueles».
 *
 * Cada partida se mide frente a las partidas del MISMO juego cercanas en el tiempo (los
 * juegos tienen escalas distintas, y además se mejora con los meses). Si se comparase con
 * la media de siempre, quien empezó jugando de noche y ahora juega por la mañana vería que
 * «rinde mejor por la mañana» solo porque ha mejorado.
 */
function comparar<T extends string>(partidas: readonly RegistroPartida[], grupoDe: (p: RegistroPartida) => T | null): ResultadoComparativa<T> {
  const porJuego = new Map<string, RegistroPartida[]>();
  for (const p of partidas) {
    if (!cuentaParaIndice(p) || p.indice <= 0) continue;
    const lista = porJuego.get(p.juego) ?? [];
    lista.push(p);
    porJuego.set(p.juego, lista);
  }

  const suma = new Map<T, number>();
  const cuenta = new Map<T, number>();
  let total = 0;
  for (const lista of porJuego.values()) {
    if (lista.length <= MIN_VECINAS) continue;
    lista.sort((a, b) => a.fecha - b.fecha);
    for (let i = 0; i < lista.length; i++) {
      const grupo = grupoDe(lista[i]!);
      if (grupo === null) continue;
      let base = 0;
      let n = 0;
      const fin = Math.min(lista.length - 1, i + VECINAS);
      for (let k = Math.max(0, i - VECINAS); k <= fin; k++) {
        if (k === i) continue;
        base += lista[k]!.indice;
        n++;
      }
      if (n < MIN_VECINAS || base <= 0) continue;
      suma.set(grupo, (suma.get(grupo) ?? 0) + (lista[i]!.indice / (base / n) - 1));
      cuenta.set(grupo, (cuenta.get(grupo) ?? 0) + 1);
      total++;
    }
  }
  const grupos: Comparativa<T>[] = [];
  for (const [clave, n] of cuenta) {
    if (n < MIN_POR_GRUPO) continue;
    grupos.push({ clave, partidas: n, relativo: Math.round(((suma.get(clave) ?? 0) / n) * 1000) / 10 });
  }
  grupos.sort((a, b) => b.relativo - a.relativo);
  const mejor = grupos.length >= 2 ? grupos[0]!.clave : null;
  const fiable = mejor !== null && total >= MIN_TOTAL && grupos[0]!.relativo - grupos[grupos.length - 1]!.relativo >= 3;
  return { grupos, mejor, fiable };
}

export function rendimientoPorFranja(partidas: readonly RegistroPartida[]): ResultadoComparativa<Franja> {
  return comparar(partidas, (p) => franjaDeHora(horaLocal(p.fecha, p.desfase)));
}

export function rendimientoPorAmbiente(partidas: readonly RegistroPartida[]): ResultadoComparativa<string> {
  return comparar(partidas, (p) => p.ambiente || 'silencio');
}

// ───────────────────────────── Informe mensual ─────────────────────────────

export interface InformeMensual {
  /** Clave del mes: 'AAAA-MM'. */
  mes: string;
  partidas: number;
  minutosJuego: number;
  minutosEnfoque: number;
  diasActivos: number;
  sesiones: number;
  /** Racha más larga dentro del mes. */
  rachaMax: number;
  indicesInicio: Indices;
  indicesFin: Indices;
  /** Áreas ordenadas por cambio de índice en el mes (solo las que tienen dato al inicio y al final). */
  cambios: Array<{ area: AreaId; antes: number; despues: number; cambio: number }>;
  /** Juegos más jugados del mes. */
  masJugados: Array<{ juego: string; partidas: number }>;
  /** Mejores puntuaciones personales conseguidas en el mes. */
  records: Array<{ juego: string; puntuacion: number; fecha: number }>;
  /** Mediana del tiempo de reacción simple del mes (ms), si hay datos. */
  reaccion: number | null;
  /** Logros desbloqueados en el mes (ids). */
  logros: string[];
}

/** Inicio (medianoche local del día 1) de un mes 'AAAA-MM' y del mes siguiente. */
export function limitesDeMes(mes: string): { inicio: number; fin: number } {
  const [a, m] = mes.split('-').map((x) => parseInt(x, 10));
  const anio = a ?? 1970;
  const indice = (m ?? 1) - 1;
  return { inicio: new Date(anio, indice, 1).getTime(), fin: new Date(anio, indice + 1, 1).getTime() };
}

export function informeMensual(
  estado: EstadoApp,
  partidas: readonly RegistroPartida[],
  mes: string,
  areaDeJuego: AreaDeJuego,
): InformeMensual {
  const { inicio, fin } = limitesDeMes(mes);
  const delMes = partidas.filter((p) => p.fecha >= inicio && p.fecha < fin);
  const enfoqueMes = estado.enfoque.filter((s) => s.fecha >= inicio && s.fecha < fin);
  const dias = actividadPorDia(delMes, enfoqueMes);

  // Racha más larga dentro del mes.
  const claves = Array.from(dias.keys()).sort();
  let rachaMax = 0;
  let corrida = 0;
  let anterior = '';
  for (const c of claves) {
    corrida = anterior !== '' && sumarDias(anterior, 1) === c ? corrida + 1 : 1;
    if (corrida > rachaMax) rachaMax = corrida;
    anterior = c;
  }

  const indicesInicio = calcularIndices(partidas, areaDeJuego, inicio - 1);
  const indicesFin = calcularIndices(partidas, areaDeJuego, fin - 1);
  const cambios: InformeMensual['cambios'] = [];
  for (const area of Object.keys(indicesFin.areas) as AreaId[]) {
    const antes = indicesInicio.areas[area];
    const despues = indicesFin.areas[area];
    if (antes !== null && despues !== null) cambios.push({ area, antes, despues, cambio: despues - antes });
  }
  cambios.sort((a, b) => b.cambio - a.cambio);

  const cuenta = new Map<string, number>();
  for (const p of delMes) cuenta.set(p.juego, (cuenta.get(p.juego) ?? 0) + 1);
  const masJugados = Array.from(cuenta, ([juego, n]) => ({ juego, partidas: n }))
    .sort((a, b) => b.partidas - a.partidas)
    .slice(0, 5);

  // Récords del mes: partidas clásicas que superaron todo lo anterior de su juego.
  const mejorPrevio = new Map<string, number>();
  const records = new Map<string, { juego: string; puntuacion: number; fecha: number }>();
  for (const p of partidas.slice().sort((a, b) => a.fecha - b.fecha)) {
    if (p.variante !== 'normal' || p.modo === 'medidor' || p.fecha >= fin) continue;
    const previo = mejorPrevio.get(p.juego);
    if (previo === undefined || p.puntuacion > previo) {
      mejorPrevio.set(p.juego, p.puntuacion);
      // La primera partida de un juego no es un «récord»: aún no había nada que batir.
      if (previo !== undefined && p.fecha >= inicio) records.set(p.juego, { juego: p.juego, puntuacion: p.puntuacion, fecha: p.fecha });
    }
  }

  const reacciones = delMes.filter((p) => p.juego === 'rayo' && p.tr && p.tr.n >= 3).map((p) => p.tr!.mediana);
  let segundos = 0;
  for (const p of delMes) segundos += p.duracion;
  let minutosEnfoque = 0;
  for (const s of enfoqueMes) minutosEnfoque += s.minutos;

  return {
    mes,
    partidas: delMes.length,
    minutosJuego: Math.round(segundos / 60),
    minutosEnfoque: Math.round(minutosEnfoque),
    diasActivos: dias.size,
    sesiones: estado.sesiones.filter((s) => s.completada && s.fecha >= inicio && s.fecha < fin).length,
    rachaMax,
    indicesInicio,
    indicesFin,
    cambios,
    masJugados,
    records: Array.from(records.values()).sort((a, b) => b.fecha - a.fecha),
    reaccion: reacciones.length > 0 ? Math.round(mediana(reacciones)) : null,
    logros: Object.entries(estado.logros)
      .filter(([, fecha]) => fecha >= inicio && fecha < fin)
      .map(([id]) => id),
  };
}

/** Meses ('AAAA-MM') en los que hay actividad, del más reciente al más antiguo. */
export function mesesConActividad(estado: EstadoApp, partidas: readonly RegistroPartida[]): string[] {
  const meses = new Set<string>();
  for (const p of partidas) meses.add(diaDePartida(p).slice(0, 7));
  for (const s of estado.enfoque) meses.add(claveDia(s.fecha).slice(0, 7));
  return Array.from(meses).sort().reverse();
}

/** Índices de hace `dias` días (para el radar «hace un mes frente a ahora»). */
export function indicesDeHace(partidas: readonly RegistroPartida[], areaDeJuego: AreaDeJuego, dias: number, ahora: number = Date.now()): Indices {
  return calcularIndices(partidas, areaDeJuego, ahora - dias * MS_DIA);
}
