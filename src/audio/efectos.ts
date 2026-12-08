/**
 * Efectos de sonido y estímulos auditivos, descritos como listas de notas para el
 * sintetizador del worklet. Todo sale de la tonalidad vigente (tónica + modo), así que los
 * efectos siempre "afinan" con la música y con los ambientes tonales.
 *
 * Son funciones puras (sin Web Audio): el motor las convierte en mensajes al worklet.
 */
import type { NotaProgramada } from './tipos';
import {
  PENTATONICA_MAYOR,
  PENTATONICA_MENOR,
  grado,
  midiAHz,
  notaDeRacha,
  type Modo,
} from './tonalidad';
import { ONDA_CUADRADA, ONDA_RUIDO, ONDA_SENO, ONDA_TRIANGULO } from './worklet/sinte';

export type NombreEfecto =
  | 'toque'
  | 'navegar'
  | 'atras'
  | 'acierto'
  | 'fallo'
  | 'omision'
  | 'aparece'
  | 'cuenta'
  | 'ya'
  | 'fin'
  | 'record'
  | 'estrella'
  | 'sube'
  | 'baja'
  | 'racha'
  | 'logro'
  | 'pausa'
  | 'reanudar'
  | 'tic'
  | 'colocar'
  | 'girar'
  | 'campana'
  | 'inspira'
  | 'espira'
  | 'manten';

export interface OpcionesEfecto {
  /** Racha de aciertos (sube el tono del acierto). */
  racha?: number;
  /** Posición en el estéreo, -1…1 (p. ej. dónde apareció el estímulo). */
  pan?: number;
  /** Multiplicador de volumen (1 = normal). */
  volumen?: number;
  /** Índice dentro de una serie (estrella 0-2, cuenta atrás 3-2-1…). */
  indice?: number;
  /** Duración en segundos para los efectos largos (respiración). */
  duracion?: number;
}

export interface Tonalidad {
  tonica: number;
  modo: Modo;
}

/** Efectos que merecen que la música y el ambiente bajen un momento. */
export const EFECTOS_DESTACADOS: ReadonlySet<NombreEfecto> = new Set(['record', 'logro', 'fin', 'sube', 'campana']);

function penta(t: Tonalidad, g: number, octava = 1): number {
  return midiAHz(t.tonica + 12 * octava + grado(t.modo === 'menor' ? PENTATONICA_MENOR : PENTATONICA_MAYOR, g));
}

/** Campanita de marimba/FM: el timbre base de los aciertos. */
function campanita(frec: number, vel: number, pan: number, t = 0, largo = 1): NotaProgramada {
  return {
    frec,
    dur: 0.05,
    vel,
    pan,
    t,
    onda: ONDA_SENO,
    fm: 1.3,
    fmRazon: 2,
    fmCaida: 0.07,
    fmFinal: 0.08,
    parcial: 0.06,
    parcialRazon: 4,
    a: 0.002,
    d: 0.24 * largo,
    s: 0,
    r: 0.22 * largo,
    rev: 0.28,
  };
}

