/**
 * Utilidades numéricas y estadísticas (puras, sin efectos secundarios).
 */
import type { ResumenTR } from './tipos';

export function limitar(x: number, min: number, max: number): number {
  return x < min ? min : x > max ? max : x;
}

/** Interpolación lineal. */
export function mezclar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Interpola de `a` a `b` según la posición de `x` entre `x0` y `x1` (limitado). */
export function escalar(x: number, x0: number, x1: number, a: number, b: number): number {
  if (x1 === x0) return a;
  return mezclar(a, b, limitar((x - x0) / (x1 - x0), 0, 1));
}

export function suma(v: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i]!;
  return s;
}

export function media(v: ArrayLike<number>): number {
  return v.length === 0 ? 0 : suma(v) / v.length;
}

/** Percentil p (0..1) con interpolación lineal. */
export function percentil(v: ArrayLike<number>, p: number): number {
  const n = v.length;
  if (n === 0) return 0;
  const orden = Array.from(v).sort((x, y) => x - y);
  const pos = limitar(p, 0, 1) * (n - 1);
  const i = Math.floor(pos);
  const f = pos - i;
  return i + 1 < n ? orden[i]! * (1 - f) + orden[i + 1]! * f : orden[i]!;
}

export function mediana(v: ArrayLike<number>): number {
  return percentil(v, 0.5);
}

/** Desviación típica muestral (n-1). */
export function desviacion(v: ArrayLike<number>): number {
  const n = v.length;
  if (n < 2) return 0;
  const m = media(v);
  let s = 0;
  for (let i = 0; i < n; i++) {
    const d = v[i]! - m;
    s += d * d;
  }
  return Math.sqrt(s / (n - 1));
}

/** Resumen de tiempos de reacción, o null si no hay datos. */
export function resumirTR(v: ArrayLike<number>): ResumenTR | null {
  if (v.length === 0) return null;
  return {
    media: Math.round(media(v) * 10) / 10,
    mediana: Math.round(mediana(v) * 10) / 10,
    desviacion: Math.round(desviacion(v) * 10) / 10,
    n: v.length,
  };
}

export interface Regresion {
  pendiente: number;
  ordenada: number;
  /** Coeficiente de determinación (0..1). */
  r2: number;
}

/** Recta de mínimos cuadrados y = pendiente·x + ordenada. */
export function regresionLineal(xs: ArrayLike<number>, ys: ArrayLike<number>): Regresion {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return { pendiente: 0, ordenada: n === 1 ? ys[0]! : 0, r2: 0 };
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i]!;
    sy += ys[i]!;
  }
  const mx = sx / n;
  const my = sy / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i]! - mx;
    const dy = ys[i]! - my;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx === 0) return { pendiente: 0, ordenada: my, r2: 0 };
  const pendiente = sxy / sxx;
  const ordenada = my - pendiente * mx;
  const r2 = syy === 0 ? 0 : (sxy * sxy) / (sxx * syy);
  return { pendiente, ordenada, r2 };
}

/** Media ponderada exponencialmente: da más peso a los valores más recientes (los últimos). */
export function mediaReciente(valores: ArrayLike<number>, alfa = 0.35): number {
  if (valores.length === 0) return 0;
  let m = valores[0]!;
  for (let i = 1; i < valores.length; i++) m = m + alfa * (valores[i]! - m);
  return m;
}

/**
 * d' (sensibilidad en detección de señales) a partir de aciertos/omisiones y falsas
 * alarmas/rechazos correctos, con corrección log-lineal para tasas de 0 o 1.
 */
export function dPrima(aciertos: number, omisiones: number, falsas: number, rechazos: number): number {
  const tasaA = (aciertos + 0.5) / (aciertos + omisiones + 1);
  const tasaF = (falsas + 0.5) / (falsas + rechazos + 1);
  return zInversa(tasaA) - zInversa(tasaF);
}

/** Inversa de la distribución normal estándar (aproximación de Acklam). */
export function zInversa(p: number): number {
  const q = limitar(p, 1e-9, 1 - 1e-9);
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const bajo = 0.02425;
  if (q < bajo) {
    const r = Math.sqrt(-2 * Math.log(q));
    return (
      (((((c[0]! * r + c[1]!) * r + c[2]!) * r + c[3]!) * r + c[4]!) * r + c[5]!) /
      ((((d[0]! * r + d[1]!) * r + d[2]!) * r + d[3]!) * r + 1)
    );
  }
  if (q > 1 - bajo) {
    const r = Math.sqrt(-2 * Math.log(1 - q));
    return (
      -(((((c[0]! * r + c[1]!) * r + c[2]!) * r + c[3]!) * r + c[4]!) * r + c[5]!) /
      ((((d[0]! * r + d[1]!) * r + d[2]!) * r + d[3]!) * r + 1)
    );
  }
  const r = q - 0.5;
  const s = r * r;
  return (
    ((((((a[0]! * s + a[1]!) * s + a[2]!) * s + a[3]!) * s + a[4]!) * s + a[5]!) * r) /
    (((((b[0]! * s + b[1]!) * s + b[2]!) * s + b[3]!) * s + b[4]!) * s + 1)
  );
}

/** Redondea a `d` decimales. */
export function redondear(x: number, d = 0): number {
  const f = Math.pow(10, d);
  return Math.round(x * f) / f;
}
