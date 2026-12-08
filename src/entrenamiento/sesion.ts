/**
 * Sesiones guiadas (entrenamiento diario, evaluación, retos): en qué paso van, cómo se juega
 * cada paso y cómo se retoman si la app se cerró a medias. Código puro.
 */
import type { EstadoApp, PasoSesion, ProgresoJuego, SesionEntrenamiento } from '../datos/esquema';
import type { OpcionesPartida } from '../motor/tipos';
import { DURACION_PRUEBA, NIVEL_INICIAL_PRUEBA } from './evaluacion';

/** Índice del primer paso sin hacer (−1 si están todos). */
export function siguientePaso(sesion: SesionEntrenamiento): number {
  return sesion.pasos.findIndex((p) => !p.hecho);
}

/** Juegos hechos y totales de una sesión (sin contar respiración ni pausas). */
export function avanceSesion(sesion: SesionEntrenamiento): { hechos: number; total: number } {
  let hechos = 0;
  let total = 0;
  for (const p of sesion.pasos) {
    if (p.tipo !== 'juego') continue;
    total++;
    if (p.hecho) hechos++;
  }
  return { hechos, total };
}

/**
 * Sesión a medias que se puede retomar: la que el estado marca como en curso, si no está
 * terminada y es de hoy (una sesión de otro día ya no se retoma: se planifica una nueva).
 */
export function sesionRetomable(estado: EstadoApp, hoy: string): SesionEntrenamiento | null {
  if (!estado.sesionEnCurso) return null;
  const sesion = estado.sesiones.find((s) => s.id === estado.sesionEnCurso);
  if (!sesion || sesion.completada || sesion.dia !== hoy) return null;
  return sesion;
}

/** La sesión diaria de hoy, si ya existe (terminada o no). */
export function sesionDiariaDe(estado: EstadoApp, dia: string): SesionEntrenamiento | null {
  for (let i = estado.sesiones.length - 1; i >= 0; i--) {
    const s = estado.sesiones[i]!;
    if (s.tipo === 'diaria' && s.dia === dia) return s;
  }
  return null;
}

/**
 * Opciones con las que se juega un paso de una sesión. `nivelPrueba` es el nivel del que
 * parte la evaluación inicial en ese juego (el general, salvo que su definición diga otro).
 */
export function opcionesDePaso(
  sesion: SesionEntrenamiento,
  paso: PasoSesion,
  progreso: ProgresoJuego | undefined,
  nivelSugerido: number,
  nivelPrueba: number = NIVEL_INICIAL_PRUEBA,
): OpcionesPartida {
  const calibrado = progreso !== undefined && progreso.fechaNivel > 0;
  if (sesion.tipo === 'evaluacion') {
    return {
      modo: 'evaluacion',
      variante: 'normal',
      // En la reevaluación se parte del nivel ya conocido; en la inicial, de uno bajo.
      nivel: calibrado ? progreso.nivelAdaptativo : Math.max(nivelPrueba, nivelSugerido),
      duracion: DURACION_PRUEBA,
      sesion: sesion.id,
      tutorial: 'auto',
    };
  }
  if (sesion.tipo === 'reto') {
    return {
      modo: 'reto',
      variante: paso.variante ?? 'normal',
      nivel: paso.nivel ?? Math.max(1, Math.round(nivelSugerido)),
      semilla: paso.semilla,
      sesion: sesion.id,
      tutorial: 'auto',
    };
  }
  const descarga = sesion.semanaCiclo === 4;
  const opciones: OpcionesPartida = {
    modo: 'adaptativo',
    variante: 'normal',
    ajusteNivel: paso.ajusteNivel ?? 0,
    // Juego sin estrenar: se parte de lo que se sabe del área.
    nivel: nivelSugerido,
    sesion: sesion.id,
    tutorial: 'auto',
  };
  if (descarga) {
    // Semana de descarga: no se pasa del nivel habitual ni se mueve el nivel guardado.
    opciones.conservarNivel = true;
    if (calibrado) opciones.techo = Math.max(1, Math.round(progreso.nivelAdaptativo));
  }
  return opciones;
}
