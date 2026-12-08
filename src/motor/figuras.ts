/**
 * Figuras vectoriales de los juegos, dibujadas por código sobre un `Graphics` de PixiJS.
 *
 * Todas tienen una silueta inconfundible y varios tipos de relleno (sólido, hueco, tenue,
 * con punto): así un juego puede distinguir estímulos por forma y relleno además de por
 * color, y ninguno depende solo del color.
 */
import type { Graphics } from 'pixi.js';

export type Forma =
  | 'circulo'
  | 'cuadrado'
  | 'triangulo'
  | 'rombo'
  | 'estrella'
  | 'hexagono'
  | 'cruz'
  | 'pentagono'
  | 'corazon'
  | 'luna'
  | 'gota'
  | 'rayo';

export const FORMAS: readonly Forma[] = [
  'circulo',
  'cuadrado',
  'triangulo',
  'rombo',
  'estrella',
  'hexagono',
  'cruz',
  'pentagono',
  'corazon',
  'luna',
  'gota',
  'rayo',
];

export const NOMBRE_FORMA: Record<Forma, string> = {
  circulo: 'Círculo',
  cuadrado: 'Cuadrado',
  triangulo: 'Triángulo',
  rombo: 'Rombo',
  estrella: 'Estrella',
  hexagono: 'Hexágono',
  cruz: 'Cruz',
  pentagono: 'Pentágono',
  corazon: 'Corazón',
  luna: 'Luna',
  gota: 'Gota',
  rayo: 'Rayo',
};

export type Relleno = 'solido' | 'hueco' | 'tenue' | 'punto';

export const RELLENOS: readonly Relleno[] = ['solido', 'hueco', 'tenue', 'punto'];

function regular(lados: number, radio: number, giro = -Math.PI / 2): number[] {
  const p: number[] = [];
  for (let i = 0; i < lados; i++) {
    const a = giro + (i * 2 * Math.PI) / lados;
    p.push(Math.cos(a) * radio, Math.sin(a) * radio);
  }
  return p;
}

function estrella(puntas: number, exterior: number, interior: number): number[] {
  const p: number[] = [];
  for (let i = 0; i < puntas * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / puntas;
    const r = i % 2 === 0 ? exterior : interior;
    p.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  return p;
}

function corazon(): number[] {
  const p: number[] = [];
  const n = 44;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    p.push(x / 16.5, (y - 1.5) / 16.5);
  }
  return p;
}

function luna(): number[] {
  // Círculo de radio 1 menos otro de radio 0,8 desplazado a la derecha.
  const p: number[] = [];
  const d = 0.5;
  const r2 = 0.8;
  const xi = (d * d + 1 - r2 * r2) / (2 * d);
  const yi = Math.sqrt(1 - xi * xi);
  const a1 = Math.atan2(yi, xi);
  const b1 = Math.atan2(yi, xi - d);
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const a = a1 + ((2 * Math.PI - 2 * a1) * i) / n;
    p.push(Math.cos(a), Math.sin(a));
  }
  for (let i = 0; i <= n; i++) {
    const b = 2 * Math.PI - b1 - ((2 * Math.PI - 2 * b1) * i) / n;
    p.push(d + Math.cos(b) * r2, Math.sin(b) * r2);
  }
  // Se centra y se inclina un poco.
  const giro = -0.35;
  const c = Math.cos(giro);
  const s = Math.sin(giro);
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i]! + 0.24;
    const y = p[i + 1]!;
    p[i] = x * c - y * s;
    p[i + 1] = x * s + y * c;
  }
  return p;
}

