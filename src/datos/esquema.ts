/**
 * Esquema de los datos guardados. Es el contrato a largo plazo de la app: cualquier cambio
 * incompatible sube VERSION_ESQUEMA y añade una migración en `migraciones.ts`.
 *
 * Hay dos tipos de documento:
 *  - "estado": ajustes, progreso por juego, plan, logros… (un solo documento pequeño).
 *  - "partidas-AAAA-MM": el diario de partidas de cada mes (solo se añade, nunca se edita).
 *
 * El diario de partidas es la fuente de la verdad: el progreso por juego se puede
 * reconstruir a partir de él, y fusionar dos dispositivos es unir sus diarios por `id`.
 */
import type {
  AreaId,
  Dificultad,
  ModoJuego,
  ResumenTR,
  TipoDispositivo,
  TipoEntrada,
  Variante,
} from '../nucleo/tipos';

import { estadoNeuroInicial, type EstadoNeuro } from '../evaluacion/tipos';
export const VERSION_ESQUEMA = 1;

export interface InfoDispositivo {
  id: string;
  tipo: TipoDispositivo;
  nombre: string;
}

/** Una partida terminada. Inmutable una vez guardada. */
export interface RegistroPartida {
  /** Identificador único universal. */
  id: string;
  /** Inicio de la partida (ms desde 1970, UTC). */
  fecha: number;
  /** `getTimezoneOffset()` al jugar, para reconstruir la hora local en cualquier dispositivo. */
  desfase: number;
  dispositivo: InfoDispositivo;
  juego: string;
  modo: ModoJuego;
  variante: Variante;
  dificultad?: Dificultad;
  /** Nivel al empezar (o el nivel fijo). */
  nivel: number;
  /** Nivel al terminar (en adaptativo, la estimación de la escalera). */
  nivelFinal: number;
  /** Solo adaptativo: nivel con el que empezará la siguiente partida. */
  nivelSiguiente?: number;
  puntuacion: number;
  /** 0..1 */
  precision: number;
  estrellas: number;
  /** Índice de rendimiento de la partida (0-1000). */
  indice: number;
  /** Tiempos de reacción válidos (sin anticipadas). */
  tr: ResumenTR | null;
  /** Lo mismo, separado por tipo de entrada. */
  trEntrada: Partial<Record<TipoEntrada, ResumenTR>>;
  /** Entrada predominante. */
  entrada: TipoEntrada;
  ensayos: number;
  aciertos: number;
  /** Total de errores (incluye omisiones y comisiones). */
  errores: number;
  /** No responder cuando había que hacerlo. */
  omisiones: number;
  /** Responder cuando no había que hacerlo (o falsa alarma). */
  comisiones: number;
  /** Respuestas descartadas por anticipadas (< 150 ms). */
  anticipadas: number;
  /** Pausas de más de 2 s durante la partida. */
  pausasLargas: number;
  rachaMax: number;
  /** Segundos jugados (sin pausas). */
  duracion: number;
  /** Ambiente sonoro y música que sonaban. */
  ambiente: string;
  musica: string;
  /** Semilla del generador (permite reproducir la partida). */
  semilla: number;
  /** Sesión de entrenamiento a la que pertenece, si la hay. */
  sesion?: string;
  /** Métricas propias del juego (p. ej. amplitud máxima, error en ms, coste de cambio). */
  extra?: Record<string, number>;
  /** Versión de la app con la que se jugó. */
  app: string;
}

export interface MejorMarca {
  puntuacion: number;
  estrellas: number;
  fecha: number;
}

/** Progreso acumulado de un juego (derivable del diario, salvo `tutorialVisto`). */
export interface ProgresoJuego {
  /** Nivel con el que empieza la próxima partida adaptativa (con decimales). */
  nivelAdaptativo: number;
  /** Fecha del dato de nivel: el más reciente siempre gana al fusionar. */
  fechaNivel: number;
  partidas: number;
  ultimaVez: number;
  mejorPuntuacion: number;
  mejorContrarreloj: number;
  /** Nivel adaptativo más alto alcanzado. */
  mejorNivel: number;
  porNivel: Record<string, MejorMarca>;
  porDificultad: Partial<Record<Dificultad, MejorMarca>>;
  tutorialVisto: boolean;
}

export type Tema = 'oscuro' | 'claro';
export type Calidad = 'auto' | 'alta' | 'ultra' | 'ahorro';

