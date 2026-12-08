/**
 * Tonalidad compartida por la música, los ambientes tonales y los efectos de sonido.
 *
 * Todo lo que suena con altura definida sale de la misma tónica y de escalas compatibles,
 * así que un acierto nunca "desafina" con la música: los efectos usan la pentatónica
 * (mayor o menor) de la tonalidad vigente, y las rachas suben por esa escala.
 *
 * Este módulo no depende del DOM: lo importan tanto el hilo principal como el worklet.
 */

export type PerfilMusica = 'ninguna' | 'pads' | 'drone' | 'pulso' | 'texturas' | 'piano';

export type Modo = 'mayor' | 'menor';

export const ESCALA_JONICA = [0, 2, 4, 5, 7, 9, 11] as const;
export const ESCALA_LIDIA = [0, 2, 4, 6, 7, 9, 11] as const;
export const ESCALA_DORICA = [0, 2, 3, 5, 7, 9, 10] as const;
export const PENTATONICA_MAYOR = [0, 2, 4, 7, 9] as const;
export const PENTATONICA_MENOR = [0, 3, 5, 7, 10] as const;

/** Carácter (mayor/menor) de cada perfil de música. */
export const MODO_DE_PERFIL: Record<PerfilMusica, Modo> = {
  ninguna: 'mayor',
  pads: 'mayor',
  drone: 'mayor',
  pulso: 'menor',
  texturas: 'mayor',
  piano: 'mayor',
};

/** Escala completa que usa cada perfil para componer. */
export function escalaDePerfil(perfil: PerfilMusica): readonly number[] {
  switch (perfil) {
    case 'pulso':
      return ESCALA_DORICA;
    case 'piano':
      return ESCALA_JONICA;
    default:
      return ESCALA_LIDIA;
  }
}

/** Semitonos del grado `g` de una escala (admite grados negativos y por encima de la octava). */
export function grado(escala: readonly number[], g: number): number {
  const n = escala.length;
  const octava = Math.floor(g / n);
  const i = ((g % n) + n) % n;
  return escala[i]! + 12 * octava;
}

export function midiAHz(nota: number): number {
  return 440 * Math.pow(2, (nota - 69) / 12);
}

/** Tónicas posibles (do, re, mi♭, fa, sol, la en la octava 3). */
export const TONICAS = [48, 50, 51, 53, 55, 57] as const;

/** Tónica del día: cambia de un día a otro para que la app no suene siempre igual. */
export function tonicaDelDia(semilla: number): number {
  return TONICAS[Math.abs(semilla) % TONICAS.length]!;
}

/**
 * Nota (MIDI) del efecto de acierto para una racha dada: sube por la pentatónica de la
 * tonalidad, una nota por acierto, y da la vuelta tras dos octavas y media.
 */
export function notaDeRacha(tonica: number, modo: Modo, racha: number): number {
  const penta = modo === 'menor' ? PENTATONICA_MENOR : PENTATONICA_MAYOR;
  const paso = Math.max(0, racha - 1) % 13;
  return tonica + 12 + grado(penta, paso);
}
