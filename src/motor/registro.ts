/**
 * Convierte lo ocurrido en una partida en el `RegistroPartida` que se guarda en el diario.
 * Código puro (sin DOM ni PixiJS): aquí vive la regla de qué nivel, cuántas estrellas y qué
 * índice de rendimiento corresponde a cada partida.
 */
import type { InfoDispositivo, RegistroPartida } from '../datos/esquema';
import { ajustePorPartida, nivelDeArranque } from '../nucleo/escalera';
import { limitar, redondear } from '../nucleo/estadistica';
import { nuevoId } from '../nucleo/ids';
import { calcularEstrellas, indiceDeNivel, nivelEfectivo } from '../nucleo/puntuacion';
import { NIVEL_MAX, NIVEL_MIN } from '../nucleo/tipos';
import type { Marcador } from './marcador';
import type { OpcionesPartida, ResultadoJuego } from './tipos';

/** Con menos ensayos que estos no hay base para mover el nivel ni dar estrellas. */
export const ENSAYOS_MINIMOS = 4;

/** Velocidad que se supone a un juego que no mide tiempos de respuesta. */
const VELOCIDAD_NEUTRA = 0.6;

export interface DatosRegistro {
  juego: string;
  adaptacion: 'ensayo' | 'partida';
  opciones: OpcionesPartida;
  marcador: Marcador;
  propio: ResultadoJuego;
  /** Inicio de la partida (ms desde 1970). */
  inicio: number;
  /** Segundos jugados (sin pausas). */
  duracion: number;
  dispositivo: InfoDispositivo;
  ambiente: string;
  musica: string;
  semilla: number;
  pausasLargas: number;
  /** Versión de la app. */
  version: string;
  /** Identificador (por defecto, uno nuevo). */
  id?: string;
}

export function construirRegistro(d: DatosRegistro): RegistroPartida {
  const m = d.marcador;
  const o = d.opciones;
  const adaptativo = o.modo === 'adaptativo' || o.modo === 'evaluacion';
  const precision = m.precision;
  const nivel = m.nivelInicial;
  const suficientes = m.ensayos >= ENSAYOS_MINIMOS;

  let nivelFinal: number;
  let nivelSiguiente: number | undefined;
  let efectivo: number;

  if (adaptativo && m.escalera) {
    // Escalera por ensayo: su estimación es el nivel del jugador en esta partida.
    nivelFinal = suficientes ? m.escalera.estimacion() : nivel;
    efectivo = nivelEfectivo(true, nivel, nivelFinal, precision);
    if (suficientes) nivelSiguiente = nivelDeArranque(nivelFinal);
  } else if (adaptativo) {
    // Adaptación por partida: el nivel jugado, corregido por la precisión.
    nivelFinal = nivelEfectivo(false, nivel, 0, precision);
    efectivo = nivelFinal;
    if (suficientes) nivelSiguiente = limitar(nivel + ajustePorPartida(precision), NIVEL_MIN, NIVEL_MAX);
  } else {
    nivelFinal = nivelEfectivo(false, nivel, 0, precision);
    efectivo = nivelFinal;
  }
  // Zen y contrarreloj cambian las condiciones: no mueven el nivel guardado.
  if (o.variante !== 'normal' || o.conservarNivel) nivelSiguiente = undefined;

  const velocidad = d.propio.velocidad ?? m.velocidad() ?? VELOCIDAD_NEUTRA;
  const estrellas = o.variante === 'normal' && suficientes ? calcularEstrellas(precision, velocidad) : 0;
  const { tr, trEntrada } = m.resumenTR();

  const extra: Record<string, number> = {};
  if (d.propio.extra) {
    for (const [clave, valor] of Object.entries(d.propio.extra)) {
      if (typeof valor === 'number' && Number.isFinite(valor)) extra[clave] = redondear(valor, 3);
    }
  }
  extra.velocidad = redondear(velocidad, 3);

  const registro: RegistroPartida = {
    id: d.id ?? nuevoId(),
    fecha: d.inicio,
    desfase: new Date(d.inicio).getTimezoneOffset(),
    dispositivo: d.dispositivo,
    juego: d.juego,
    modo: o.modo,
    variante: o.variante,
    nivel: redondear(nivel, 2),
    nivelFinal: redondear(nivelFinal, 2),
    puntuacion: Math.round(m.puntos),
    precision: redondear(precision, 4),
    estrellas,
    indice: m.ensayos === 0 ? 0 : indiceDeNivel(efectivo),
    tr,
    trEntrada,
    entrada: m.entradaPrincipal(),
    ensayos: m.ensayos,
    aciertos: m.aciertos,
    errores: m.errores,
    omisiones: m.omisiones,
    comisiones: m.comisiones,
    anticipadas: m.anticipadas,
    pausasLargas: d.pausasLargas,
    rachaMax: m.rachaMax,
    duracion: redondear(d.duracion, 1),
    ambiente: d.ambiente,
    musica: d.musica,
    semilla: d.semilla,
    extra,
    app: d.version,
  };
  if (o.modo === 'fijo' && o.dificultad) registro.dificultad = o.dificultad;
  if (nivelSiguiente !== undefined) registro.nivelSiguiente = redondear(nivelSiguiente, 2);
  if (o.sesion) registro.sesion = o.sesion;
  return registro;
}
