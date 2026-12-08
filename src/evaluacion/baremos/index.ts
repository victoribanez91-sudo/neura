/**
 * Comparación con población de referencia. Código puro.
 *
 * Aquí no hay ni un valor normativo: todos están en `neuronormaJovenes.ts` y `woods2015.ts`,
 * con su referencia. Si para una edad o unos estudios no hay tabla, la comparación se
 * desactiva y se dice por qué; nunca se extrapola.
 */
import { NN_JOVENES } from './neuronormaJovenes';
import { WOODS_2015 } from './woods2015';

export type PruebaNN =
  | 'digitosDirectos'
  | 'digitosInversos'
  | 'corsiDirectoSpan'
  | 'corsiDirectoTotal'
  | 'corsiInversoSpan'
  | 'corsiInversoTotal'
  | 'lnsSpan'
  | 'lnsTotal'
  | 'tmtA'
  | 'tmtB';

/** Pruebas en las que una puntuación bruta menor es mejor (tiempos). */
const MENOS_ES_MEJOR: ReadonlySet<PruebaNN> = new Set<PruebaNN>(['tmtA', 'tmtB']);

export interface ComparacionDisponible {
  disponible: true;
  /** Percentil: extremos del rango que da la fuente. */
  pMin: number;
  pMax: number;
  /** Rango tal como lo escribe la fuente («41–59», «>99»…). */
  texto: string;
  /** Intervalo aproximado alrededor del resultado (ver `notas`). */
  margenMin: number;
  margenMax: number;
  /** Puntuación escalar (media 10, desviación 3), si la fuente la usa. */
  escalar?: number;
  escalarSinAjustar?: number;
  ajuste?: number;
  fuente: string;
  notas: string[];
}

export interface ComparacionNoDisponible {
  disponible: false;
  motivo: string;
}

export type Comparacion = ComparacionDisponible | ComparacionNoDisponible;

export const AVISO_ORIENTATIVO = 'Orientativo: versión digital, no sustituye una evaluación profesional';

export const MOTIVO_MAYORES =
  'No hay baremo cargado para 50 años o más: el de NEURONORMA para mayores de 49 (Peña-Casanova et al., Arch Clin Neuropsychol. 2009;24(4):321-341) no es de acceso abierto. Con el PDF en docs/baremos/ se puede añadir.';

function filaPercentil(nss: number): readonly [number, number, number, string] {
  const fila = NN_JOVENES.percentiles.find((f) => f[0] === nss);
  if (!fila) throw new Error(`Puntuación escalar fuera de tabla: ${nss}`);
  return fila;
}

/** Puntuación escalar NEURONORMA (2-18) de una puntuación bruta, según la Tabla 1. */
export function escalarNN(prueba: PruebaNN, bruta: number): number {
  const filas = NN_JOVENES.bruta[prueba];
  if (!filas || filas.length === 0) throw new Error(`Prueba sin tabla: ${prueba}`);
  const valor = Math.round(bruta);
  if (MENOS_ES_MEJOR.has(prueba)) {
    // Los tramos de tiempo son contiguos y cubren todos los valores.
    for (const [nss, min, max] of filas) if (valor >= min && valor <= max) return nss;
    throw new Error(`Tiempo fuera de tabla: ${prueba} ${valor}`);
  }
  // La tabla solo lista las brutas observadas. Una bruta intermedia que no aparece recibe la
  // escalar de la bruta listada inmediatamente inferior (criterio conservador).
  let mejor = filas[0]![0];
  for (const [nss, min] of filas) if (valor >= min && nss > mejor) mejor = nss;
  return mejor;
}

function ajusteNN(prueba: PruebaNN, edad: number, estudios: number): number {
  const e = estudios - NN_JOVENES.estudios[0];
  const porEstudios = NN_JOVENES.ajusteEstudios[prueba];
  if (porEstudios) return porEstudios[e]!;
  const porAmbos = NN_JOVENES.ajusteEdadEstudios[prueba];
  if (porAmbos) return porAmbos[e]![edad - NN_JOVENES.edad[0]]!;
  return 0;
}

