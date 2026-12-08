/**
 * Retos: uno por semana y uno especial cada fin de semana. Son deterministas (misma semana →
 * mismo reto, con la misma semilla de partida) y se ajustan al nivel de cada persona.
 * Código puro.
 */
import type { PasoSesion, RegistroPartida, SesionEntrenamiento } from '../datos/esquema';
import { Azar, hashTexto } from '../nucleo/azar';
import { MS_DIA, claveDia, claveSemana, diaSemana, inicioSemana } from '../nucleo/fechas';
import { nuevoId } from '../nucleo/ids';
import type { AreaId } from '../nucleo/tipos';
import { calcularIndices, nivelSugerido } from '../progreso/indices';
import type { JuegoPlan } from './planificador';

export interface Reto {
  /** Identificador estable: 'semana-2026-12-07' o 'finde-2026-12-12'. */
  id: string;
  tipo: 'semanal' | 'finde';
  titulo: string;
  descripcion: string;
  /** Qué hay que conseguir, en una frase. */
  objetivo: string;
  pasos: PasoSesion[];
  /** Momento en que caduca (ms). */
  hasta: number;
  /** Solo fin de semana: segundos totales que hay que aguantar. */
  segundos?: number;
}

/** Juegos con el tiempo inicial de contrarreloj (lo usa el reto de fin de semana). */
export interface JuegoReto extends JuegoPlan {
  inicioContrarreloj: number;
}

function ordenados<T extends JuegoPlan>(juegos: readonly T[]): T[] {
  return juegos.slice().sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** Reto de la semana: un juego, dos niveles por encima de lo habitual, misma partida toda la semana. */
export function retoSemanal(juegos: readonly JuegoReto[], partidas: readonly RegistroPartida[], ahora: number): Reto | null {
  if (juegos.length === 0) return null;
  const semana = claveSemana(ahora);
  const id = `semana-${semana}`;
  const azar = new Azar(hashTexto('reto|' + id));
  const juego = azar.elegir(ordenados(juegos));
  // El nivel se fija con lo que se sabía al empezar la semana, para que no cambie a mitad.
  const lunes = inicioSemana(ahora);
  const areaDeJuego = (j: string): AreaId | undefined => juegos.find((x) => x.id === j)?.area;
  const indices = calcularIndices(
    partidas.filter((p) => p.fecha < lunes),
    areaDeJuego,
  );
  const base = nivelSugerido(juego.id, indices, areaDeJuego);
  const nivel = Math.min(50, Math.max(3, Math.round(base) + 2));
  return {
    id,
    tipo: 'semanal',
    titulo: `Reto de la semana: ${juego.nombre}`,
    descripcion: `Nivel ${nivel}, un poco por encima de tu marca habitual. Es la misma partida toda la semana: puedes repetirla hasta que salga.`,
    objetivo: 'Consigue al menos 2 estrellas.',
    pasos: [{ tipo: 'juego', juego: juego.id, papel: 'prueba', variante: 'normal', nivel, semilla: hashTexto(id), hecho: false }],
    hasta: lunes + 7 * MS_DIA,
  };
}

/** Reto especial de fin de semana (sábado y domingo): tres juegos contrarreloj seguidos. */
export function retoFinde(juegos: readonly JuegoReto[], partidas: readonly RegistroPartida[], ahora: number): Reto | null {
  if (diaSemana(ahora) < 5 || juegos.length < 3) return null;
  const sabado = inicioSemana(ahora) + 5 * MS_DIA;
  const id = `finde-${claveDia(sabado)}`;
  const azar = new Azar(hashTexto('reto|' + id));
  // Tres juegos de tres áreas distintas.
  const porArea = new Map<AreaId, JuegoReto[]>();
  for (const j of ordenados(juegos)) {
    const lista = porArea.get(j.area) ?? [];
    lista.push(j);
    porArea.set(j.area, lista);
  }
  const areas = azar.barajar(Array.from(porArea.keys()));
  const elegidos: JuegoReto[] = [];
  for (const area of areas) {
    if (elegidos.length >= 3) break;
    elegidos.push(azar.elegir(porArea.get(area)!));
  }
  // Si no hay tres áreas, se completa con otros juegos.
  for (const j of azar.barajado(ordenados(juegos))) {
    if (elegidos.length >= 3) break;
    if (!elegidos.includes(j)) elegidos.push(j);
  }
  const areaDeJuego = (j: string): AreaId | undefined => juegos.find((x) => x.id === j)?.area;
  const indices = calcularIndices(
    partidas.filter((p) => p.fecha < sabado),
    areaDeJuego,
  );
  const segundos = Math.round((elegidos.reduce((s, j) => s + j.inicioContrarreloj, 0) * 1.5) / 5) * 5;
  return {
    id,
    tipo: 'finde',
    titulo: 'Especial de fin de semana: triple contrarreloj',
    descripcion: `${elegidos.map((j) => j.nombre).join(', ')}. En contrarreloj cada acierto suma tiempo y cada fallo lo resta.`,
    objetivo: `Aguanta ${segundos} segundos entre los tres juegos.`,
    pasos: elegidos.map((j, k) => ({
      tipo: 'juego' as const,
      juego: j.id,
      papel: 'prueba' as const,
      variante: 'contrarreloj' as const,
      nivel: Math.max(1, Math.round(nivelSugerido(j.id, indices, areaDeJuego)) - 1),
      semilla: hashTexto(`${id}|${k}`),
      hecho: false,
    })),
    hasta: sabado + 2 * MS_DIA,
    segundos,
  };
}

/** Crea la sesión con la que se juega un reto. */
export function crearSesionReto(reto: Reto, ciclo: number, ahora: number): SesionEntrenamiento {
  return {
    id: nuevoId(),
    fecha: ahora,
    dia: claveDia(ahora),
    tipo: 'reto',
    pasos: reto.pasos.map((p) => ({ ...p, hecho: false, partida: undefined })),
    motivo: reto.objetivo,
    completada: false,
    ciclo,
    semanaCiclo: 0,
    reto: reto.id,
  };
}

/** ¿Las partidas de la sesión cumplen el objetivo del reto? */
export function retoSuperado(reto: Reto, partidas: readonly RegistroPartida[]): boolean {
  if (partidas.length < reto.pasos.length) return false;
  if (reto.tipo === 'semanal') return partidas.some((p) => p.estrellas >= 2);
  const total = partidas.reduce((s, p) => s + p.duracion, 0);
  return total >= (reto.segundos ?? Infinity);
}
