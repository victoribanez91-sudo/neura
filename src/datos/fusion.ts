/**
 * Fusión de dos historiales (este dispositivo + un archivo importado).
 *
 * Principios:
 *  - Nunca se pierde nada: partidas, sesiones, evaluaciones y sesiones de enfoque se UNEN
 *    por identificador (lo que ya existe no se duplica).
 *  - Nunca gana un dato antiguo a uno más nuevo: el nivel adaptativo de cada juego sale de
 *    la partida más reciente; los logros conservan su fecha más antigua de desbloqueo.
 *  - Los ajustes son de cada dispositivo: por defecto se conservan los locales, y solo se
 *    sustituyen si el usuario lo pide de forma expresa.
 */
import { reconstruirProgreso, unirPartidas } from './derivados';
import type { EstadoApp, Instantanea, SesionEntrenamiento } from './esquema';

export interface ResumenFusion {
  /** Partidas del archivo que aquí no estaban. */
  partidasNuevas: number;
  /** Partidas del archivo que ya estaban (no se duplican). */
  partidasRepetidas: number;
  sesionesNuevas: number;
  enfoqueNuevo: number;
  evaluacionesNuevas: number;
  logrosNuevos: number;
  /** Los ajustes del archivo, comparados con los de este dispositivo. */
  ajustes: 'mas-nuevos' | 'mas-antiguos' | 'iguales';
  /** Fecha de la última partida de cada lado (0 si no hay). */
  ultimaLocal: number;
  ultimaImportada: number;
  /** Partidas que tendrá el historial después de fusionar. */
  totalTrasFusion: number;
}

export interface OpcionesFusion {
  ajustes: 'conservar' | 'importar';
}

function ultimaFecha(lista: readonly { fecha: number }[]): number {
  let m = 0;
  for (const x of lista) if (x.fecha > m) m = x.fecha;
  return m;
}

function contarNuevos<T extends { id: string }>(local: readonly T[], importada: readonly T[]): number {
  const ids = new Set(local.map((x) => x.id));
  let n = 0;
  for (const x of importada) if (!ids.has(x.id)) n++;
  return n;
}

/** Calcula, sin modificar nada, qué pasaría al fusionar. */
export function analizarFusion(local: Instantanea, importada: Instantanea): ResumenFusion {
  const ids = new Set(local.partidas.map((p) => p.id));
  let nuevas = 0;
  let repetidas = 0;
  const vistos = new Set<string>();
  for (const p of importada.partidas) {
    if (vistos.has(p.id)) continue;
    vistos.add(p.id);
    if (ids.has(p.id)) repetidas++;
    else nuevas++;
  }
  let logrosNuevos = 0;
  for (const id of Object.keys(importada.estado.logros)) if (!(id in local.estado.logros)) logrosNuevos++;

  const aLocal = local.estado.ajustes.actualizado;
  const aImp = importada.estado.ajustes.actualizado;
  return {
    partidasNuevas: nuevas,
    partidasRepetidas: repetidas,
    sesionesNuevas: contarNuevos(local.estado.sesiones, importada.estado.sesiones),
    enfoqueNuevo: contarNuevos(local.estado.enfoque, importada.estado.enfoque),
    evaluacionesNuevas: contarNuevos(local.estado.evaluaciones, importada.estado.evaluaciones),
    logrosNuevos,
    ajustes: aImp > aLocal ? 'mas-nuevos' : aImp < aLocal ? 'mas-antiguos' : 'iguales',
    ultimaLocal: ultimaFecha(local.partidas),
    ultimaImportada: ultimaFecha(importada.partidas),
    totalTrasFusion: local.partidas.length + nuevas,
  };
}

function pasosHechos(s: SesionEntrenamiento): number {
  let n = 0;
  for (const p of s.pasos) if (p.hecho) n++;
  return n;
}

/** De dos versiones de la misma sesión, la que tiene más avance. */
function sesionMasAvanzada(a: SesionEntrenamiento, b: SesionEntrenamiento): SesionEntrenamiento {
  if (a.completada !== b.completada) return a.completada ? a : b;
  const ha = pasosHechos(a);
  const hb = pasosHechos(b);
  if (ha !== hb) return ha > hb ? a : b;
  return (a.fin ?? 0) >= (b.fin ?? 0) ? a : b;
}

