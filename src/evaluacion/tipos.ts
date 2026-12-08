/**
 * Tipos de la evaluación neuropsicológica (solo en el ejecutable de PC). Son parte de lo que
 * se guarda, así que cualquier cambio aquí tiene que seguir leyendo los datos antiguos.
 */

export type IdPrueba =
  | 'digitosDirectos'
  | 'digitosInversos'
  | 'corsiDirecto'
  | 'corsiInverso'
  | 'letrasNumeros'
  | 'tmtA'
  | 'tmtB'
  | 'reaccion'
  | 'matrices'
  | 'series'
  | 'rotacion'
  | 'verbal';

/** Orden fijo del protocolo. */
export const ORDEN_PRUEBAS: readonly IdPrueba[] = [
  'digitosDirectos',
  'digitosInversos',
  'corsiDirecto',
  'corsiInverso',
  'letrasNumeros',
  'tmtA',
  'tmtB',
  'reaccion',
  'matrices',
  'series',
  'rotacion',
  'verbal',
];

export interface EnsayoSpan {
  longitud: number;
  intento: number;
  presentado: string;
  respuesta: string;
  correcto: boolean;
}

export interface ResultadoSpan {
  tipo: 'span';
  /** Dígitos y Corsi: longitud de la secuencia más larga repetida bien. Letras y números: último elemento superado. */
  span: number;
  /** Número de ensayos correctos. */
  total: number;
  ensayos: EnsayoSpan[];
  /** Cómo se presentaron los estímulos verbales. */
  modalidad?: 'audio' | 'visual';
}

export interface ResultadoTmt {
  tipo: 'tmt';
  segundos: number;
  errores: number;
  lamina: number;
}

export interface ResultadoReaccion {
  tipo: 'reaccion';
  media: number;
  mediana: number;
  desviacion: number;
  validos: number;
  anticipaciones: number;
  omisiones: number;
}

export interface ResultadoAciertos {
  tipo: 'aciertos';
  aciertos: number;
  total: number;
  segundos: number;
}

export type ResultadoPrueba = ResultadoSpan | ResultadoTmt | ResultadoReaccion | ResultadoAciertos;

export interface Calibracion {
  /** Frecuencia de la pantalla medida (Hz) y periodo de un fotograma (ms). */
  hz: number;
  periodo: number;
  /** Irregularidad de los fotogramas (desviación típica, ms). */
  variacion: number;
  /** Tiempo medio entre que el sistema anota una pulsación y la app la recibe (ms). */
  retardoEntrada: number;
  /** Retardo total estimado del equipo (ms) y cuánto puede fallar esa estimación (ms). */
  retardoEstimado: number;
  duda: number;
  /** Falso si la pantalla va irregular: las pruebas de velocidad valen menos. */
  fiable: boolean;
}

export interface DispositivoEvaluacion {
  id: string;
  tipo: string;
  nombre: string;
  /** Pantalla y entrada usadas, en texto («2560×1440, ratón»). */
  detalle: string;
}

export interface EvaluacionNeuro {
  id: string;
  fecha: number;
  /** Edad y años de estudios en el momento de la evaluación. */
  edad: number | null;
  estudios: number | null;
  dispositivo: DispositivoEvaluacion;
  calibracion: Calibracion;
  /** Semilla con la que se generaron los elementos de esta evaluación. */
  semilla: number;
  /** Se hizo antes de los tres meses recomendados. */
  antesDeTiempo: boolean;
  /** Voz usada para dictar (vacío si no había voz en español). */
  voz: string;
  resultados: Partial<Record<IdPrueba, ResultadoPrueba>>;
}

export interface ReferenciaExterna {
  id: string;
  /** Fecha de la evaluación oficial (día, AAAA-MM-DD). */
  dia: string;
  /** Para ordenar y fusionar. */
  fecha: number;
  prueba: string;
  /** Datos tal como los escribe el usuario desde su informe. La app no calcula ninguno. */
  ci: number | null;
  indices: Record<string, number>;
  nota: string;
}

export interface PerfilNeuro {
  /** Fecha de nacimiento (AAAA-MM-DD). */
  nacimiento: string | null;
  /** Años de estudios completados. */
  estudios: number | null;
}

export interface EstadoNeuro {
  perfil: PerfilNeuro;
  evaluaciones: EvaluacionNeuro[];
  referencias: ReferenciaExterna[];
}

export function estadoNeuroInicial(): EstadoNeuro {
  return { perfil: { nacimiento: null, estudios: null }, evaluaciones: [], referencias: [] };
}
