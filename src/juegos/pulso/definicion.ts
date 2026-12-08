/**
 * Juego 3 · Pulso N-Back (memoria de trabajo).
 *
 * Tarea n-back: llega un estímulo cada pocos segundos y hay que decir si coincide con el de
 * hace N pasos. En la versión doble hay dos canales a la vez: la casilla que se ilumina y el
 * sonido que la acompaña, y cada uno se responde por separado.
 *
 * Curva de dificultad (50 niveles), por tramos:
 *    1-4   1 atrás, solo posición        25-32  3 atrás, solo posición
 *    5-9   1 atrás, posición y sonido    33-40  3 atrás, posición y sonido
 *   10-16  2 atrás, solo posición        41-45  4 atrás, solo posición
 *   17-24  2 atrás, posición y sonido    46-50  4 atrás, posición y sonido
 * Dentro de cada tramo el ritmo se acelera (3,0 s → 2,2 s por estímulo) y aparecen
 * «señuelos»: coincidencias con N−1 o N+1 pasos, que tientan a responder.
 *
 * Aquí el nivel no puede cambiar a media partida (cambiar N rompería la serie), así que la
 * adaptación es de una partida a la siguiente, según la precisión.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { decimal, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsPulso {
  /** Cuántos pasos atrás hay que comparar. */
  n: number;
  /** Dos canales (posición y sonido) en vez de uno. */
  doble: boolean;
  /** Tiempo entre estímulos (ms). */
  intervalo: number;
  /** Probabilidad de señuelo (coincide con N±1) en los ensayos sin coincidencia. */
  senuelos: number;
}

/** Tramos: [primer nivel, último nivel, N, doble]. */
const TRAMOS: ReadonlyArray<readonly [number, number, number, boolean]> = [
  [1, 4, 1, false],
  [5, 9, 1, true],
  [10, 16, 2, false],
  [17, 24, 2, true],
  [25, 32, 3, false],
  [33, 40, 3, true],
  [41, 45, 4, false],
  [46, 50, 4, true],
];

export function nivelesPulso(nivel: number): ParamsPulso {
  const tramo = TRAMOS.find(([desde, hasta]) => nivel >= desde && nivel <= hasta) ?? TRAMOS[TRAMOS.length - 1]!;
  const [desde, hasta, n, doble] = tramo;
  const k = hasta === desde ? 1 : (nivel - desde) / (hasta - desde);
  return {
    n,
    doble,
    intervalo: Math.round((3000 - 800 * k) / 50) * 50,
    senuelos: Math.round(0.2 * k * 100) / 100,
  };
}

/** Proporción de coincidencias en cada canal. */
export const TASA_OBJETIVOS = 0.3;
/** Valores distintos por canal (8 casillas, 8 sonidos). */
export const VALORES = 8;

/**
 * Genera una serie para un canal: cada elemento coincide con el de N pasos atrás con
 * probabilidad `objetivos`; si no, a veces es un señuelo (coincide con N−1 o N+1) y, en el
 * resto de casos, un valor que no coincide con el de N atrás.
 */
export function generarSerie(azar: Azar, longitud: number, n: number, objetivos: number, senuelos: number): number[] {
  const serie: number[] = [];
  for (let i = 0; i < longitud; i++) {
    if (i < n) {
      serie.push(azar.entero(0, VALORES - 1));
      continue;
    }
    const atras = serie[i - n]!;
    if (azar.probabilidad(objetivos)) {
      serie.push(atras);
      continue;
    }
    let valor = -1;
    if (azar.probabilidad(senuelos)) {
      const candidatos: number[] = [];
      if (n > 1) candidatos.push(serie[i - n + 1]!);
      if (i - n - 1 >= 0) candidatos.push(serie[i - n - 1]!);
      const validos = candidatos.filter((c) => c !== atras);
      if (validos.length > 0) valor = azar.elegir(validos);
    }
    if (valor < 0) {
      valor = azar.entero(0, VALORES - 2);
      if (valor >= atras) valor++;
    }
    serie.push(valor);
  }
  return serie;
}

export const pulso: GameDefinition<ParamsPulso> = {
  id: 'pulso',
  numero: 3,
  nombre: 'Pulso N-Back',
  categoria: 'memoria',
  area: 'memoria',
  otrasAreas: ['atencion'],
  lema: '¿Coincide con lo de hace N pasos?',
  descripcion:
    'Una casilla se ilumina a cada pulso. Pulsa «Posición» si es la misma que hace N pasos. En los niveles dobles suena además un sonido: pulsa «Sonido» si es el mismo que hace N pasos.',
  entrena:
    'Memoria de trabajo: mantener una serie en mente e ir actualizándola sin parar. La versión doble añade atención dividida entre vista y oído.',
  base: 'Tarea n-back (Kirchner, 1958) y su versión doble (Jaeggi y colaboradores).',
  instrucciones: [
    'Recuerda en qué casilla se ha iluminado cada pulso.',
    'Pulsa «Posición» cuando sea la misma casilla que hace N pulsos.',
    'Si no coincide, no pulses nada.',
  ],
  controles: { tactil: 'Botones «Posición» y «Sonido»', teclado: 'A posición · L sonido' },
  duracion: 90,
  sonido: {
    ambiente: 'silencio',
    musica: 'ninguna',
    nota: 'Sin música ni ambiente: en los niveles dobles hay que distinguir bien los sonidos.',
  },
  adaptacion: 'partida',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 40, premio: 4, castigo: 5 },
  ensayosZen: 20,
  aciertosTutorial: 2,
  niveles: nivelesPulso,
  columnas: [
    { titulo: 'N', valor: (p) => `${p.n} atrás` },
    { titulo: 'Canales', valor: (p) => (p.doble ? 'Posición y sonido' : 'Solo posición') },
    { titulo: 'Ritmo', valor: (p) => segundos(p.intervalo, 2) },
    { titulo: 'Señuelos', valor: (p) => (p.senuelos === 0 ? 'Sin señuelos' : `${porcentaje(p.senuelos)} señuelos`) },
  ],
  metricas: [
    {
      clave: 'dPrima',
      titulo: 'Sensibilidad (d′)',
      formato: (v) => decimal(v, 2),
      ayuda: 'Combina aciertos y falsas alarmas: 0 es responder al azar; por encima de 2, muy bien.',
    },
    { clave: 'aciertosPosicion', titulo: 'Coincidencias de posición', formato: porcentaje },
    { clave: 'aciertosSonido', titulo: 'Coincidencias de sonido', formato: porcentaje },
  ],
  cargar: () => import('./juego'),
};