function gota(): number[] {
  const p: number[] = [0, -1.12];
  const r = 0.72;
  const cy = 0.3;
  const n = 26;
  const desde = -0.62;
  const hasta = Math.PI + 0.62;
  for (let i = 0; i <= n; i++) {
    const a = desde + ((hasta - desde) * i) / n;
    p.push(Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return p;
}

/** Polígonos de radio ≈ 1 centrados en el origen (el eje y crece hacia abajo). */
const POLIGONOS: Partial<Record<Forma, number[]>> = {
  triangulo: [0, -0.92, 0.95, 0.72, -0.95, 0.72],
  rombo: [0, -1.1, 0.76, 0, 0, 1.1, -0.76, 0],
  estrella: estrella(5, 1.1, 0.5),
  hexagono: regular(6, 1.02),
  pentagono: regular(5, 1.04),
  cruz: [-0.36, -1, 0.36, -1, 0.36, -0.36, 1, -0.36, 1, 0.36, 0.36, 0.36, 0.36, 1, -0.36, 1, -0.36, 0.36, -1, 0.36, -1, -0.36, -0.36, -0.36],
  corazon: corazon(),
  luna: luna(),
  gota: gota(),
  rayo: [0.3, -1.1, -0.6, 0.14, -0.06, 0.14, -0.3, 1.1, 0.6, -0.22, 0.08, -0.22, 0.5, -1.1],
  cuadrado: [-0.86, -0.86, 0.86, -0.86, 0.86, 0.86, -0.86, 0.86],
};

function transformar(base: readonly number[], x: number, y: number, r: number, giro: number): number[] {
  const salida = new Array<number>(base.length);
  const c = Math.cos(giro);
  const s = Math.sin(giro);
  for (let i = 0; i < base.length; i += 2) {
    const px = base[i]!;
    const py = base[i + 1]!;
    salida[i] = x + (px * c - py * s) * r;
    salida[i + 1] = y + (px * s + py * c) * r;
  }
  return salida;
}

function trazar(g: Graphics, forma: Forma, x: number, y: number, r: number, giro: number): void {
  if (forma === 'circulo') {
    g.circle(x, y, r * 0.95);
    return;
  }
  g.poly(transformar(POLIGONOS[forma]!, x, y, r, giro), true);
}

/**
 * Dibuja una figura centrada en (x, y) con «radio» r. Los vértices salen redondeados (el
 * contorno se traza con uniones redondas), que es lo que les da el aspecto pulido.
 */
export function dibujarFigura(
  g: Graphics,
  forma: Forma,
  x: number,
  y: number,
  r: number,
  color: number,
  relleno: Relleno = 'solido',
  giro = 0,
  alfa = 1,
): void {
  const grosor = Math.max(2, r * 0.13);
  // El trazo redondeado engorda la figura medio grosor: se compensa encogiendo el polígono.
  const rr = r - grosor * 0.5;
  switch (relleno) {
    case 'solido':
      trazar(g, forma, x, y, rr, giro);
      g.fill({ color, alpha: alfa });
      g.stroke({ width: grosor, color, alpha: alfa, join: 'round' });
      break;
    case 'hueco':
      trazar(g, forma, x, y, rr, giro);
      g.stroke({ width: grosor, color, alpha: alfa, join: 'round' });
      break;
    case 'tenue':
      trazar(g, forma, x, y, rr, giro);
      g.fill({ color, alpha: alfa * 0.26 });
      g.stroke({ width: grosor, color, alpha: alfa, join: 'round' });
      break;
    case 'punto':
      trazar(g, forma, x, y, rr, giro);
      g.stroke({ width: grosor, color, alpha: alfa, join: 'round' });
      trazar(g, forma, x, y, rr * 0.36, giro);
      g.fill({ color, alpha: alfa });
      g.stroke({ width: grosor * 0.5, color, alpha: alfa, join: 'round' });
      break;
  }
}

const FLECHA = [-1, -0.2, 0.12, -0.2, 0.12, -0.62, 1, 0, 0.12, 0.62, 0.12, 0.2, -1, 0.2];

/** Flecha que apunta hacia `angulo` (0 = derecha, π = izquierda), de longitud 2·tam. */
export function dibujarFlecha(g: Graphics, x: number, y: number, tam: number, angulo: number, color: number, alfa = 1): void {
  const grosor = Math.max(2, tam * 0.14);
  g.poly(transformar(FLECHA, x, y, tam - grosor * 0.5, angulo), true);
  g.fill({ color, alpha: alfa });
  g.stroke({ width: grosor, color, alpha: alfa, join: 'round' });
}

/** Marca de «bien» (✓) o «mal» (✗): refuerza con forma lo que el color ya dice. */
export function dibujarMarca(g: Graphics, tipo: 'bien' | 'mal', x: number, y: number, tam: number, color: number, alfa = 1): void {
  const grosor = Math.max(3, tam * 0.24);
  if (tipo === 'bien') {
    g.moveTo(x - tam * 0.62, y + tam * 0.04);
    g.lineTo(x - tam * 0.18, y + tam * 0.48);
    g.lineTo(x + tam * 0.66, y - tam * 0.46);
  } else {
    g.moveTo(x - tam * 0.5, y - tam * 0.5);
    g.lineTo(x + tam * 0.5, y + tam * 0.5);
    g.moveTo(x + tam * 0.5, y - tam * 0.5);
    g.lineTo(x - tam * 0.5, y + tam * 0.5);
  }
  g.stroke({ width: grosor, color, alpha: alfa, cap: 'round', join: 'round' });
}
