/**
 * Estimación: las nubes respetan la razón del nivel (y nunca empatan) y la recta numérica
 * mide bien el error.
 */
import { describe, expect, it } from 'vitest';
import {
  errorDeRecta,
  generarNubes,
  nivelesEstimacion,
  objetivoDeRecta,
} from '../../src/juegos/estimacion/definicion';
import { Azar } from '../../src/nucleo/azar';

describe('Estimación', () => {
  it('las dos nubes guardan la razón del nivel y siempre hay una mayor', () => {
    for (let nivel = 1; nivel <= 50; nivel++) {
      const p = nivelesEstimacion(nivel);
      const azar = new Azar(nivel);
      let mayorIzquierda = 0;
      for (let i = 0; i < 80; i++) {
        const par = generarNubes(azar, p.razon, p.maximo);
        const mayor = Math.max(par.izquierda, par.derecha);
        const menor = Math.min(par.izquierda, par.derecha);
        expect(Number.isInteger(par.izquierda) && Number.isInteger(par.derecha)).toBe(true);
        expect(mayor).toBeGreaterThan(menor);
        expect(menor).toBeGreaterThanOrEqual(4);
        expect(mayor).toBeLessThanOrEqual(p.maximo);
        expect(par.razon).toBeCloseTo(mayor / menor, 9);
        // La razón real solo se aparta de la pedida por el redondeo a puntos enteros.
        expect(Math.abs(mayor / menor - p.razon)).toBeLessThanOrEqual(0.5 / menor + 1e-9);
        if (par.izquierda > par.derecha) mayorIzquierda++;
      }
      // El lado de la nube mayor se sortea (no hay un lado «bueno»).
      expect(mayorIzquierda).toBeGreaterThan(20);
      expect(mayorIzquierda).toBeLessThan(60);
    }
  });

  it('con la razón más ajustada (1,1 : 1) sigue habiendo al menos un punto de diferencia', () => {
    const azar = new Azar(3);
    for (let i = 0; i < 200; i++) {
      const par = generarNubes(azar, 1.1, 60);
      expect(Math.abs(par.izquierda - par.derecha)).toBeGreaterThanOrEqual(1);
      expect(Math.min(par.izquierda, par.derecha)).toBeGreaterThanOrEqual(10);
    }
  });

  it('el número de la recta es entero y queda lejos de los extremos', () => {
    const azar = new Azar(9);
    for (const rango of [100, 1000]) {
      for (let i = 0; i < 200; i++) {
        const objetivo = objetivoDeRecta(azar, rango);
        expect(Number.isInteger(objetivo)).toBe(true);
        expect(objetivo).toBeGreaterThanOrEqual(rango * 0.04);
        expect(objetivo).toBeLessThanOrEqual(rango * 0.96);
      }
    }
  });

  it('el error de la recta es una fracción de su longitud', () => {
    expect(errorDeRecta(40, 37, 100)).toBeCloseTo(0.03, 9);
    expect(errorDeRecta(370, 400, 1000)).toBeCloseTo(0.03, 9);
    expect(errorDeRecta(50, 50, 100)).toBe(0);
    expect(errorDeRecta(50, 50, 0)).toBe(0);
  });

  it('la tabla estrecha la razón, acorta la exposición e introduce la recta', () => {
    expect(nivelesEstimacion(1).razon).toBe(2);
    expect(nivelesEstimacion(50).razon).toBe(1.1);
    let previo = nivelesEstimacion(1);
    for (let nivel = 2; nivel <= 50; nivel++) {
      const p = nivelesEstimacion(nivel);
      expect(p.razon).toBeLessThanOrEqual(previo.razon);
      expect(p.exposicion).toBeLessThan(previo.exposicion);
      expect(p.limite).toBeLessThan(previo.limite);
      expect(p.maximo).toBeGreaterThanOrEqual(previo.maximo);
      if (previo.rango > 0) expect(p.tolerancia).toBeLessThanOrEqual(previo.tolerancia);
      previo = p;
    }
    expect(nivelesEstimacion(14).rango).toBe(0);
    expect(nivelesEstimacion(14).recta).toBe(0);
    expect(nivelesEstimacion(15).rango).toBe(100);
    expect(nivelesEstimacion(15).tolerancia).toBe(0.08);
    expect(nivelesEstimacion(35).rango).toBe(1000);
    expect(nivelesEstimacion(50).tolerancia).toBe(0.03);
    expect(nivelesEstimacion(9).areaControlada).toBe(false);
    expect(nivelesEstimacion(10).areaControlada).toBe(true);
  });
});
