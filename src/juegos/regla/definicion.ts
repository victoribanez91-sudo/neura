/**
 * Juego 16 · Cambio de regla (flexibilidad cognitiva).
 *
 * Paradigma de cambio de tarea con señal: cada figura tiene varios rasgos (color, forma y,
 * más adelante, tamaño) y un rótulo dice a cuál hay que responder. Los dos botones valen
 * para todas las reglas, así que la misma figura pide a veces el botón contrario según la
 * regla que mande. Lo que se mide es el «coste de cambio»: cuánto más se tarda justo después
 * de que la regla cambie que cuando se repite.
 *
 * Curva de dificultad (50 niveles):
 *  - el tiempo para responder baja de 3 s a 1 s;
 *  - la regla cambia cada vez más a menudo (20 % → 50 % de los ensayos);
 *  - el rótulo de la regla se adelanta cada vez menos a la figura (0,8 s → 0) y, desde el
 *    nivel 26, aparece a la vez que ella; a partir de ahí los botones dejan además de
 *    resaltar la fila de la regla en vigor;
 *  - suben las figuras «incongruentes», en las que las reglas piden botones distintos
 *    (50 % → 75 %);
 *  - desde el nivel 30 entra una tercera regla: TAMAÑO.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsRegla {
  /** Tiempo para responder (ms). */
  limite: number;
  /** Probabilidad de que la regla cambie en cada ensayo. */
  cambios: number;
  /** Antelación con la que se ve la regla antes de la figura (ms); 0 = a la vez. */
  aviso: number;
  /** Proporción de figuras en las que las reglas piden botones distintos. */
  incongruentes: number;
  /** Reglas en juego: 2 (color y forma) o 3 (más tamaño). */
  reglas: number;
}

export function nivelesRegla(n: number): ParamsRegla {
  const k = (n - 1) / 49;
  return {
    limite: Math.round((1000 + 2000 * Math.pow(1 - k, 1.5)) / 10) * 10,
    cambios: Math.round(escalar(n, 1, 50, 0.2, 0.5) * 100) / 100,
    aviso: n >= 26 ? 0 : Math.round(escalar(n, 1, 26, 800, 0) / 50) * 50,
    incongruentes: Math.round(escalar(n, 1, 50, 0.5, 0.75) * 100) / 100,
    reglas: n < 30 ? 2 : 3,
  };
}

export type Regla = 'color' | 'forma' | 'tamano';

/** Por orden de aparición: con dos reglas en juego se usan las dos primeras. */
export const REGLAS: readonly Regla[] = ['color', 'forma', 'tamano'];

export const NOMBRE_REGLA: Record<Regla, string> = { color: 'COLOR', forma: 'FORMA', tamano: 'TAMAÑO' };

/**
 * Una figura. En cada rasgo, 0 es el valor del botón izquierdo y 1 el del derecho:
 * color A / color B, círculo / cuadrado, pequeño / grande.
 */
export interface Estimulo {
  color: 0 | 1;
  forma: 0 | 1;
  tamano: 0 | 1;
}

/** Botón correcto (0 = izquierdo, 1 = derecho) para una figura según la regla en vigor. */
export function ladoCorrecto(regla: Regla, e: Estimulo): 0 | 1 {
  return e[regla];
}

/** Regla del ensayo siguiente: con probabilidad `pCambio` pasa a otra de las que están en juego. */
export function siguienteRegla(azar: Azar, actual: Regla, cuantas: number, pCambio: number): Regla {
  const enJuego = REGLAS.slice(0, Math.max(2, Math.min(cuantas, REGLAS.length)));
  if (!enJuego.includes(actual)) return azar.elegir(enJuego);
  if (!azar.probabilidad(pCambio)) return actual;
  return azar.elegir(enJuego.filter((r) => r !== actual));
}

/**
 * Genera una figura. El botón correcto se sortea; cada rasgo irrelevante (de las reglas en
 * juego) apunta al botón contrario con probabilidad `pIncongruente`.
 */
export function generarEstimulo(azar: Azar, regla: Regla, cuantas: number, pIncongruente: number): Estimulo {
  const lado: 0 | 1 = azar.probabilidad(0.5) ? 1 : 0;
  const contrario: 0 | 1 = lado === 1 ? 0 : 1;
  const e: Estimulo = { color: lado, forma: lado, tamano: lado };
  const enJuego = Math.max(2, Math.min(cuantas, REGLAS.length));
  for (let i = 0; i < enJuego; i++) {
    const r = REGLAS[i]!;
    if (r !== regla && azar.probabilidad(pIncongruente)) e[r] = contrario;
  }
  return e;
}

/** ¿Alguna otra regla en juego pediría el botón contrario para esta figura? */
export function esIncongruente(regla: Regla, e: Estimulo, cuantas: number): boolean {
  const enJuego = Math.max(2, Math.min(cuantas, REGLAS.length));
  for (let i = 0; i < enJuego; i++) {
    const r = REGLAS[i]!;
    if (r !== regla && e[r] !== e[regla]) return true;
  }
  return false;
}

export const regla: GameDefinition<ParamsRegla> = {
  id: 'regla',
  numero: 16,
  nombre: 'Cambio de regla',
  categoria: 'flexibilidad',
  area: 'flexibilidad',
  otrasAreas: ['atencion'],
  lema: 'Responde según la regla que mande en cada momento.',
  descripcion:
    'Cada figura tiene un color y una forma. Un rótulo dice qué regla manda: con COLOR respondes al color; con FORMA, a la forma. La regla cambia cuando menos lo esperas y, en niveles altos, se suma una tercera: TAMAÑO.',
  entrena:
    'Flexibilidad cognitiva: cambiar de criterio con rapidez y soltar la regla anterior, que es lo que más cuesta.',
  base: 'Paradigma de cambio de tarea con señal (task switching).',
  instrucciones: [
    'Mira el rótulo: dice qué regla manda, COLOR o FORMA.',
    'Pulsa el botón que corresponde a la figura según esa regla.',
    'La regla cambia de vez en cuando: no te dejes llevar por la anterior.',
  ],
  controles: { tactil: 'Toca el botón izquierdo o el derecho', teclado: 'Flechas ← y →' },
  duracion: 75,
  adaptacion: 'ensayo',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 30, premio: 1.3, castigo: 3 },
  ensayosZen: 40,
  aciertosTutorial: 4,
  niveles: nivelesRegla,
  columnas: [
    { titulo: 'Tiempo', valor: (p) => segundos(p.limite, 2) },
    { titulo: 'Cambios', valor: (p) => `${porcentaje(p.cambios)} de cambios` },
    { titulo: 'Aviso', valor: (p) => (p.aviso === 0 ? 'Sin aviso previo' : `Aviso ${milisegundos(p.aviso)} antes`) },
    { titulo: 'Reglas', valor: (p) => `${p.reglas} reglas` },
  ],
  metricas: [
    {
      clave: 'costeCambio',
      titulo: 'Coste de cambio',
      formato: milisegundos,
      ayuda: 'Lo que tardas de más justo después de que cambie la regla. Cuanto menor, más flexible.',
      menorEsMejor: true,
    },
    { clave: 'precisionCambio', titulo: 'Aciertos tras un cambio', formato: porcentaje },
  ],
  cargar: () => import('./juego'),
};
