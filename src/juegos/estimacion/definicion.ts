/**
 * Juego 21 · Estimación (sentido numérico).
 *
 * Dos tareas clásicas del «sentido numérico», la intuición de cantidad que no pasa por
 * contar:
 *  - Comparación de numerosidades: dos nubes de puntos se ven un instante y hay que decir
 *    dónde hay más. Lo que la hace difícil no es cuántos puntos hay, sino la RAZÓN entre las
 *    dos cantidades (12 frente a 6 es fácil; 22 frente a 20, no).
 *  - Recta numérica: situar un número en una recta que solo tiene marcados los extremos.
 *
 * Curva de dificultad (50 niveles):
 *  - la razón entre las dos nubes se estrecha de 2 : 1 a 1,1 : 1;
 *  - las nubes crecen (hasta 12 puntos → hasta 60) y se ven menos tiempo (1,2 s → 0,3 s);
 *  - desde el nivel 10, en la mitad de los ensayos los puntos de la nube más numerosa son
 *    más pequeños, de modo que las dos ocupan la misma superficie: ni el tamaño de los puntos
 *    ni la mancha total delatan la respuesta;
 *  - desde el nivel 15, el 40 % de los ensayos son de recta numérica: de 0 a 100 primero y de
 *    0 a 1000 desde el 35, con una tolerancia que baja del 8 % al 3 % de la recta.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { decimal, entero, segundos } from '../../nucleo/formato';

export interface ParamsEstimacion {
  /** Razón entre la nube mayor y la menor. */
  razon: number;
  /** Puntos que puede llegar a tener una nube. */
  maximo: number;
  /** Tiempo que se ven las nubes (ms). */
  exposicion: number;
  /** En la mitad de los ensayos se iguala la superficie total de las dos nubes. */
  areaControlada: boolean;
  /** Proporción de ensayos de recta numérica. */
  recta: number;
  /** Extremo derecho de la recta (0 si no hay recta en este nivel). */
  rango: number;
  /** Error admitido en la recta, como fracción de su longitud. */
  tolerancia: number;
  /** Plazo para responder a las nubes (ms); la recta da dos veces y media más. */
  limite: number;
}

export function nivelesEstimacion(n: number): ParamsEstimacion {
  const k = (n - 1) / 49;
  return {
    razon: Math.round((1 + Math.pow(10, -k)) * 100) / 100,
    maximo: Math.round(escalar(n, 1, 50, 12, 60)),
    exposicion: Math.round(escalar(n, 1, 50, 1200, 300) / 10) * 10,
    areaControlada: n >= 10,
    recta: n < 15 ? 0 : 0.4,
    rango: n < 15 ? 0 : n < 35 ? 100 : 1000,
    tolerancia: n < 15 ? 0 : Math.round(escalar(n, 15, 50, 0.08, 0.03) * 1000) / 1000,
    limite: Math.round(escalar(n, 1, 50, 4000, 2200) / 10) * 10,
  };
}

/** Lo que multiplica el plazo en los ensayos de recta (colocar lleva más que elegir un lado). */
export const FACTOR_PLAZO_RECTA = 2.5;

// ───────────────────────────── Generadores ─────────────────────────────

export interface ParNubes {
  izquierda: number;
  derecha: number;
  /** Razón real entre la mayor y la menor (tras redondear a puntos enteros). */
  razon: number;
}

/**
 * Cantidades de las dos nubes: la mayor es la menor multiplicada por la razón del nivel
 * (redondeada, y siempre al menos un punto más). El lado de la mayor se sortea.
 */
export function generarNubes(azar: Azar, razon: number, maximo: number): ParNubes {
  // Con menos puntos que estos, el redondeo no podría separar las dos cantidades.
  const minimo = Math.max(4, Math.ceil(1 / (razon - 1) - 1e-9));
  const tope = Math.max(minimo, Math.floor(maximo / razon));
  const menor = azar.entero(minimo, tope);
  const mayor = Math.max(menor + 1, Math.round(menor * razon));
  const mayorALaIzquierda = azar.probabilidad(0.5);
  return {
    izquierda: mayorALaIzquierda ? mayor : menor,
    derecha: mayorALaIzquierda ? menor : mayor,
    razon: mayor / menor,
  };
}

/** Número que hay que colocar en la recta: entero, lejos de los extremos. */
export function objetivoDeRecta(azar: Azar, rango: number): number {
  return azar.entero(Math.ceil(rango * 0.04), Math.floor(rango * 0.96));
}

/** Error de una colocación, como fracción de la longitud de la recta. */
export function errorDeRecta(valor: number, objetivo: number, rango: number): number {
  return rango <= 0 ? 0 : Math.abs(valor - objetivo) / rango;
}

// ───────────────────────────── Definición ─────────────────────────────

export const estimacion: GameDefinition<ParamsEstimacion> = {
  id: 'estimacion',
  numero: 21,
  nombre: 'Estimación',
  categoria: 'razonamiento',
  area: 'calculo',
  lema: 'Decide de un vistazo dónde hay más.',
  descripcion:
    'Dos grupos de puntos aparecen un instante: di en qué lado hay más, sin contar. En niveles altos tendrás además que situar un número en una recta que solo tiene marcados los extremos.',
  entrena:
    'Sentido numérico: estimar cantidades y magnitudes de un vistazo, la base intuitiva sobre la que se apoya el cálculo.',
  base: 'Comparación de numerosidades (sistema numérico aproximado) y tarea de la recta numérica (Siegler y Opfer, 2003).',
  instrucciones: [
    'Mira los dos grupos de puntos: desaparecen enseguida.',
    'Pulsa el lado en el que había más, sin contar.',
    'Si aparece una recta, coloca el número donde creas que va.',
  ],
  controles: { tactil: 'Toca el lado con más puntos', teclado: '← y → · en la recta, Intro confirma' },
  duracion: 75,
  adaptacion: 'ensayo',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 30, premio: 1.5, castigo: 3 },
  ensayosZen: 30,
  niveles: nivelesEstimacion,
  columnas: [
    { titulo: 'Razón', valor: (p) => `${decimal(p.razon, 2)} : 1` },
    { titulo: 'Puntos', valor: (p) => `hasta ${p.maximo}` },
    { titulo: 'Exposición', valor: (p) => segundos(p.exposicion, 2) },
    {
      titulo: 'Recta',
      valor: (p) => (p.rango === 0 ? 'Sin recta' : `Recta 0-${entero(p.rango)} (±${decimal(p.tolerancia * 100, 1)} %)`),
    },
  ],
  metricas: [
    {
      clave: 'razonMinima',
      titulo: 'Diferencia más fina distinguida',
      formato: (v) => `${decimal(v, 2)} : 1`,
      ayuda: 'La razón más ajustada entre dos nubes que has acertado: 1,10 : 1 son 11 puntos frente a 10.',
      menorEsMejor: true,
    },
    {
      clave: 'errorRecta',
      titulo: 'Error en la recta',
      formato: (v) => `${decimal(v * 100, 1)} %`,
      ayuda: 'Distancia media entre donde colocas el número y su sitio, en porcentaje de la recta.',
      menorEsMejor: true,
    },
  ],
  cargar: () => import('./juego'),
};