export function notasDeEfecto(nombre: NombreEfecto, t: Tonalidad, o: OpcionesEfecto = {}): NotaProgramada[] {
  const v = o.volumen ?? 1;
  const pan = o.pan ?? 0;
  const racha = o.racha ?? 0;
  switch (nombre) {
    case 'toque':
      return [{ frec: 1250, dur: 0.01, vel: 0.07 * v, pan, onda: ONDA_SENO, barrido: 5, tBarrido: 0.018, a: 0.001, d: 0.035, s: 0, r: 0.03, rev: 0.08 }];

    case 'navegar':
      return [{ frec: 1, dur: 0.06, vel: 0.05 * v, onda: ONDA_RUIDO, corte: 3600, corteIni: 500, tCorte: 0.11, q: 1.1, a: 0.035, d: 0.1, s: 0, r: 0.14, rev: 0.25 }];

    case 'atras':
      return [{ frec: 1, dur: 0.05, vel: 0.045 * v, onda: ONDA_RUIDO, corte: 500, corteIni: 3000, tCorte: 0.1, q: 1.1, a: 0.02, d: 0.1, s: 0, r: 0.12, rev: 0.25 }];

    case 'acierto': {
      const nota = notaDeRacha(t.tonica, t.modo, racha);
      const notas = [campanita(midiAHz(nota), 0.2 * v, pan)];
      // Con racha, un brillo una octava arriba; cada 10 aciertos, un pequeño adorno.
      if (racha >= 5) notas.push(campanita(midiAHz(nota + 12), 0.06 * v, pan, 0.02));
      if (racha > 0 && racha % 10 === 0) {
        notas.push(campanita(midiAHz(nota + 7), 0.09 * v, pan - 0.3, 0.07));
        notas.push(campanita(midiAHz(nota + 12), 0.09 * v, pan + 0.3, 0.14));
      }
      return notas;
    }

    case 'fallo':
      // Grave, redondo y corto: informa sin castigar.
      return [
        { frec: midiAHz(t.tonica - 5), dur: 0.07, vel: 0.2 * v, pan, onda: ONDA_TRIANGULO, barrido: 2, tBarrido: 0.1, corte: 620, q: 0.7, a: 0.004, d: 0.16, s: 0, r: 0.12, rev: 0.12 },
        { frec: midiAHz(t.tonica - 6), dur: 0.05, vel: 0.1 * v, pan, onda: ONDA_SENO, a: 0.004, d: 0.14, s: 0, r: 0.1, rev: 0.1 },
      ];

    case 'omision':
      return [
        { frec: penta(t, 2, 0), dur: 0.06, vel: 0.1 * v, pan, onda: ONDA_SENO, a: 0.006, d: 0.12, s: 0, r: 0.1, rev: 0.2 },
        { frec: penta(t, 0, 0), dur: 0.08, vel: 0.1 * v, pan, t: 0.09, onda: ONDA_SENO, a: 0.006, d: 0.16, s: 0, r: 0.12, rev: 0.2 },
      ];

    case 'aparece':
      return [{ frec: 880, dur: 0.008, vel: 0.035 * v, pan, onda: ONDA_SENO, a: 0.001, d: 0.03, s: 0, r: 0.03, rev: 0.15 }];

    case 'cuenta':
      return [{ frec: penta(t, 0, 1), dur: 0.06, vel: 0.15 * v, onda: ONDA_SENO, parcial: 0.1, parcialRazon: 2, a: 0.003, d: 0.14, s: 0, r: 0.12, rev: 0.25 }];

    case 'ya':
      return [
        { frec: penta(t, 0, 2), dur: 0.12, vel: 0.16 * v, onda: ONDA_SENO, parcial: 0.1, parcialRazon: 2, a: 0.003, d: 0.3, s: 0, r: 0.25, rev: 0.35 },
        { frec: penta(t, 3, 1), dur: 0.12, vel: 0.1 * v, onda: ONDA_SENO, a: 0.003, d: 0.3, s: 0, r: 0.25, rev: 0.35 },
      ];

    case 'fin':
      return [0, 1, 2].map((k) => campanita(penta(t, [3, 1, 0][k]!, 1), 0.13 * v, [-0.3, 0.3, 0][k]!, k * 0.13, 2.2));

    case 'record': {
      const notas: NotaProgramada[] = [];
      const grados = [0, 2, 3, 5, 7, 10];
      for (let k = 0; k < grados.length; k++) {
        notas.push(campanita(penta(t, grados[k]!, 1), 0.15 * v, -0.6 + k * 0.24, k * 0.075, 2));
      }
      // Destello final.
      notas.push({ frec: penta(t, 10, 2), dur: 0.3, vel: 0.05 * v, t: 0.5, onda: ONDA_SENO, fm: 2.5, fmRazon: 3.01, fmCaida: 0.8, fmFinal: 0.1, a: 0.01, d: 1.6, s: 0, r: 1.6, rev: 0.8 });
      return notas;
    }

    case 'estrella': {
      const i = o.indice ?? 0;
      return [campanita(penta(t, [0, 2, 5][Math.min(2, i)]!, 2), 0.14 * v, [-0.35, 0, 0.35][Math.min(2, i)]!, 0, 2.4)];
    }

    case 'sube':
      return [campanita(penta(t, 2, 1), 0.13 * v, -0.2, 0, 1.4), campanita(penta(t, 4, 1), 0.13 * v, 0.2, 0.1, 1.4), campanita(penta(t, 7, 1), 0.12 * v, 0, 0.2, 2)];

    case 'baja':
      return [
        { frec: penta(t, 3, 0), dur: 0.08, vel: 0.1 * v, onda: ONDA_SENO, a: 0.006, d: 0.18, s: 0, r: 0.15, rev: 0.25 },
        { frec: penta(t, 1, 0), dur: 0.1, vel: 0.1 * v, t: 0.11, onda: ONDA_SENO, a: 0.006, d: 0.22, s: 0, r: 0.18, rev: 0.25 },
      ];

    case 'racha': {
      const base = Math.min(8, Math.floor(racha / 5));
      return [0, 1, 2].map((k) => campanita(penta(t, base + k * 2, 2), 0.07 * v, pan + (k - 1) * 0.35, k * 0.045, 1.3));
    }

    case 'logro': {
      const notas = [0, 2, 4, 5].map((g, k) => campanita(penta(t, g, 1), 0.14 * v, -0.4 + k * 0.27, k * 0.1, 2));
      for (const [k, g] of [0, 2, 4].entries()) {
        notas.push({ frec: penta(t, g, 1), dur: 0.5, vel: 0.07 * v, t: 0.42, pan: -0.4 + k * 0.4, onda: ONDA_TRIANGULO, a: 0.02, d: 1.2, s: 0.2, r: 1.2, rev: 0.6 });
      }
      return notas;
    }

    case 'pausa':
      return [
        { frec: penta(t, 2, 1), dur: 0.05, vel: 0.08 * v, onda: ONDA_SENO, a: 0.004, d: 0.1, s: 0, r: 0.1, rev: 0.2 },
        { frec: penta(t, 0, 1), dur: 0.06, vel: 0.08 * v, t: 0.08, onda: ONDA_SENO, a: 0.004, d: 0.12, s: 0, r: 0.1, rev: 0.2 },
      ];

    case 'reanudar':
      return [
        { frec: penta(t, 0, 1), dur: 0.05, vel: 0.08 * v, onda: ONDA_SENO, a: 0.004, d: 0.1, s: 0, r: 0.1, rev: 0.2 },
        { frec: penta(t, 2, 1), dur: 0.06, vel: 0.08 * v, t: 0.08, onda: ONDA_SENO, a: 0.004, d: 0.12, s: 0, r: 0.1, rev: 0.2 },
      ];

    case 'tic':
      return [{ frec: 1500, dur: 0.006, vel: 0.05 * v, pan, onda: ONDA_TRIANGULO, a: 0.001, d: 0.02, s: 0, r: 0.02, rev: 0.1 }];

    case 'colocar':
      return [
        { frec: 170, dur: 0.015, vel: 0.22 * v, pan, onda: ONDA_TRIANGULO, barrido: 6, tBarrido: 0.025, a: 0.001, d: 0.07, s: 0, r: 0.05, rev: 0.12 },
        { frec: 1, dur: 0.008, vel: 0.05 * v, pan, onda: ONDA_RUIDO, corte: 2200, q: 0.8, a: 0.001, d: 0.02, s: 0, r: 0.02, rev: 0.1 },
      ];

    case 'girar':
      return [{ frec: 1, dur: 0.04, vel: 0.04 * v, pan, onda: ONDA_RUIDO, corte: 2600, corteIni: 900, tCorte: 0.07, q: 2, a: 0.015, d: 0.06, s: 0, r: 0.08, rev: 0.2 }];

    case 'campana':
      return [
        { frec: penta(t, 0, 1), dur: 0.1, vel: 0.2 * v, onda: ONDA_SENO, fm: 3.2, fmRazon: 1.41, fmCaida: 1.4, fmFinal: 0.08, parcial: 0.12, parcialRazon: 2.76, a: 0.003, d: 3.4, s: 0, r: 3.2, rev: 0.7 },
        { frec: penta(t, 0, 0), dur: 0.1, vel: 0.1 * v, onda: ONDA_SENO, a: 0.005, d: 2.6, s: 0, r: 2.6, rev: 0.6 },
      ];

    case 'inspira':
    case 'espira': {
      // Un soplo que se abre (inspirar) o se cierra (espirar), con una nota muy tenue debajo.
      const dur = o.duracion ?? 4;
      const entra = nombre === 'inspira';
      return [
        { frec: 1, dur: dur * 0.85, vel: 0.045 * v, onda: ONDA_RUIDO, corte: entra ? 1900 : 320, corteIni: entra ? 320 : 1900, tCorte: dur * 0.9, q: 1.4, a: dur * 0.7, d: 0.4, s: 0.9, r: dur * 0.3, rev: 0.5 },
        { frec: penta(t, entra ? 3 : 0, 0), dur: dur * 0.8, vel: 0.035 * v, onda: ONDA_SENO, parcial: 0.15, parcialRazon: 2, a: dur * 0.5, d: 0.5, s: 0.9, r: dur * 0.4, rev: 0.6 },
      ];
    }

    case 'manten':
      return [{ frec: penta(t, 0, 1), dur: 0.05, vel: 0.05 * v, onda: ONDA_SENO, a: 0.01, d: 0.5, s: 0, r: 0.5, rev: 0.6 }];
  }
}

