/**
 * Juego 6 · Flechas (atención selectiva).
 *
 * Tarea de flancos de Eriksen: responder a la dirección de la flecha central ignorando las
 * de alrededor, que unas veces coinciden con ella (congruentes) y otras apuntan al lado
 * contrario (incongruentes). La diferencia de tiempo entre ambos casos es el «efecto de
 * flancos», la medida clásica de cuánto cuesta filtrar la interferencia.
 *
 * Curva de dificultad (50 niveles):
 *  - el tiempo para responder baja de 2,4 s a 0,65 s (más rápido al principio, luego fino);
 *  - suben los ensayos incongruentes (30 % → 60 %) y desaparecen los neutros;
 *  - más flancos por lado (1 → 2 → 3) y, desde el nivel 34, filas de flancos encima y debajo;
 *  - desde el 14 la fila aparece en un sitio distinto cada vez (hay que encontrarla);
 *  - desde el 22 las flechas se ven solo un instante (0,5 s → 0,15 s).
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsFlechas {
  /** Tiempo para responder (ms). */
  limite: number;
  /** Proporción de ensayos incongruentes. */
  incongruentes: number;
  /** Proporción de ensayos neutros (flancos sin dirección). */
  neutros: number;
  /** Flancos a cada lado de la flecha central. */
  flancos: number;
  /** Filas de flechas (1 o 3). */
  filas: number;
  /** Tiempo que se ven las flechas (ms); 0 = hasta responder. */
  exposicion: number;
  /** Cuánto puede desplazarse la fila respecto al centro (unidades del tablero). */
  desplazamiento: number;
  /** Pausa entre ensayos (ms). */
  pausa: number;
}

export function nivelesFlechas(n: number): ParamsFlechas {
  const k = (n - 1) / 49;
  return {
    limite: Math.round((650 + 1750 * Math.pow(1 - k, 1.6)) / 10) * 10,
    incongruentes: Math.round(escalar(n, 1, 50, 0.3, 0.6) * 100) / 100,
    neutros: Math.round(escalar(n, 1, 20, 0.3, 0) * 100) / 100,
    flancos: n < 10 ? 1 : n < 28 ? 2 : 3,
    filas: n < 34 ? 1 : 3,
    exposicion: n < 22 ? 0 : Math.round(escalar(n, 22, 50, 500, 150) / 10) * 10,
    desplazamiento: n < 14 ? 0 : Math.round(escalar(n, 14, 50, 60, 260)),
    pausa: Math.round(escalar(n, 1, 50, 700, 380) / 10) * 10,
  };
}

export const flechas: GameDefinition<ParamsFlechas> = {
  id: 'flechas',
  numero: 6,
  nombre: 'Flechas',
  categoria: 'atencion',
  area: 'atencion',
  otrasAreas: ['velocidad'],
  lema: 'Responde a la flecha del centro e ignora las demás.',
  descripcion:
    'Aparece una fila de flechas. Indica hacia dónde apunta la del centro lo más rápido que puedas. Las de los lados intentarán despistarte.',
  entrena:
    'Atención selectiva y control de la interferencia: quedarte con lo relevante cuando lo que lo rodea empuja hacia otra respuesta.',
  base: 'Tarea de flancos de Eriksen.',
  instrucciones: [
    'Mira solo la flecha del centro.',
    'Pulsa el lado hacia el que apunta.',
    'Las de alrededor a veces señalan al lado contrario: ignóralas.',
  ],
  controles: { tactil: 'Toca ← o →', teclado: 'Flechas ← y →' },
  duracion: 75,
  adaptacion: 'ensayo',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 30, premio: 1.2, castigo: 3 },
  ensayosZen: 40,
  niveles: nivelesFlechas,
  columnas: [
    { titulo: 'Tiempo', valor: (p) => segundos(p.limite, 2) },
    { titulo: 'Incongruentes', valor: (p) => porcentaje(p.incongruentes) },
    { titulo: 'Flancos', valor: (p) => `${p.flancos * 2}${p.filas > 1 ? ' ×3 filas' : ''}` },
    { titulo: 'Exposición', valor: (p) => (p.exposicion === 0 ? 'Fija' : milisegundos(p.exposicion)) },
  ],
  metricas: [
    {
      clave: 'efectoFlancos',
      titulo: 'Efecto de flancos',
      formato: milisegundos,
      ayuda: 'Lo que te frenan las flechas que apuntan al lado contrario. Cuanto menor, mejor filtras.',
      menorEsMejor: true,
    },
    { clave: 'trCongruente', titulo: 'Con flancos a favor', formato: milisegundos, menorEsMejor: true },
    { clave: 'trIncongruente', titulo: 'Con flancos en contra', formato: milisegundos, menorEsMejor: true },
  ],
  cargar: () => import('./juego'),
};
