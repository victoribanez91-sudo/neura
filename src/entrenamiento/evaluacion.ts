/**
 * Evaluación inicial y reevaluación de fin de ciclo: una prueba corta por área (unos 10-12
 * minutos en total) que sitúa el nivel de partida de cada área. Código puro.
 *
 * No es un test psicométrico ni mide capacidades «en general»: sitúa el nivel de ESTOS
 * juegos para que el entrenamiento empiece donde toca y para poder compararse con uno mismo
 * más adelante.
 */
import type { Evaluacion, PasoSesion, RegistroPartida, SesionEntrenamiento } from '../datos/esquema';
import { claveDia } from '../nucleo/fechas';
import { nuevoId } from '../nucleo/ids';
import type { AreaId } from '../nucleo/tipos';
import type { JuegoPlan } from './planificador';

/** Juego con el que se evalúa cada área (todos adaptan el nivel respuesta a respuesta). */
export const JUEGO_EVALUACION: Record<AreaId, string> = {
  reflejos: 'rayo',
  velocidad: 'igual',
  atencion: 'flechas',
  memoria: 'constelacion',
  flexibilidad: 'regla',
  calculo: 'lluvia',
  razonamiento: 'matrices',
  lenguaje: 'anagramas',
};

/** Orden de las pruebas: de las más ligeras a las que piden más esfuerzo sostenido. */
export const ORDEN_EVALUACION: readonly AreaId[] = [
  'reflejos',
  'velocidad',
  'atencion',
  'memoria',
  'flexibilidad',
  'calculo',
  'razonamiento',
  'lenguaje',
];

/**
 * Duración de cada prueba (segundos): 8 pruebas son 8 min de juego y unos 11 con las
 * transiciones (la primera vez, algo más por los tutoriales de cada juego).
 */
export const DURACION_PRUEBA = 60;
/** Nivel del que parte la escalera en la primera evaluación. */
export const NIVEL_INICIAL_PRUEBA = 6;

/** Crea la sesión de evaluación con una prueba por cada área que tenga juego disponible. */
export function crearEvaluacion(
  juegos: readonly JuegoPlan[],
  tipo: 'inicial' | 'reevaluacion',
  ciclo: number,
  ahora: number,
): SesionEntrenamiento {
  const pasos: PasoSesion[] = [];
  for (const area of ORDEN_EVALUACION) {
    const preferido = juegos.find((j) => j.id === JUEGO_EVALUACION[area]);
    const juego = preferido ?? juegos.find((j) => j.area === area);
    if (juego) pasos.push({ tipo: 'juego', juego: juego.id, papel: 'prueba', hecho: false });
  }
  return {
    id: nuevoId(),
    fecha: ahora,
    dia: claveDia(ahora),
    tipo: 'evaluacion',
    pasos,
    motivo:
      tipo === 'inicial'
        ? 'Evaluación inicial: una prueba corta por área para que el entrenamiento empiece en tu nivel.'
        : 'Reevaluación de fin de ciclo: las mismas pruebas para ver qué ha cambiado y ajustar el ciclo siguiente.',
    completada: false,
    ciclo,
    semanaCiclo: 0,
    evaluacion: tipo,
  };
}

/** Resume una evaluación terminada a partir de las partidas de sus pasos. */
export function resumirEvaluacion(
  sesion: SesionEntrenamiento,
  partidas: readonly RegistroPartida[],
  areaDeJuego: (juego: string) => AreaId | undefined,
  ahora: number,
): Evaluacion {
  const porId = new Map(partidas.map((p) => [p.id, p]));
  const areas: Evaluacion['areas'] = {};
  let suma = 0;
  let n = 0;
  for (const paso of sesion.pasos) {
    if (paso.tipo !== 'juego' || !paso.partida || !paso.juego) continue;
    const partida = porId.get(paso.partida);
    const area = areaDeJuego(paso.juego);
    if (!partida || !area || partida.ensayos === 0) continue;
    areas[area] = { indice: partida.indice, nivel: partida.nivelFinal, juego: paso.juego, partida: partida.id };
    suma += partida.indice;
    n++;
  }
  return {
    id: sesion.id,
    fecha: ahora,
    tipo: sesion.evaluacion ?? 'inicial',
    areas,
    global: n > 0 ? Math.round(suma / n) : 0,
  };
}