// ───────────────────────── Estímulos auditivos de los juegos ─────────────────────────

/**
 * Tono de una "tecla" (Eco y otros juegos de secuencias): `indice` recorre la pentatónica.
 * Timbre de piano eléctrico: ataque claro, fácil de localizar en el tiempo.
 */
export function tonoDeTecla(t: Tonalidad, indice: number, pan = 0, vel = 0.3): NotaProgramada[] {
  return [
    { frec: penta(t, indice, 0), dur: 0.26, vel, pan, onda: ONDA_SENO, fm: 1.5, fmRazon: 1, fmCaida: 0.22, fmFinal: 0.12, parcial: 0.07, parcialRazon: 3, a: 0.003, d: 0.5, s: 0.15, r: 0.22, rev: 0.22 },
  ];
}

/** Número de sonidos distintos del canal auditivo del n-back. */
export const SONIDOS_NBACK = 8;

/** Nombre de cada sonido del n-back (para el tutorial y la accesibilidad). */
export const NOMBRE_SONIDO_NBACK = [
  'Marimba grave',
  'Marimba aguda',
  'Campana grave',
  'Campana aguda',
  'Pitido grave',
  'Pitido agudo',
  'Soplo grave',
  'Soplo agudo',
] as const;

/**
 * Sonido `indice` (0-7) del n-back auditivo: cuatro timbres muy distintos entre sí, cada
 * uno en dos registros. Pensados para reconocerse sin entrenamiento musical.
 */