export interface AjustesBinaural {
  activo: boolean;
  tipo: 'binaural' | 'isocronico';
  /** Ritmo en Hz (6 calma, 10 relajado, 15 enfoque). */
  ritmo: number;
  volumen: number;
}

export interface EleccionSonido {
  ambiente?: string;
  musica?: string;
}

export interface AjustesSonido {
  maestro: number;
  ambiente: number;
  musica: number;
  efectos: number;
  silencio: boolean;
  /** Ambientes marcados como favoritos. */
  favoritos: string[];
  /** Elección del usuario por juego (si no hay, se usa la del área). */
  porJuego: Record<string, EleccionSonido>;
  binaural: AjustesBinaural;
  /** iPhone: si es verdadero, el interruptor lateral de silencio calla la app. */
  respetarSilencio: boolean;
}

export interface AjustesEntrenamiento {
  minutos: 10 | 12 | 15;
  respiracion: boolean;
  pausaActiva: boolean;
}

export interface AjustesEnfoque {
  trabajo: number;
  descanso: number;
  ciclos: number;
  ambiente: string;
}

export interface Ajustes {
  /** Fecha del último cambio (para no pisar ajustes nuevos con antiguos al importar). */
  actualizado: number;
  tema: Tema;
  calidad: Calidad;
  daltonico: boolean;
  movimiento: 'sistema' | 'reducido' | 'completo';
  mostrarFps: boolean;
  sonido: AjustesSonido;
  entrenamiento: AjustesEntrenamiento;
  enfoque: AjustesEnfoque;
}

export interface ResultadoAreaEvaluacion {
  indice: number;
  nivel: number;
  juego: string;
  partida: string;
}

export interface Evaluacion {
  id: string;
  fecha: number;
  tipo: 'inicial' | 'reevaluacion';
  areas: Partial<Record<AreaId, ResultadoAreaEvaluacion>>;
  global: number;
}

export interface PasoSesion {
  tipo: 'respiracion' | 'juego' | 'pausa';
  juego?: string;
  papel?: 'calentamiento' | 'nucleo' | 'cierre' | 'prueba';
  /** Ajuste de nivel por periodización (p. ej. −2 en semana de descarga). */
  ajusteNivel?: number;
  /** Solo retos: variante, nivel fijo y semilla con los que se juega el paso. */
  variante?: Variante;
  nivel?: number;
  semilla?: number;
  hecho: boolean;
  /** Partida resultante (si es un paso de juego ya completado). */
  partida?: string;
}

export interface SesionEntrenamiento {
  id: string;
  /** Inicio (ms). */
  fecha: number;
  /** Clave de día local AAAA-MM-DD. */
  dia: string;
  tipo: 'diaria' | 'evaluacion' | 'reto';
  pasos: PasoSesion[];
  /** Por qué se ha elegido esta sesión, en una frase. */
  motivo: string;
  completada: boolean;
  fin?: number;
  /** Ciclo de periodización y semana dentro del ciclo (1-4). */
  ciclo: number;
  semanaCiclo: number;
  /** Solo evaluaciones: si es la inicial o una reevaluación. */
  evaluacion?: 'inicial' | 'reevaluacion';
  /** Solo retos: identificador del reto. */
  reto?: string;
}

export interface SesionEnfoque {
  id: string;
  fecha: number;
  tipo: 'enfoque' | 'respiracion';
  /** Minutos de concentración efectivos. */
  minutos: number;
  ambiente: string;
  completada: boolean;
  dispositivo: string;
}

export interface EstadoPlan {
  /** Clave de día en que empezó el ciclo de 4 semanas actual (null si aún no hay). */
  inicioCiclo: string | null;
  ciclo: number;
  reevaluacionPendiente: boolean;
}

export interface EstadoRetos {
  /** Retos completados: id del reto → fecha. */
  completados: Record<string, number>;
}

export interface EstadoCopias {
  ultimaAutomatica: number;
  ultimaExportacion: number;
  /** Último aviso de "exporta una copia" mostrado (iPhone). */
  ultimoAviso: number;
}

export interface Perfil {
  bienvenidaVista: boolean;
  /** El aviso de "borrar el icono borra los datos" (iPhone). */
  avisoDatosVisto: boolean;
}

