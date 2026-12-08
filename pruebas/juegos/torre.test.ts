/**
 * Torre: el resolvedor en anchura da los mínimos correctos y cada puzle generado se resuelve
 * exactamente en los movimientos que dice.
 */
import { describe, expect, it } from 'vitest';
import {
  caminoTorre,
  capacidadesTorre,
  claveTorre,
  copiarTorre,
  distanciasTorre,
  estadoDeClave,
  generarTorre,
  movimientoValido,
  moverTorre,
  nivelesTorre,
  resolverTorre,
  type EstadoTorre,
} from '../../src/juegos/torre/definicion';
import { Azar } from '../../src/nucleo/azar';

/** Comprueba que una colocación es legal: cada bola una vez y ninguna varilla desbordada. */
function esLegal(estado: EstadoTorre, bolas: number): boolean {
  const capacidades = capacidadesTorre(bolas);
  if (estado.length !== capacidades.length) return false;
  const vistas = new Set<number>();
  for (let v = 0; v < estado.length; v++) {
    if (estado[v]!.length > capacidades[v]!) return false;
    for (const b of estado[v]!) vistas.add(b);
  }
  return vistas.size === bolas && estado.reduce((s, v) => s + v.length, 0) === bolas;
}

describe('Torre', () => {
  it('la torre clásica (3 bolas, varillas 3-2-1) tiene 36 colocaciones y un máximo de 8 movimientos', () => {
    const capacidades = capacidadesTorre(3);
    const desdeUna = distanciasTorre([[0, 1, 2], [], []], capacidades);
    expect(desdeUna.size).toBe(36);
    let maxima = 0;
    for (const clave of desdeUna.keys()) {
      for (const d of distanciasTorre(estadoDeClave(clave), capacidades).values()) maxima = Math.max(maxima, d);
    }
    expect(maxima).toBe(8);
  });

  it('con cuatro bolas (varillas 4-3-2) hay 264 colocaciones, todas alcanzables', () => {
    const capacidades = capacidadesTorre(4);
    expect(distanciasTorre([[0, 1, 2, 3], [], []], capacidades).size).toBe(264);
  });

  it('calcula distancias correctas en casos sencillos', () => {
    const capacidades = capacidadesTorre(3);
    const a: EstadoTorre = [[0, 1, 2], [], []];
    expect(resolverTorre(a, a, capacidades)).toBe(0);
    expect(resolverTorre(a, [[0, 1], [2], []], capacidades)).toBe(1);
    expect(resolverTorre(a, [[0], [2], [1]], capacidades)).toBe(2);
    // Invertir las dos de arriba: hay que apartar las dos y devolverlas al revés (4 movimientos).
    expect(resolverTorre(a, [[0, 2, 1], [], []], capacidades)).toBe(4);
  });

  it('la distancia es la misma en los dos sentidos', () => {
    const azar = new Azar(5);
    for (const bolas of [3, 4]) {
      const capacidades = capacidadesTorre(bolas);
      for (let i = 0; i < 15; i++) {
        const p = generarTorre(azar, bolas, 2 + (i % 6));
        expect(resolverTorre(p.inicio, p.objetivo, capacidades)).toBe(resolverTorre(p.objetivo, p.inicio, capacidades));
      }
    }
  });

  it('respeta las capacidades y no deja mover desde una varilla vacía', () => {
    const capacidades = capacidadesTorre(3);
    const e: EstadoTorre = [[0, 1], [], [2]];
    expect(movimientoValido(e, capacidades, 0, 1)).toBe(true);
    expect(movimientoValido(e, capacidades, 0, 2)).toBe(false);
    expect(movimientoValido(e, capacidades, 1, 0)).toBe(false);
    expect(movimientoValido(e, capacidades, 0, 0)).toBe(false);
    expect(movimientoValido(e, capacidades, 2, 0)).toBe(true);
  });

  it('el camino que propone es legal, llega al objetivo y mide lo mínimo', () => {
    const azar = new Azar(11);
    for (const bolas of [3, 4]) {
      for (let i = 0; i < 25; i++) {
        const p = generarTorre(azar, bolas, 2 + (i % 7));
        const camino = caminoTorre(p.inicio, p.objetivo, p.capacidades);
        expect(camino).toHaveLength(p.minimo);
        const estado = copiarTorre(p.inicio);
        for (const [de, a] of camino) {
          expect(movimientoValido(estado, p.capacidades, de, a)).toBe(true);
          moverTorre(estado, de, a);
        }
        expect(claveTorre(estado)).toBe(claveTorre(p.objetivo));
      }
    }
  });

  it('genera en todos los niveles puzles legales cuyo mínimo real es el que dice', () => {
    let exactos = 0;
    let total = 0;
    for (let nivel = 1; nivel <= 50; nivel++) {
      const p = nivelesTorre(nivel);
      for (let semilla = 1; semilla <= 8; semilla++) {
        const puzle = generarTorre(new Azar(nivel * 100 + semilla), p.bolas, p.minimo);
        expect(esLegal(puzle.inicio, p.bolas)).toBe(true);
        expect(esLegal(puzle.objetivo, p.bolas)).toBe(true);
        expect(resolverTorre(puzle.inicio, puzle.objetivo, puzle.capacidades)).toBe(puzle.minimo);
        expect(puzle.minimo).toBeGreaterThanOrEqual(1);
        expect(puzle.minimo).toBeLessThanOrEqual(p.minimo);
        // Con tres bolas el mínimo es siempre exactamente el del nivel.
        if (p.bolas === 3) expect(puzle.minimo).toBe(p.minimo);
        if (puzle.minimo === p.minimo) exactos++;
        total++;
      }
    }
    // Con cuatro bolas, casi siempre también.
    expect(exactos / total).toBeGreaterThan(0.95);
  });

  it('la tabla de niveles pide cada vez más movimientos y menos margen', () => {
    expect(nivelesTorre(1)).toEqual({ minimo: 2, bolas: 3, margen: 2, limite: 30000 });
    expect(nivelesTorre(34)).toEqual({ minimo: 8, bolas: 3, margen: 0, limite: 23300 });
    expect(nivelesTorre(50)).toEqual({ minimo: 8, bolas: 4, margen: 0, limite: 20000 });
    for (let nivel = 2; nivel <= 50; nivel++) {
      const antes = nivelesTorre(nivel - 1);
      const ahora = nivelesTorre(nivel);
      expect(ahora.limite).toBeLessThan(antes.limite);
      expect(ahora.bolas).toBeGreaterThanOrEqual(antes.bolas);
      if (ahora.bolas === antes.bolas) expect(ahora.minimo).toBeGreaterThanOrEqual(antes.minimo);
    }
  });

  it('la misma semilla da el mismo puzle', () => {
    expect(generarTorre(new Azar(3), 3, 5)).toEqual(generarTorre(new Azar(3), 3, 5));
    expect(generarTorre(new Azar(3), 4, 6)).toEqual(generarTorre(new Azar(3), 4, 6));
  });
});