export function sonidoNBack(t: Tonalidad, indice: number, vel = 0.3): NotaProgramada[] {
  const agudo = indice % 2 === 1;
  switch (Math.floor(indice / 2) % 4) {
    case 0: // Marimba
      return [{ frec: penta(t, agudo ? 5 : 0, 0), dur: 0.05, vel, onda: ONDA_SENO, fm: 1.6, fmRazon: 3.5, fmCaida: 0.04, fmFinal: 0.02, a: 0.002, d: 0.3, s: 0, r: 0.25, rev: 0.15 }];
    case 1: // Campana
      return [{ frec: penta(t, agudo ? 7 : 2, 1), dur: 0.05, vel: vel * 0.8, onda: ONDA_SENO, fm: 3, fmRazon: 1.41, fmCaida: 0.5, fmFinal: 0.2, a: 0.002, d: 0.7, s: 0, r: 0.6, rev: 0.3 }];
    case 2: // Pitido
      return [{ frec: penta(t, agudo ? 8 : 3, 1), dur: 0.2, vel: vel * 0.32, onda: ONDA_CUADRADA, corte: 2600, q: 0.7, a: 0.004, d: 0.05, s: 0.9, r: 0.04, rev: 0.1 }];
    default: // Soplo
      return [{ frec: 1, dur: 0.24, vel: vel * 0.9, onda: ONDA_RUIDO, corte: agudo ? 5200 : 700, q: agudo ? 3 : 2.2, a: 0.02, d: 0.1, s: 0.8, r: 0.12, rev: 0.15 }];
  }
}
