/**
 * Puente entre la lógica pura del entrenamiento (src/entrenamiento) y los datos guardados:
 * crea sesiones, anota pasos (junto con la partida, en una sola escritura) y las cierra.
 */
import type { Almacen } from '../datos/almacen';
import type { EstadoApp, RegistroPartida, SesionEnfoque, SesionEntrenamiento } from '../datos/esquema';
import { actualizarPlan, empezarCiclo, situacionDelPlan, type SituacionPlan } from '../entrenamiento/ciclo';
import { crearEvaluacion, resumirEvaluacion } from '../entrenamiento/evaluacion';
import { crearSesion, planificarSesion, type PlanSesion } from '../entrenamiento/planificador';
import { crearSesionReto, retoFinde, retoSemanal, retoSuperado, type JuegoReto, type Reto } from '../entrenamiento/retos';
import { sesionDiariaDe, sesionRetomable } from '../entrenamiento/sesion';
import { JUEGOS, juegoPorId } from '../juegos/catalogo';
import { claveDia } from '../nucleo/fechas';
import { nuevoId } from '../nucleo/ids';
import type { AreaId } from '../nucleo/tipos';
import { actividadPorDia } from '../progreso/actividad';
import { calcularIndices, nivelSugerido, type Indices } from '../progreso/indices';

/** Sesiones guardadas como máximo (las más antiguas se van descartando; las partidas no). */
const MAX_SESIONES = 500;

/** El catálogo en la forma que necesitan el planificador y los retos. */
export function juegosDelPlan(): JuegoReto[] {
  return JUEGOS.map((j) => ({
    id: j.id,
    nombre: j.nombre,
    area: j.area,
    duracion: j.duracion,
    inicioContrarreloj: j.contrarreloj.inicio,
  }));
}

export function areaDeJuego(id: string): AreaId | undefined {
  return juegoPorId(id)?.area;
}

export function indicesActuales(almacen: Almacen, hasta?: number): Indices {
  return calcularIndices(almacen.partidas, areaDeJuego, hasta);
}

/** Nivel de salida sugerido para un juego (por si aún no se ha jugado). */
export function nivelDeSalida(almacen: Almacen, juego: string): number {
  return nivelSugerido(juego, indicesActuales(almacen), areaDeJuego);
}

/** Último día con actividad (null si no hay ninguna). */
function ultimoDiaActivo(almacen: Almacen): string | null {
  const dias = Array.from(actividadPorDia(almacen.partidas, almacen.estado.enfoque).keys()).sort();
  return dias.length > 0 ? dias[dias.length - 1]! : null;
}

/**
 * Pone el plan al día al abrir la app: descarta una sesión a medias de otro día, marca la
 * reevaluación cuando el ciclo se acaba y reinicia el ciclo tras un parón largo.
 */
export function ponerAlDia(almacen: Almacen, ahora: number = Date.now()): void {
  const hoy = claveDia(ahora);
  const e = almacen.estado;
  const caducada = e.sesionEnCurso !== null && sesionRetomable(e, hoy) === null;
  const copia = { ...e.plan };
  const cambiaPlan = actualizarPlan(copia, hoy, ultimoDiaActivo(almacen));
  if (!caducada && !cambiaPlan) return;
  void almacen.actualizar((estado) => {
    if (caducada) estado.sesionEnCurso = null;
    if (cambiaPlan) actualizarPlan(estado.plan, hoy, ultimoDiaActivo(almacen));
  });
}

/** Qué ofrece hoy la pantalla de inicio. */
export interface Hoy {
  /** Falta la evaluación inicial. */
  necesitaEvaluacion: boolean;
  /** Toca reevaluar (fin de ciclo). */
  tocaReevaluar: boolean;
  situacion: SituacionPlan | null;
  /** Sesión a medias que se puede retomar (diaria, evaluación o reto). */
  enCurso: SesionEntrenamiento | null;
  /** La sesión diaria de hoy, si ya se ha creado. */
  diaria: SesionEntrenamiento | null;
  /** El plan de hoy (si aún no hay sesión diaria creada). */
  plan: PlanSesion;
}

export function situacionDeHoy(almacen: Almacen, ahora: number = Date.now()): Hoy {
  const hoy = claveDia(ahora);
  const e = almacen.estado;
  const situacion = situacionDelPlan(e.plan, hoy);
  return {
    necesitaEvaluacion: e.evaluaciones.length === 0,
    tocaReevaluar: situacion?.reevaluar ?? false,
    situacion,
    enCurso: sesionRetomable(e, hoy),
    diaria: sesionDiariaDe(e, hoy),
    plan: planificarSesion(e, almacen.partidas, juegosDelPlan(), ahora),
  };
}

function guardarSesionNueva(almacen: Almacen, sesion: SesionEntrenamiento): Promise<void> {
  return almacen.actualizar((e) => {
    e.sesiones.push(sesion);
    if (e.sesiones.length > MAX_SESIONES) e.sesiones.splice(0, e.sesiones.length - MAX_SESIONES);
    e.sesionEnCurso = sesion.id;
  });
}

