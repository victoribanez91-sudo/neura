/**
 * Colores del escenario de juego. El escenario es siempre oscuro (también con el tema claro)
 * para que el contraste y las condiciones de medición sean idénticos para todo el mundo.
 */

export const FONDO = 0x06070c;
export const TINTA = 0xf2f4fa;
export const TENUE = 0x9aa3b8;
export const APAGADO = 0x5b6377;
export const PANEL = 0x161a28;
export const PANEL_CLARO = 0x222a3d;
export const BORDE = 0x343c53;
export const ACIERTO = 0x4ade80;
export const FALLO = 0xff6b6b;
export const AVISO = 0xfbbf24;

export type IdColor = 'rojo' | 'azul' | 'verde' | 'amarillo' | 'morado' | 'naranja' | 'cian' | 'rosa';

/** Formas con las que se refuerza cada color en modo daltónico (nunca solo color). */
export type MarcaColor = 'circulo' | 'cuadrado' | 'triangulo' | 'rombo' | 'estrella' | 'hexagono' | 'cruz' | 'pentagono';

export interface ColorEstimulo {
  id: IdColor;
  /** Nombre en español, en masculino singular («ROJO»). */
  nombre: string;
  /** Color vivo de la paleta normal. */
  normal: number;
  /** Equivalente de la paleta segura para daltonismo (Okabe-Ito adaptada a fondo oscuro). */
  seguro: number;
  marca: MarcaColor;
}

/**
 * Colores de los estímulos. Los cuatro primeros son los más distintos entre sí: los juegos
 * que usan pocos colores toman siempre los primeros de la lista.
 */
export const COLORES: readonly ColorEstimulo[] = [
  { id: 'rojo', nombre: 'Rojo', normal: 0xff5a5f, seguro: 0xd55e00, marca: 'cuadrado' },
  { id: 'azul', nombre: 'Azul', normal: 0x4d8dff, seguro: 0x3a8fe6, marca: 'circulo' },
  { id: 'verde', nombre: 'Verde', normal: 0x3ddc84, seguro: 0x00b88a, marca: 'triangulo' },
  { id: 'amarillo', nombre: 'Amarillo', normal: 0xffd23f, seguro: 0xf0e442, marca: 'estrella' },
  { id: 'morado', nombre: 'Morado', normal: 0xb07cff, seguro: 0xcc79a7, marca: 'rombo' },
  { id: 'naranja', nombre: 'Naranja', normal: 0xff9f43, seguro: 0xe69f00, marca: 'hexagono' },
  { id: 'cian', nombre: 'Cian', normal: 0x3dd6e8, seguro: 0x7cc8f2, marca: 'cruz' },
  { id: 'rosa', nombre: 'Rosa', normal: 0xff7ac3, seguro: 0xf4f4f4, marca: 'pentagono' },
];

export function colorDe(c: ColorEstimulo, daltonico: boolean): number {
  return daltonico ? c.seguro : c.normal;
}

/** Mezcla lineal de dos colores 0xRRGGBB. */
export function mezclarColor(a: number, b: number, t: number): number {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return (r << 16) | (g << 8) | bl;
}

export function aclarar(c: number, t: number): number {
  return mezclarColor(c, 0xffffff, t);
}

export function oscurecer(c: number, t: number): number {
  return mezclarColor(c, 0x000000, t);
}

/** '#rrggbb' → 0xRRGGBB. */
export function numeroDeColor(css: string): number {
  return parseInt(css.replace('#', ''), 16);
}

/** 0xRRGGBB → '#rrggbb'. */
export function cssDeColor(c: number): string {
  return '#' + (c & 0xffffff).toString(16).padStart(6, '0');
}
