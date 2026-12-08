/**
 * Trail Making Test, versión digital. Código puro.
 *
 * Parte A: 25 círculos numerados que se unen en orden (1-2-3…). Parte B: 25 círculos que
 * alternan número y letra (1-A-2-B… hasta 13). Reglas de Reitan: sin límite de tiempo; un
 * error se señala al momento, se corrige desde el último círculo correcto y el reloj sigue.
 * La puntuación es el tiempo en segundos.
 *
 * Diferencias con el test en papel (por eso el resultado es orientativo): se pulsa cada
 * círculo en vez de trazar con lápiz, y la lámina se genera por programa en lugar de usar
 * la original. Como en la original, el camino correcto nunca se cruza consigo mismo.
 */
import { Azar } from '../../nucleo/azar';

export interface PuntoTmt {
  x: number;
  y: number;
  etiqueta: string;
}

export type ParteTmt = 'A' | 'B';

/** Etiquetas en el orden en que hay que pulsarlas. */
export function etiquetasTmt(parte: ParteTmt, cuantos: number): string[] {
  if (parte === 'A') return Array.from({ length: cuantos }, (_, i) => String(i + 1));
  const letras = 'ABCDEFGHIJKL';
  return Array.from({ length: cuantos }, (_, i) => (i % 2 === 0 ? String(i / 2 + 1) : letras[(i - 1) / 2]!));
}

function seCruzan(a: PuntoTmt, b: PuntoTmt, c: PuntoTmt, d: PuntoTmt): boolean {
  const giro = (p: PuntoTmt, q: PuntoTmt, r: PuntoTmt): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = giro(c, d, a);
  const d2 = giro(c, d, b);
  const d3 = giro(a, b, c);
  const d4 = giro(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** ¿Algún tramo del camino corta a otro? */
export function caminoSeCruza(puntos: readonly PuntoTmt[]): boolean {
  for (let i = 0; i + 1 < puntos.length; i++) {
    for (let j = i + 2; j + 1 < puntos.length; j++) {
      if (seCruzan(puntos[i]!, puntos[i + 1]!, puntos[j]!, puntos[j + 1]!)) return true;
    }
  }
  return false;
}

/** Láminas disponibles: la evaluación n usa la lámina n módulo este número. */
export const LAMINAS_TMT = 4;

/**
 * Genera una lámina. Coordenadas en un rectángulo de ancho 1 y alto `alto`, ya con margen.
 * La misma parte y la misma lámina dan siempre los mismos puntos.
 */
export function generarLamina(parte: ParteTmt, lamina: number, cuantos = 25, alto = 0.72): PuntoTmt[] {
  const azar = new Azar(0x7a11 + lamina * 977 + (parte === 'B' ? 5003 : 0) + cuantos * 31);
  const separacion = cuantos > 10 ? 0.115 : 0.2;
  for (let intento = 0; intento < 400; intento++) {
    const puntos: { x: number; y: number }[] = [];
    let fallos = 0;
    while (puntos.length < cuantos && fallos < 4000) {
      const p = { x: azar.rango(0.05, 0.95), y: azar.rango(0.05, alto - 0.05) };
      if (puntos.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= separacion)) puntos.push(p);
      else fallos++;
    }
    if (puntos.length < cuantos) continue;
    // Orden: vecino más cercano y, después, se deshacen los cruces invirtiendo tramos (2-opt).
    const orden = [puntos.splice(azar.entero(0, puntos.length - 1), 1)[0]!];
    while (puntos.length > 0) {
      const ultimo = orden[orden.length - 1]!;
      let mejor = 0;
      for (let i = 1; i < puntos.length; i++) {
        if (Math.hypot(puntos[i]!.x - ultimo.x, puntos[i]!.y - ultimo.y) < Math.hypot(puntos[mejor]!.x - ultimo.x, puntos[mejor]!.y - ultimo.y)) mejor = i;
      }
      orden.push(puntos.splice(mejor, 1)[0]!);
    }
    const camino = orden.map((p) => ({ ...p, etiqueta: '' }));
    let cambio = true;
    let vueltas = 0;
    while (cambio && vueltas++ < 200) {
      cambio = false;
      for (let i = 0; i + 1 < camino.length; i++) {
        for (let j = i + 2; j + 1 < camino.length; j++) {
          if (seCruzan(camino[i]!, camino[i + 1]!, camino[j]!, camino[j + 1]!)) {
            const tramo = camino.slice(i + 1, j + 1).reverse();
            camino.splice(i + 1, tramo.length, ...tramo);
            cambio = true;
          }
        }
      }
    }
    if (caminoSeCruza(camino)) continue;
    const etiquetas = etiquetasTmt(parte, cuantos);
    return camino.map((p, i) => ({ x: p.x, y: p.y, etiqueta: etiquetas[i]! }));
  }
  throw new Error('No se ha podido generar la lámina.');
}
