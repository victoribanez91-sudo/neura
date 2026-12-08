/**
 * Índices de rendimiento. Código puro.
 *
 * Cada partida tiene un índice de 0 a 1000 (20 puntos por «nivel efectivo»: el nivel al que
 * el jugador rinde en torno al 80 % de aciertos). A partir de ahí:
 *  - índice de un juego  = media de sus últimas partidas, dando más peso a las recientes;
 *  - índice de un área   = media de los índices de sus juegos, pesando más los más jugados;
 *  - índice global       = media de las áreas con datos.
 *
 * Los índices comparan a cada persona CONSIGO MISMA a lo largo del tiempo. No son una
 * puntuación de capacidad ni permiten compararse con otras personas.
 */
import type { RegistroPartida } from '../datos/esquema';
import { AREAS } from '../nucleo/areas';
import { mediaReciente } from '../nucleo/estadistica';
import type { AreaId } from '../nucleo/tipos';
import { cuentaParaIndice } from './resultado';

/** Partidas recientes de un juego que entran en su índice. */
const VENTANA = 6;

/** Devuelve el área de un juego (o undefined si el juego ya no existe en el catálogo). */
export type AreaDeJuego = (juego: string) => AreaId | undefined;

export interface IndiceJuego {
  juego: string;
  indice: number;
  /** Partidas que cuentan (en total, no solo las de la ventana). */
  partidas: number;
  /** Fecha de la última partida que cuenta. */
  ultima: number;
}

export interface Indices {
  juegos: Map<string, IndiceJuego>;
  areas: Record<AreaId, number | null>;
  /** Media de las áreas con datos (null si no hay ninguna). */
  global: number | null;
  /** Cuántas de las 8 áreas tienen datos. */
  cobertura: number;
}

/** Índice de cada juego con las partidas anteriores a `hasta` (por defecto, todas). */
export function indicesDeJuegos(partidas: readonly RegistroPartida[], hasta: number = Infinity): Map<string, IndiceJuego> {
  const porJuego = new Map<string, RegistroPartida[]>();
  for (const p of partidas) {
    if (p.fecha > hasta || !cuentaParaIndice(p)) continue;
    let lista = porJuego.get(p.juego);
    if (!lista) {
      lista = [];
      porJuego.set(p.juego, lista);
    }
    lista.push(p);
  }
  const salida = new Map<string, IndiceJuego>();
  for (const [juego, lista] of porJuego) {
    lista.sort((a, b) => a.fecha - b.fecha);
    const recientes = lista.slice(-VENTANA).map((p) => p.indice);
    salida.set(juego, {
      juego,
      indice: Math.round(mediaReciente(recientes, 0.4)),
      partidas: lista.length,
      ultima: lista[lista.length - 1]!.fecha,
    });
  }
  return salida;
}

/** Índices por juego, por área y global. */
export function calcularIndices(
  partidas: readonly RegistroPartida[],
  areaDeJuego: AreaDeJuego,
  hasta: number = Infinity,
): Indices {
  const juegos = indicesDeJuegos(partidas, hasta);
  const suma: Record<string, number> = {};
  const peso: Record<string, number> = {};
  for (const j of juegos.values()) {
    const area = areaDeJuego(j.juego);
    if (!area) continue;
    // Un juego con una sola partida pesa menos que uno con varias (hasta 4).
    const w = Math.min(j.partidas, 4);
    suma[area] = (suma[area] ?? 0) + j.indice * w;
    peso[area] = (peso[area] ?? 0) + w;
  }
  const areas = {} as Record<AreaId, number | null>;
  let total = 0;
  let cobertura = 0;
  for (const a of AREAS) {
    const w = peso[a] ?? 0;
    if (w > 0) {
      const valor = Math.round((suma[a] ?? 0) / w);
      areas[a] = valor;
      total += valor;
      cobertura++;
    } else {
      areas[a] = null;
    }
  }
  return { juegos, areas, global: cobertura > 0 ? Math.round(total / cobertura) : null, cobertura };
}

/** Nivel (1-50) que corresponde a un índice. */
export function nivelDeIndice(indice: number): number {
  return Math.max(1, Math.min(50, indice / 20));
}

/**
 * Nivel con el que empezar un juego que aún no se ha jugado: algo por debajo del nivel que
 * el jugador ha demostrado en esa área (cada juego tiene su propia escala, así que es solo
 * un punto de partida prudente; la escalera lo corrige enseguida).
 */
export function nivelSugerido(juego: string, indices: Indices, areaDeJuego: AreaDeJuego): number {
  const propio = indices.juegos.get(juego);
  if (propio) return nivelDeIndice(propio.indice);
  const area = areaDeJuego(juego);
  const indiceArea = area ? indices.areas[area] : null;
  if (indiceArea === null || indiceArea === undefined) return 1;
  return Math.max(1, Math.round(nivelDeIndice(indiceArea) * 0.6));
}