/**
 * Compara una puntuación bruta con el baremo NEURONORMA que corresponda a la edad.
 * `edad` en años cumplidos; `estudios` en años de escolaridad.
 */
export function compararNN(prueba: PruebaNN, bruta: number, edad: number | null, estudios: number | null): Comparacion {
  if (edad === null || estudios === null) {
    return { disponible: false, motivo: 'Faltan la edad o los años de estudios en el perfil.' };
  }
  if (edad < NN_JOVENES.edad[0]) {
    return { disponible: false, motivo: 'El baremo empieza en los 18 años.' };
  }
  if (edad > NN_JOVENES.edad[1]) return { disponible: false, motivo: MOTIVO_MAYORES };
  if (estudios < NN_JOVENES.estudios[0]) {
    return {
      disponible: false,
      motivo: 'El baremo no incluye a nadie con menos de 8 años de estudios, así que no se puede comparar.',
    };
  }
  const notas: string[] = [];
  let est = Math.round(estudios);
  if (est > NN_JOVENES.estudios[1]) {
    est = NN_JOVENES.estudios[1];
    notas.push('La tabla llega hasta 20 años de estudios: se ha usado la corrección de 20.');
  }
  const sinAjustar = escalarNN(prueba, bruta);
  const ajuste = ajusteNN(prueba, Math.floor(edad), est);
  const escalar = Math.min(18, Math.max(2, sinAjustar + ajuste));
  const [, pMin, pMax, texto] = filaPercentil(escalar);
  const abajo = filaPercentil(Math.max(2, escalar - 1));
  const arriba = filaPercentil(Math.min(18, escalar + 1));
  notas.push('Intervalo aproximado: un punto escalar por encima y por debajo del obtenido.');
  return {
    disponible: true,
    pMin,
    pMax,
    texto,
    margenMin: abajo[1],
    margenMax: arriba[2],
    escalar,
    escalarSinAjustar: sinAjustar,
    ajuste,
    fuente: NN_JOVENES.referencia,
    notas,
  };
}

/** Función de distribución de la normal estándar (aproximación de Abramowitz y Stegun 7.1.26). */
export function distribucionNormal(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

/**
 * Compara un tiempo de reacción simple con Woods et al. (2015).
 * `mediaMs` es la media medida; `retardoMs`, el retardo estimado de este equipo, y
 * `dudaMs`, cuánto puede equivocarse esa estimación (de ahí sale el intervalo).
 */
export function compararReaccion(mediaMs: number, retardoMs: number, dudaMs: number, edad: number | null): Comparacion {
  if (edad === null) return { disponible: false, motivo: 'Falta la edad en el perfil.' };
  const grupo = WOODS_2015.grupos.find((g) => edad >= g[0] && edad <= g[1]);
  if (!grupo) {
    return { disponible: false, motivo: 'La referencia de tiempo de reacción solo cubre de 18 a 65 años.' };
  }
  const [, , , media, dt] = grupo;
  const referencia = media - WOODS_2015.retardoEquipo;
  const percentil = (ms: number): number => Math.round(distribucionNormal((referencia - (ms - retardoMs)) / dt) * 100);
  const p = percentil(mediaMs);
  const extremos = [percentil(mediaMs - dudaMs), percentil(mediaMs + dudaMs)];
  return {
    disponible: true,
    pMin: p,
    pMax: p,
    texto: String(Math.min(99, Math.max(1, p))),
    margenMin: Math.min(...extremos),
    margenMax: Math.max(...extremos),
    fuente: WOODS_2015.referencia,
    notas: [
      'Muy orientativo: depende del retardo de la pantalla y del ratón o teclado, que solo se puede estimar.',
      `Comparado con personas de ${grupo[0]} a ${grupo[1]} años, suponiendo una distribución normal.`,
    ],
  };
}

export { NN_JOVENES, WOODS_2015 };
