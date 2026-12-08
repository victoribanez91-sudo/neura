/**
 * Matrices: el comprobador reconoce las reglas del juego y cada matriz generada tiene
 * exactamente una opción que completa el patrón.
 */
import { describe, expect, it } from 'vitest';
import {
  ATRIBUTOS,
  VALORES,
  claveVisible,
  completaPatron,
  cumpleRegla,
  esOrientable,
  generarMatriz,
  nivelesMatrices,
  type Celda,
} from '../../src/juegos/matrices/definicion';
import { Azar } from '../../src/nucleo/azar';

const FILAS = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
];
const COLUMNAS = [
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
];

/** Atributos en los que una opción difiere de la correcta. */
function distancia(a: Celda, b: Celda): number {
  return ATRIBUTOS.filter((atributo) => a[atributo] !== b[atributo]).length;
}

describe('Matrices', () => {
  it('reconoce las cuatro reglas del juego', () => {
    expect(cumpleRegla([1, 1, 1, 1, 1, 1, 1, 1, 1])).toBe(true); // constante
    expect(cumpleRegla([0, 0, 0, 1, 1, 1, 2, 2, 2])).toBe(true); // por fila
    expect(cumpleRegla([0, 1, 2, 0, 1, 2, 0, 1, 2])).toBe(true); // progresión
    expect(cumpleRegla([0, 1, 2, 1, 2, 0, 2, 0, 1])).toBe(true); // reparto de tres
    expect(cumpleRegla([0, 1, 2, 2, 0, 1, 1, 2, 0])).toBe(true); // reparto, en el otro sentido
    expect(cumpleRegla([3, 5, 4, 5, 4, 3, 4, 3, 5])).toBe(true);
  });

  it('rechaza cualquier cambio en la última casilla', () => {
    expect(cumpleRegla([1, 1, 1, 1, 1, 1, 1, 1, 2])).toBe(false);
    expect(cumpleRegla([0, 0, 0, 1, 1, 1, 2, 2, 0])).toBe(false);
    expect(cumpleRegla([0, 1, 2, 0, 1, 2, 0, 1, 1])).toBe(false);
    expect(cumpleRegla([0, 1, 2, 1, 2, 0, 2, 0, 0])).toBe(false);
    // Tres valores distintos en la fila y en la columna, pero uno ajeno al reparto.
    expect(cumpleRegla([0, 1, 2, 1, 2, 0, 2, 0, 3])).toBe(false);
  });

  it('cada matriz generada tiene exactamente una opción que completa el patrón', () => {
    for (let nivel = 1; nivel <= 50; nivel++) {
      const p = nivelesMatrices(nivel);
      for (let semilla = 1; semilla <= 25; semilla++) {
        const puzle = generarMatriz(new Azar(nivel * 1000 + semilla), p);
        expect(puzle.celdas).toHaveLength(9);
        expect(puzle.opciones).toHaveLength(6);
        for (const celda of [...puzle.celdas, ...puzle.opciones]) {
          for (const atributo of ATRIBUTOS) {
            expect(celda[atributo]).toBeGreaterThanOrEqual(0);
            expect(celda[atributo]).toBeLessThan(VALORES[atributo]);
          }
        }
        // Las seis opciones se ven distintas.
        expect(new Set(puzle.opciones.map(claveVisible)).size).toBe(6);
        // Solo una completa el patrón, y es la que el puzle da por correcta.
        const validas = puzle.opciones.filter((opcion) => completaPatron(puzle.celdas, opcion));
        expect(validas).toHaveLength(1);
        expect(puzle.opciones.indexOf(validas[0]!)).toBe(puzle.correcta);
        expect(claveVisible(puzle.opciones[puzle.correcta]!)).toBe(claveVisible(puzle.celdas[8]!));

        // Tantas reglas, y de los tipos, que pide el nivel.
        const tipos = ATRIBUTOS.map((atributo) => puzle.reglas[atributo]);
        expect(tipos.filter((t) => t !== 'constante')).toHaveLength(p.reglas);
        expect(tipos.filter((t) => t === 'reparto')).toHaveLength(p.repartos);
        expect(tipos.filter((t) => t === 'progresion')).toHaveLength(p.progresiones);

        // Cada atributo cumple de verdad la regla que se le ha asignado.
        for (const atributo of ATRIBUTOS) {
          const v = puzle.celdas.map((celda) => celda[atributo]);
          const regla = puzle.reglas[atributo];
          if (regla === 'constante') {
            expect(new Set(v).size).toBe(1);
          } else if (regla === 'porFila') {
            for (const [a, b, c] of FILAS) expect(v[a] === v[b] && v[b] === v[c]).toBe(true);
            expect(new Set([v[0], v[3], v[6]]).size).toBe(3);
          } else if (regla === 'progresion') {
            for (const [a, b, c] of COLUMNAS) expect(v[a] === v[b] && v[b] === v[c]).toBe(true);
            expect(new Set([v[0], v[1], v[2]]).size).toBe(3);
          } else {
            const valores = new Set([v[0], v[1], v[2]]);
            expect(valores.size).toBe(3);
            for (const [a, b, c] of [...FILAS, ...COLUMNAS]) {
              expect(new Set([v[a], v[b], v[c]]).size).toBe(3);
              expect(valores.has(v[a]) && valores.has(v[b]) && valores.has(v[c])).toBe(true);
            }
          }
        }
        // Si el giro forma parte del patrón, todas las formas lo delatan.
        if (puzle.reglas.giro !== 'constante') {
          for (const celda of puzle.celdas) expect(esOrientable(celda.forma)).toBe(true);
        }
      }
    }
  });

  it('las opciones incorrectas se parecen más a la correcta en los niveles altos', () => {
    const media = (nivel: number): number => {
      const p = nivelesMatrices(nivel);
      let suma = 0;
      let cuenta = 0;
      for (let semilla = 1; semilla <= 40; semilla++) {
        const puzle = generarMatriz(new Azar(semilla), p);
        const correcta = puzle.opciones[puzle.correcta]!;
        for (const opcion of puzle.opciones) {
          if (opcion === correcta) continue;
          const d = distancia(opcion, correcta);
          expect(d).toBeGreaterThanOrEqual(1);
          expect(d).toBeLessThanOrEqual(2);
          suma += d;
          cuenta++;
        }
      }
      return suma / cuenta;
    };
    expect(media(1)).toBeGreaterThan(1.6);
    expect(media(50)).toBe(1);
    expect(media(25)).toBeLessThan(media(1));
  });

  it('la tabla sube de una a tres reglas y acorta el plazo', () => {
    expect(nivelesMatrices(1)).toEqual({ reglas: 1, repartos: 0, progresiones: 0, parecido: 0.2, limite: 40000 });
    expect(nivelesMatrices(50)).toEqual({ reglas: 3, repartos: 2, progresiones: 1, parecido: 1, limite: 25000 });
    let previo = nivelesMatrices(1);
    for (let nivel = 2; nivel <= 50; nivel++) {
      const p = nivelesMatrices(nivel);
      expect(p.reglas).toBeGreaterThanOrEqual(previo.reglas);
      expect(p.limite).toBeLessThan(previo.limite);
      expect(p.parecido).toBeGreaterThanOrEqual(previo.parecido);
      expect(p.repartos + p.progresiones).toBeLessThanOrEqual(p.reglas);
      previo = p;
    }
  });

  it('la misma semilla da la misma matriz', () => {
    const p = nivelesMatrices(33);
    expect(generarMatriz(new Azar(5), p)).toEqual(generarMatriz(new Azar(5), p));
  });
});
