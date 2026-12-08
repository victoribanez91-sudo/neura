/**
 * Juego 9 · Tinta (atención selectiva e inhibición).
 *
 * Tarea de Stroop: aparece el nombre de un color escrito con tinta de un color, y hay que
 * responder con el color de la TINTA. Leer es automático, así que cuando la palabra y la
 * tinta no coinciden (incongruentes) hay que frenar la lectura para contestar bien. Lo que
 * se tarda de más en esos ensayos es el «efecto Stroop».
 *
 * Curva de dificultad (50 niveles):
 *  - el tiempo para responder baja de 3 s a 0,9 s;
 *  - suben los ensayos incongruentes (40 % → 80 %);
 *  - hay más colores entre los que elegir: 3 (niveles 1-9), 4 (10-24), 5 (25-36) y 6 (37-50);
 *  - desde el nivel 28, algunas palabras llegan dentro de un MARCO y entonces la regla se
 *    invierte: se responde a lo que la palabra DICE (10 % → 30 % de los ensayos). Hay que
 *    mirar primero si hay marco y cambiar de regla al vuelo.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsTinta {
  /** Tiempo para responder (ms). */
  limite: number;
  /** Proporción de ensayos en los que palabra y tinta no coinciden. */
  incongruentes: number;
  /** Colores en juego (3-6). */
  colores: number;
  /** Proporción de ensayos con marco (se responde a la palabra, no a la tinta). */
  inversos: number;
}

export function nivelesTinta(n: number): ParamsTinta {
  const k = (n - 1) / 49;
  return {
    limite: Math.round((900 + 2100 * Math.pow(1 - k, 1.5)) / 10) * 10,
    incongruentes: Math.round(escalar(n, 1, 50, 0.4, 0.8) * 100) / 100,
    colores: n < 10 ? 3 : n < 25 ? 4 : n < 37 ? 5 : 6,
    inversos: n < 28 ? 0 : Math.round(escalar(n, 28, 50, 0.1, 0.3) * 100) / 100,
  };
}

/** Un ensayo: qué palabra se lee, con qué tinta está escrita y qué regla manda. */
export interface EnsayoTinta {
  /** Índice del color que NOMBRA la palabra. */
  palabra: number;
  /** Índice del color de la tinta. */
  tinta: number;
  /** Con marco: se responde a la palabra. */
  inverso: boolean;
}

/** Respuesta correcta (índice de color) de un ensayo. */
export function respuestaTinta(e: EnsayoTinta): number {
  return e.inverso ? e.palabra : e.tinta;
}

/**
 * Genera un ensayo. Los ensayos con marco son siempre incongruentes (si palabra y tinta
 * coincidieran, la regla daría igual) y nunca se repite exactamente el estímulo anterior.
 */
export function generarEnsayoTinta(
  azar: Azar,
  p: ParamsTinta,
  previo: EnsayoTinta | null,
  forzarCongruente = false,
): EnsayoTinta {
  const n = Math.max(2, p.colores);
  for (let intento = 0; ; intento++) {
    const inverso = !forzarCongruente && azar.probabilidad(p.inversos);
    const congruente = forzarCongruente || (!inverso && !azar.probabilidad(p.incongruentes));
    const tinta = azar.entero(0, n - 1);
    const palabra = congruente ? tinta : (tinta + azar.entero(1, n - 1)) % n;
    const repetido = previo !== null && previo.palabra === palabra && previo.tinta === tinta && previo.inverso === inverso;
    if (!repetido || intento >= 8) return { palabra, tinta, inverso };
  }
}

export const tinta: GameDefinition<ParamsTinta> = {
  id: 'tinta',
  numero: 9,
  nombre: 'Tinta',
  categoria: 'atencion',
  area: 'atencion',
  otrasAreas: ['flexibilidad'],
  lema: 'Di el color de la tinta, no lo que pone.',
  descripcion:
    'Aparece el nombre de un color escrito con tinta de un color. Elige el color de la tinta lo más rápido que puedas, aunque la palabra diga otra cosa. En niveles altos, si la palabra llega dentro de un marco, toca responder a lo que dice.',
  entrena:
    'Atención selectiva e inhibición: responder a lo que se pide frenando una respuesta automática, como es leer.',
  base: 'Tarea de Stroop (1935), con ensayos de regla invertida en los niveles altos.',
  instrucciones: [
    'Fíjate en el color de la tinta.',
    'Toca el botón de ese color.',
    'No hagas caso a lo que dice la palabra: muchas veces no coincide.',
  ],
  controles: { tactil: 'Toca el color', teclado: 'Teclas 1-6 (o S D F J K L)' },
  duracion: 75,
  adaptacion: 'ensayo',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 30, premio: 0.9, castigo: 3 },
  ensayosZen: 40,
  niveles: nivelesTinta,
  columnas: [
    { titulo: 'Tiempo', valor: (p) => segundos(p.limite, 2) },
    { titulo: 'Colores', valor: (p) => `${p.colores} colores` },
    { titulo: 'Incongruentes', valor: (p) => `${porcentaje(p.incongruentes)} no coinciden` },
    { titulo: 'Marco', valor: (p) => (p.inversos === 0 ? 'Sin marco' : `${porcentaje(p.inversos)} con marco`) },
  ],
  metricas: [
    {
      clave: 'efectoStroop',
      titulo: 'Efecto Stroop',
      formato: milisegundos,
      ayuda: 'Lo que tardas de más cuando la palabra y la tinta no coinciden. Cuanto menor, mejor frenas la lectura.',
      menorEsMejor: true,
    },
    { clave: 'precisionIncongruente', titulo: 'Aciertos cuando no coinciden', formato: porcentaje },
    {
      clave: 'precisionMarco',
      titulo: 'Aciertos con marco',
      formato: porcentaje,
      ayuda: 'Ensayos en los que había que responder a la palabra en vez de a la tinta.',
    },
  ],
  cargar: () => import('./juego'),
};