/** Crea (y guarda) la sesión que corresponde, o devuelve la que estaba a medias. */
export function abrirSesion(
  almacen: Almacen,
  tipo: 'diaria' | 'evaluacion' | 'reto',
  reto?: Reto,
  ahora: number = Date.now(),
): SesionEntrenamiento | null {
  const hoy = claveDia(ahora);
  const e = almacen.estado;
  const enCurso = sesionRetomable(e, hoy);
  if (enCurso && enCurso.tipo === tipo && (tipo !== 'reto' || enCurso.reto === reto?.id)) return enCurso;

  let sesion: SesionEntrenamiento;
  if (tipo === 'evaluacion') {
    sesion = crearEvaluacion(juegosDelPlan(), e.evaluaciones.length === 0 ? 'inicial' : 'reevaluacion', e.plan.ciclo, ahora);
  } else if (tipo === 'reto') {
    if (!reto) return null;
    sesion = crearSesionReto(reto, e.plan.ciclo, ahora);
  } else {
    sesion = crearSesion(planificarSesion(e, almacen.partidas, juegosDelPlan(), ahora), ahora);
  }
  if (sesion.pasos.length === 0) return null;
  void guardarSesionNueva(almacen, sesion);
  return sesion;
}

/**
 * Marca un paso como hecho. Si el paso es un juego, la partida y el avance de la sesión se
 * guardan en la misma operación: cerrar la app justo después no deja nada a medias.
 */
export function completarPaso(almacen: Almacen, sesionId: string, indice: number, registro?: RegistroPartida): void {
  const marcar = (e: EstadoApp): void => {
    const sesion = e.sesiones.find((s) => s.id === sesionId);
    const paso = sesion?.pasos[indice];
    if (!paso) return;
    paso.hecho = true;
    if (registro && registro.ensayos > 0) paso.partida = registro.id;
  };
  if (registro && registro.ensayos > 0) {
    almacen.guardarPartida(registro, marcar).catch((e) => console.error('No se ha podido guardar la partida', e));
  } else {
    void almacen.actualizar(marcar);
  }
}

/** Resultado de cerrar una sesión. */
export interface CierreSesion {
  /** Partidas jugadas en la sesión. */
  partidas: RegistroPartida[];
  /** Solo retos: si se ha superado. */
  retoSuperado?: boolean;
}

/** Cierra una sesión terminada: la marca completa y aplica sus consecuencias. */
export function cerrarSesion(almacen: Almacen, sesionId: string, reto?: Reto, ahora: number = Date.now()): CierreSesion {
  const sesion = almacen.estado.sesiones.find((s) => s.id === sesionId);
  if (!sesion) return { partidas: [] };
  const ids = new Set(sesion.pasos.map((p) => p.partida).filter((x) => x !== undefined));
  const partidas = almacen.partidas.filter((p) => ids.has(p.id));
  const superado = sesion.tipo === 'reto' && reto ? retoSuperado(reto, partidas) : undefined;
  if (!sesion.completada) {
    void almacen.actualizar((e) => {
      const s = e.sesiones.find((x) => x.id === sesionId);
      if (!s) return;
      s.completada = true;
      s.fin = ahora;
      if (e.sesionEnCurso === sesionId) e.sesionEnCurso = null;
      if (s.tipo === 'evaluacion') {
        e.evaluaciones.push(resumirEvaluacion(s, almacen.partidas, areaDeJuego, ahora));
        empezarCiclo(e.plan, claveDia(ahora));
      }
      if (s.tipo === 'reto' && reto && superado && !e.retos.completados[reto.id]) e.retos.completados[reto.id] = ahora;
    });
  }
  return { partidas, retoSuperado: superado };
}

/** Abandona la sesión en curso (se conserva lo jugado; simplemente deja de estar «a medias»). */
export function abandonarSesion(almacen: Almacen, sesionId: string): void {
  if (almacen.estado.sesionEnCurso !== sesionId) return;
  void almacen.actualizar((e) => {
    e.sesionEnCurso = null;
  });
}

/** Retos disponibles ahora mismo. */
export function retosDeHoy(almacen: Almacen, ahora: number = Date.now()): Reto[] {
  const juegos = juegosDelPlan();
  const retos: Reto[] = [];
  const finde = retoFinde(juegos, almacen.partidas, ahora);
  if (finde) retos.push(finde);
  const semanal = retoSemanal(juegos, almacen.partidas, ahora);
  if (semanal) retos.push(semanal);
  return retos;
}

/** Anota minutos de concentración (modo Enfoque) o de respiración. */
export function anotarEnfoque(almacen: Almacen, tipo: SesionEnfoque['tipo'], minutos: number, ambiente: string, completada: boolean): void {
  if (minutos <= 0) return;
  const sesion: SesionEnfoque = {
    id: nuevoId(),
    fecha: Date.now(),
    tipo,
    minutos: Math.round(minutos * 10) / 10,
    ambiente,
    completada,
    dispositivo: almacen.dispositivo.id,
  };
  almacen
    .actualizar((e) => {
      e.enfoque.push(sesion);
    })
    .then(() => almacen.copiaAutomatica())
    .catch((e) => console.error('No se ha podido guardar la sesión de enfoque', e));
}