export interface EstadoApp {
  version: number;
  creado: number;
  actualizado: number;
  ajustes: Ajustes;
  juegos: Record<string, ProgresoJuego>;
  evaluaciones: Evaluacion[];
  sesiones: SesionEntrenamiento[];
  /** Sesión a medias (para "continuar donde lo dejé"). */
  sesionEnCurso: string | null;
  enfoque: SesionEnfoque[];
  plan: EstadoPlan;
  /** Logros desbloqueados: id → fecha. */
  logros: Record<string, number>;
  retos: EstadoRetos;
  copias: EstadoCopias;
  perfil: Perfil;
  /** Evaluación neuropsicológica (solo se usa en el ejecutable de PC). */
  neuro: EstadoNeuro;
}

/** Todo lo que hay que guardar: una instantánea completa. */
export interface Instantanea {
  estado: EstadoApp;
  partidas: RegistroPartida[];
}

export function progresoVacio(): ProgresoJuego {
  return {
    nivelAdaptativo: 1,
    fechaNivel: 0,
    partidas: 0,
    ultimaVez: 0,
    mejorPuntuacion: 0,
    mejorContrarreloj: 0,
    mejorNivel: 0,
    porNivel: {},
    porDificultad: {},
    tutorialVisto: false,
  };
}

export function ajustesIniciales(ahora: number): Ajustes {
  return {
    actualizado: ahora,
    tema: 'oscuro',
    calidad: 'auto',
    daltonico: false,
    movimiento: 'sistema',
    mostrarFps: false,
    sonido: {
      maestro: 0.9,
      ambiente: 0.7,
      musica: 0.6,
      efectos: 0.8,
      silencio: false,
      favoritos: [],
      porJuego: {},
      binaural: { activo: false, tipo: 'binaural', ritmo: 15, volumen: 0.25 },
      respetarSilencio: false,
    },
    entrenamiento: { minutos: 12, respiracion: true, pausaActiva: false },
    enfoque: { trabajo: 25, descanso: 5, ciclos: 4, ambiente: 'lluvia' },
  };
}

export function estadoInicial(ahora: number = Date.now()): EstadoApp {
  return {
    version: VERSION_ESQUEMA,
    creado: ahora,
    actualizado: ahora,
    ajustes: ajustesIniciales(ahora),
    juegos: {},
    evaluaciones: [],
    sesiones: [],
    sesionEnCurso: null,
    enfoque: [],
    plan: { inicioCiclo: null, ciclo: 0, reevaluacionPendiente: false },
    logros: {},
    retos: { completados: {} },
    copias: { ultimaAutomatica: 0, ultimaExportacion: 0, ultimoAviso: 0 },
    perfil: { bienvenidaVista: false, avisoDatosVisto: false },
    neuro: estadoNeuroInicial(),
  };
}

/**
 * Rellena con valores por defecto cualquier campo que falte (de forma recursiva), sin
 * tocar lo que ya existe. Hace que añadir campos nuevos en el futuro sea seguro incluso
 * sin migración explícita.
 */
export function completarEstado(crudo: unknown, ahora: number = Date.now()): EstadoApp {
  const base = estadoInicial(ahora) as unknown as Record<string, unknown>;
  const origen = esObjeto(crudo) ? crudo : {};
  const estado = rellenar(origen, base) as unknown as EstadoApp;
  if (!Array.isArray(estado.evaluaciones)) estado.evaluaciones = [];
  if (!Array.isArray(estado.sesiones)) estado.sesiones = [];
  if (!Array.isArray(estado.enfoque)) estado.enfoque = [];
  if (!Array.isArray(estado.neuro.evaluaciones)) estado.neuro.evaluaciones = [];
  if (!Array.isArray(estado.neuro.referencias)) estado.neuro.referencias = [];
  if (!Array.isArray(estado.ajustes.sonido.favoritos)) estado.ajustes.sonido.favoritos = [];
  for (const id of Object.keys(estado.juegos)) {
    estado.juegos[id] = rellenar(
      esObjeto(estado.juegos[id]) ? (estado.juegos[id] as unknown as Record<string, unknown>) : {},
      progresoVacio() as unknown as Record<string, unknown>,
    ) as unknown as ProgresoJuego;
  }
  return estado;
}

function esObjeto(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function rellenar(origen: Record<string, unknown>, defecto: Record<string, unknown>): Record<string, unknown> {
  const salida: Record<string, unknown> = { ...origen };
  for (const clave of Object.keys(defecto)) {
    const d = defecto[clave];
    const o = origen[clave];
    if (o === undefined || o === null) {
      // `null` es un valor legítimo solo donde el valor por defecto también lo es.
      salida[clave] = o === null && d === null ? null : d;
    } else if (esObjeto(d) && esObjeto(o)) {
      salida[clave] = rellenar(o, d);
    }
  }
  return salida;
}
