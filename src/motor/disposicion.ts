/**
 * Ayudas de maquetación del tablero (rectángulos en unidades del tablero). Son funciones
 * puras: los juegos las usan en `init` y en `resize`, nunca en el bucle.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function rect(x: number, y: number, w: number, h: number): Rect {
  return { x, y, w, h };
}

/** Rectángulo encogido `m` unidades por cada lado. */
export function margen(r: Rect, m: number, my: number = m): Rect {
  return { x: r.x + m, y: r.y + my, w: Math.max(0, r.w - 2 * m), h: Math.max(0, r.h - 2 * my) };
}

/** El mayor rectángulo de proporción `ancho/alto` que cabe en `area`, centrado. */
export function encajar(area: Rect, proporcion: number): Rect {
  let w = area.w;
  let h = w / proporcion;
  if (h > area.h) {
    h = area.h;
    w = h * proporcion;
  }
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}

/** Limita el tamaño de un rectángulo manteniéndolo centrado en su área. */
export function acotar(area: Rect, anchoMax: number, altoMax: number = area.h): Rect {
  const w = Math.min(area.w, anchoMax);
  const h = Math.min(area.h, altoMax);
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}

/** Parte un área en `columnas × filas` celdas con separación `hueco` (por filas). */
export function rejilla(area: Rect, columnas: number, filas: number, hueco: number): Rect[] {
  const w = (area.w - hueco * (columnas - 1)) / columnas;
  const h = (area.h - hueco * (filas - 1)) / filas;
  const celdas: Rect[] = [];
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < columnas; c++) {
      celdas.push({ x: area.x + c * (w + hueco), y: area.y + f * (h + hueco), w, h });
    }
  }
  return celdas;
}

/** Como `rejilla`, pero con celdas cuadradas y el conjunto centrado en el área. */
export function rejillaCuadrada(area: Rect, columnas: number, filas: number, hueco: number): Rect[] {
  const lado = Math.min((area.w - hueco * (columnas - 1)) / columnas, (area.h - hueco * (filas - 1)) / filas);
  const w = lado * columnas + hueco * (columnas - 1);
  const h = lado * filas + hueco * (filas - 1);
  return rejilla({ x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h }, columnas, filas, hueco);
}

/** Centro de un rectángulo. */
export function centroX(r: Rect): number {
  return r.x + r.w / 2;
}

export function centroY(r: Rect): number {
  return r.y + r.h / 2;
}

/**
 * Reparto habitual del tablero: una franja inferior para los botones de respuesta (al
 * alcance del pulgar en el móvil) y el resto para los estímulos.
 */
export function repartir(
  ancho: number,
  alto: number,
  altoBotones: number,
  opciones: { borde?: number; anchoMaxBotones?: number } = {},
): { estimulo: Rect; botones: Rect } {
  const borde = opciones.borde ?? 36;
  const anchoMax = opciones.anchoMaxBotones ?? 1100;
  const wBotones = Math.min(ancho - 2 * borde, anchoMax);
  const botones: Rect = { x: (ancho - wBotones) / 2, y: alto - borde - altoBotones, w: wBotones, h: altoBotones };
  const estimulo: Rect = { x: borde, y: borde, w: ancho - 2 * borde, h: Math.max(0, botones.y - 2 * borde) };
  return { estimulo, botones };
}
