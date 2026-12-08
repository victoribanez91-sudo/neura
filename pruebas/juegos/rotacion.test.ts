/**
 * Rotación: las figuras generadas son poliominós conexos y quirales (su reflejo nunca
 * coincide con ninguna de sus rotaciones) y la curva de niveles solo se endurece.
 */
import { describe, expect, it } from 'vitest';
import {
  claveDe,
  esConexa,
  esQuiral,
  figuraEnL,
  generarFiguraQuiral,
  generarPoliomino,
  girosPosibles,
  medidas,
  nivelesRotacion,
  normalizar,
  reflejar,
  rotar90,
  type Celda,
} from '../../src/juegos/rotacion/definicion';
import { Azar } from '../../src/nucleo/azar';

function figura(...pares: Array<[number, number]>): Celda[] {
  return pares.map(([x, y]) => ({ x, y }));
}

const TE = figura([0, 0], [1, 0], [2, 0], [1, 1]);
const BARRA = figura([0, 0], [1, 0], [2, 0], [3, 0]);
const CUADRADO = figura([0, 0], [1, 0], [0, 1], [1, 1]);
const ESE = figura([1, 0], [2, 0], [0, 1], [1, 1]);
const ELE = figura([0, 0], [0, 1], [0, 2], [1, 2]);
const CRUZ = figura([1, 0], [0, 1], [1, 1], [2, 1], [1, 2]);

describe('Rotación · poliominós', () => {
  it('normalizar lleva la figura a la esquina y no depende del orden', () => {
    const a = normalizar(figura([5, 7], [6, 7], [5, 8]));
    expect(a).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ]);
    expect(claveDe(figura([5, 8], [5, 7], [6, 7]))).toBe(claveDe(a));
  });

  it('cuatro cuartos de vuelta devuelven la figura original, y dos reflejos también', () => {
    let giro = ELE;
    for (let i = 0; i < 4; i++) giro = rotar90(giro);
    expect(claveDe(giro)).toBe(claveDe(ELE));
    expect(claveDe(reflejar(reflejar(ESE)))).toBe(claveDe(ESE));
    expect(claveDe(rotar90(ELE))).not.toBe(claveDe(ELE));
  });

  it('distingue las figuras quirales de las que no lo son', () => {
    expect(esQuiral(ESE)).toBe(true);
    expect(esQuiral(ELE)).toBe(true);
    expect(esQuiral(TE)).toBe(false);
    expect(esQuiral(BARRA)).toBe(false);
    expect(esQuiral(CUADRADO)).toBe(false);
    expect(esQuiral(CRUZ)).toBe(false);
  });

  it('la «L» de reserva es quiral y conexa para cualquier tamaño', () => {
    for (let n = 4; n <= 7; n++) {
      const l = figuraEnL(n);
      expect(l).toHaveLength(n);
      expect(esConexa(l)).toBe(true);
      expect(esQuiral(l)).toBe(true);
    }
  });

  it('sabe si una figura está partida', () => {
    expect(esConexa(figura([0, 0], [1, 0], [3, 0]))).toBe(false);
    expect(esConexa(figura([0, 0], [1, 1]))).toBe(false);
    expect(esConexa(ESE)).toBe(true);
  });

  it('el generador da poliominós conexos del tamaño pedido', () => {
    const azar = new Azar(2024);
    for (let n = 1; n <= 7; n++) {
      for (let i = 0; i < 40; i++) {
        const p = generarPoliomino(azar, n);
        expect(p).toHaveLength(n);
        expect(esConexa(p)).toBe(true);
        expect(claveDe(p)).toBe(claveDe(normalizar(p)));
      }
    }
  });

  it('las figuras del juego son quirales: su reflejo no es ninguna de sus rotaciones', () => {
    const azar = new Azar(99);
    const distintas = new Set<string>();
    for (let n = 4; n <= 7; n++) {
      for (let i = 0; i < 60; i++) {
        const f = generarFiguraQuiral(azar, n);
        expect(f).toHaveLength(n);
        expect(esConexa(f)).toBe(true);
        expect(esQuiral(f)).toBe(true);
        const espejo = claveDe(reflejar(f));
        let giro = f;
        for (let k = 0; k < 4; k++) {
          expect(claveDe(giro) === espejo).toBe(false);
          giro = rotar90(giro);
        }
        distintas.add(claveDe(f));
      }
    }
    // Hay variedad: no sale siempre la misma figura.
    expect(distintas.size).toBeGreaterThan(20);
  });

  it('la misma semilla da la misma figura', () => {
    expect(generarFiguraQuiral(new Azar(5), 6)).toEqual(generarFiguraQuiral(new Azar(5), 6));
  });

  it('mide la caja y el radio de giro', () => {
    const m = medidas(normalizar(BARRA));
    expect(m.ancho).toBe(4);
    expect(m.alto).toBe(1);
    expect(m.radio).toBeCloseTo(Math.hypot(2, 0.5), 6);
    const c = medidas(normalizar(CUADRADO));
    expect(c.radio).toBeCloseTo(Math.SQRT2, 6);
  });
});

describe('Rotación · niveles', () => {
  it('los giros posibles respetan el paso y el máximo', () => {
    expect(girosPosibles(90, 90)).toEqual([90]);
    expect(girosPosibles(90, 180)).toEqual([90, 180]);
    expect(girosPosibles(45, 135)).toEqual([45, 90, 135]);
    expect(girosPosibles(15, 180)).toHaveLength(12);
    expect(girosPosibles(90, 45)).toEqual([90]);
  });

  it('la curva solo se endurece', () => {
    let previo = nivelesRotacion(1);
    expect(previo).toEqual({ casillas: 4, pasoAngulo: 90, anguloMax: 90, limite: 8000, referenciaGirada: false });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesRotacion(n);
      expect(p.casillas).toBeGreaterThanOrEqual(previo.casillas);
      expect(p.pasoAngulo).toBeLessThanOrEqual(previo.pasoAngulo);
      expect(p.anguloMax).toBeGreaterThanOrEqual(previo.anguloMax);
      expect(p.limite).toBeLessThan(previo.limite);
      expect(p.anguloMax % p.pasoAngulo).toBe(0);
      expect(p.anguloMax).toBeLessThanOrEqual(180);
      previo = p;
    }
    expect(nivelesRotacion(50)).toEqual({ casillas: 7, pasoAngulo: 15, anguloMax: 180, limite: 3000, referenciaGirada: true });
    expect(nivelesRotacion(29).referenciaGirada).toBe(false);
    expect(nivelesRotacion(30).referenciaGirada).toBe(true);
  });
});
