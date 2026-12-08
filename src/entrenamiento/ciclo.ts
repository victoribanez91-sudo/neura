/**
 * Periodización en ciclos de 4 semanas (3 de carga progresiva + 1 de descarga) con
 * reevaluación al final. Código puro. La explicación completa está en docs/planificador.md.
 */
import type { EstadoPlan } from '../datos/esquema';
import { diasEntre, fechaDeClave } from '../nucleo/fechas';

export type FaseCiclo = 'base' | 'desarrollo' | 'pico' | 'descarga';

export const NOMBRE_FASE: Record<FaseCiclo, string> = {
  base: 'Semana 1 · Base',
  desarrollo: 'Semana 2 · Desarrollo',
  pico: 'Semana 3 · Exigencia',
  descarga: 'Semana 4 · Descarga',
};

export const DESCRIPCION_FASE: Record<FaseCiclo, string> = {
  base: 'Sesiones equilibradas para repasar todas las áreas.',
  desarrollo: 'Más peso a las áreas en las que tienes más margen.',
  pico: 'La semana más exigente del ciclo: se empieza un punto por encima.',
  descarga: 'Sesiones más cortas y suaves para asimilar lo trabajado. Los niveles no se mueven.',
};

export const DIAS_CICLO = 28;
/** Si pasan más de estos días sin entrenar, el ciclo vuelve a empezar por la semana 1. */
export const DIAS_PARA_REINICIAR = 14;

export interface SituacionPlan {
  ciclo: number;
  /** Semana del ciclo, 1-4. */
  semana: number;
  fase: FaseCiclo;
  /** Día dentro del ciclo (0 = el día en que empezó). */
  dia: number;
  /** El ciclo ha terminado: toca reevaluar. */
  reevaluar: boolean;
  /** Días que faltan para terminar el ciclo (0 si ya ha terminado). */
  diasRestantes: number;
}

const FASES: readonly FaseCiclo[] = ['base', 'desarrollo', 'pico', 'descarga'];

/** En qué punto del ciclo cae un día. Devuelve null si aún no hay ciclo (falta la evaluación inicial). */
export function situacionDelPlan(plan: EstadoPlan, hoy: string): SituacionPlan | null {
  if (!plan.inicioCiclo) return null;
  const dia = Math.max(0, diasEntre(fechaDeClave(plan.inicioCiclo), fechaDeClave(hoy)));
  const terminado = dia >= DIAS_CICLO || plan.reevaluacionPendiente;
  const semana = Math.min(4, Math.floor(dia / 7) + 1);
  return {
    ciclo: plan.ciclo,
    semana,
    fase: FASES[semana - 1]!,
    dia,
    reevaluar: terminado,
    diasRestantes: Math.max(0, DIAS_CICLO - dia),
  };
}

/** Parámetros de carga de cada fase. */
export interface CargaFase {
  /** Ajuste del nivel de salida de los juegos del núcleo. */
  ajusteNivel: number;
  /** Juegos de menos respecto a una sesión normal. */
  juegosMenos: number;
  /** Peso de «área con más margen» al elegir (0..1). El resto se reparte entre olvido y equilibrio semanal. */
  pesoDebilidad: number;
  /** En descarga los niveles guardados no se mueven y no se supera el nivel habitual. */
  conservarNivel: boolean;
}

export const CARGA: Record<FaseCiclo, CargaFase> = {
  base: { ajusteNivel: 0, juegosMenos: 0, pesoDebilidad: 0.3, conservarNivel: false },
  desarrollo: { ajusteNivel: 0, juegosMenos: 0, pesoDebilidad: 0.5, conservarNivel: false },
  pico: { ajusteNivel: 1, juegosMenos: 0, pesoDebilidad: 0.6, conservarNivel: false },
  descarga: { ajusteNivel: -2, juegosMenos: 1, pesoDebilidad: 0, conservarNivel: true },
};

/** Empieza un ciclo nuevo hoy (tras una evaluación). */
export function empezarCiclo(plan: EstadoPlan, hoy: string): void {
  plan.inicioCiclo = hoy;
  plan.ciclo += 1;
  plan.reevaluacionPendiente = false;
}

/**
 * Pone el plan al día: marca la reevaluación cuando el ciclo se acaba y, si ha habido un
 * parón largo, reinicia el ciclo por la semana 1 (sin exigir otra evaluación).
 * Devuelve true si ha cambiado algo.
 */
export function actualizarPlan(plan: EstadoPlan, hoy: string, ultimoDiaActivo: string | null): boolean {
  if (!plan.inicioCiclo) return false;
  if (ultimoDiaActivo) {
    const paron = diasEntre(fechaDeClave(ultimoDiaActivo), fechaDeClave(hoy));
    if (paron > DIAS_PARA_REINICIAR && plan.inicioCiclo !== hoy) {
      plan.inicioCiclo = hoy;
      plan.reevaluacionPendiente = false;
      return true;
    }
  }
  const dia = diasEntre(fechaDeClave(plan.inicioCiclo), fechaDeClave(hoy));
  if (dia >= DIAS_CICLO && !plan.reevaluacionPendiente) {
    plan.reevaluacionPendiente = true;
    return true;
  }
  return false;
}