function unirPorId<T extends { id: string; fecha: number }>(
  local: readonly T[],
  importada: readonly T[],
  elegir?: (a: T, b: T) => T,
): T[] {
  const mapa = new Map<string, T>();
  for (const x of local) mapa.set(x.id, x);
  for (const x of importada) {
    const ya = mapa.get(x.id);
    if (!ya) mapa.set(x.id, x);
    else if (elegir) mapa.set(x.id, elegir(ya, x));
  }
  return Array.from(mapa.values()).sort((a, b) => a.fecha - b.fecha);
}

function clonar<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

/** Devuelve la instantánea fusionada (no modifica las de entrada). */
export function fusionar(
  local: Instantanea,
  importada: Instantanea,
  opciones: OpcionesFusion,
  ahora: number = Date.now(),
): Instantanea {
  const partidas = unirPartidas(local.partidas, importada.partidas);
  const estado: EstadoApp = clonar(local.estado);
  const imp = importada.estado;

  // Progreso por juego: se reconstruye del diario unido. Como base "previa" se pasan los
  // dos progresos, de modo que los niveles calibrados más recientes de cualquiera de los
  // dos lados se respetan (la fecha del dato de nivel decide).
  const previo = reconstruirProgreso([], estado.juegos);
  for (const id of Object.keys(imp.juegos)) {
    const p = imp.juegos[id]!;
    const mio = previo[id];
    if (!mio) previo[id] = clonar(p);
    else {
      if (p.tutorialVisto) mio.tutorialVisto = true;
      if (p.fechaNivel > mio.fechaNivel) {
        mio.nivelAdaptativo = p.nivelAdaptativo;
        mio.fechaNivel = p.fechaNivel;
      }
    }
  }
  estado.juegos = reconstruirProgreso(partidas, previo);

  estado.sesiones = unirPorId(estado.sesiones, imp.sesiones, sesionMasAvanzada);
  estado.enfoque = unirPorId(estado.enfoque, imp.enfoque);
  estado.evaluaciones = unirPorId(estado.evaluaciones, imp.evaluaciones);

  // Evaluación neuropsicológica: se unen las evaluaciones y las referencias externas; del
  // perfil solo se toma lo que aquí falte. (Una copia antigua puede no traer este bloque.)
  const neuroImp = imp.neuro as EstadoApp['neuro'] | undefined;
  if (neuroImp) {
    estado.neuro.evaluaciones = unirPorId(estado.neuro.evaluaciones, neuroImp.evaluaciones ?? []);
    estado.neuro.referencias = unirPorId(estado.neuro.referencias, neuroImp.referencias ?? []);
    estado.neuro.perfil.nacimiento ??= neuroImp.perfil?.nacimiento ?? null;
    estado.neuro.perfil.estudios ??= neuroImp.perfil?.estudios ?? null;
  }

  // La sesión a medias es cosa de este dispositivo; si al fusionar resulta que ya está
  // completada (se terminó en el otro), deja de estar "en curso".
  if (estado.sesionEnCurso) {
    const s = estado.sesiones.find((x) => x.id === estado.sesionEnCurso);
    if (!s || s.completada) estado.sesionEnCurso = null;
  }

  // Logros y retos: unión, conservando la fecha más antigua.
  for (const id of Object.keys(imp.logros)) {
    const f = imp.logros[id]!;
    const mia = estado.logros[id];
    estado.logros[id] = mia === undefined ? f : Math.min(mia, f);
  }
  for (const id of Object.keys(imp.retos.completados)) {
    const f = imp.retos.completados[id]!;
    const mia = estado.retos.completados[id];
    estado.retos.completados[id] = mia === undefined ? f : Math.min(mia, f);
  }

  // Plan de entrenamiento: manda el ciclo más avanzado (y, a igualdad, el que empezó antes).
  const planImp = imp.plan;
  if (
    planImp.inicioCiclo !== null &&
    (estado.plan.inicioCiclo === null ||
      planImp.ciclo > estado.plan.ciclo ||
      (planImp.ciclo === estado.plan.ciclo && planImp.inicioCiclo < estado.plan.inicioCiclo))
  ) {
    estado.plan = clonar(planImp);
  }

  if (opciones.ajustes === 'importar') {
    estado.ajustes = clonar(imp.ajustes);
    estado.ajustes.actualizado = ahora;
  }

  if (imp.creado < estado.creado) estado.creado = imp.creado;
  if (imp.perfil.bienvenidaVista) estado.perfil.bienvenidaVista = true;
  estado.actualizado = ahora;
  return { estado, partidas };
}
