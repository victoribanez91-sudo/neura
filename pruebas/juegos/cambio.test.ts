/**
 * ¿Qué ha cambiado?: el cambio generado es siempre real y del tipo que toca en cada nivel, y
 * la estimación de capacidad descuenta bien el azar.
 */
import { describe, expect, it } from 'vitest';
import {
  FORMAS_CAMBIO,
  MAX_ELEMENTOS,
  PARECIDAS,
  RELLENOS_CAMBIO,
  aplicarCambio,
  aporteCapacidad,
  coloresEnJuego,
  formasEnJuego,
  generarFiguras,
  nivelesCambio,
} from '../../src/juegos/cambio/definicion';
import { Azar } from '../../src/nucleo/azar';

describe('¿Qué ha cambiado?', () => {
  it('genera figuras dentro del juego de formas, colores y rellenos de cada sutileza', () => {
    const azar = new Azar(11);
    for (let sutileza = 0; sutileza <= 3; sutileza++) {
      for (let k = 0; k < 40; k++) {
        const figuras = generarFiguras(azar, MAX_ELEMENTOS, sutileza);
        expect(figuras).toHaveLength(MAX_ELEMENTOS);
        for (const f of figuras) {
          expect(f.forma).toBeGreaterThanOrEqual(0);
          expect(f.forma).toBeLessThan(formasEnJuego(sutileza));
          expect(f.color).toBeGreaterThanOrEqual(0);
          expect(f.color).toBeLessThan(coloresEnJuego(sutileza));
          expect(f.relleno).toBeGreaterThanOrEqual(0);
          expect(f.relleno).toBeLessThan(RELLENOS_CAMBIO.length);
          if (sutileza < 3) expect(f.relleno).toBe(0);
        }
      }
    }
  });

  it('con pocas figuras no hay dos idénticas', () => {
    const azar = new Azar(4);
    for (let k = 0; k < 100; k++) {
      const figuras = generarFiguras(azar, 5, 0);
      const claves = new Set(figuras.map((f) => `${f.forma}-${f.color}-${f.relleno}`));
      expect(claves.size).toBe(5);
    }
  });

  it('sutileza 0: cambian la forma y el color a la vez', () => {
    const azar = new Azar(21);
    for (let k = 0; k < 300; k++) {
      const [f] = generarFiguras(azar, 1, 0);
      const c = aplicarCambio(azar, f!, 0);
      expect(c.forma === f!.forma).toBe(false);
      expect(c.color === f!.color).toBe(false);
      expect(c.relleno).toBe(f!.relleno);
      expect(c.forma).toBeLessThan(formasEnJuego(0));
      expect(c.color).toBeLessThan(coloresEnJuego(0));
    }
  });

  it('sutileza 1: cambia solo la forma o solo el color (las dos cosas ocurren)', () => {
    const azar = new Azar(22);
    let deForma = 0;
    let deColor = 0;
    for (let k = 0; k < 300; k++) {
      const [f] = generarFiguras(azar, 1, 1);
      const c = aplicarCambio(azar, f!, 1);
      const cambiaForma = c.forma !== f!.forma;
      const cambiaColor = c.color !== f!.color;
      expect(cambiaForma !== cambiaColor).toBe(true);
      expect(c.relleno).toBe(f!.relleno);
      if (cambiaForma) deForma++;
      else deColor++;
    }
    expect(deForma).toBeGreaterThan(60);
    expect(deColor).toBeGreaterThan(60);
  });

  it('sutileza 2: la forma cambia a una parecida, o cambia solo el color', () => {
    const azar = new Azar(23);
    let parecidas = 0;
    for (let k = 0; k < 300; k++) {
      const [f] = generarFiguras(azar, 1, 2);
      const c = aplicarCambio(azar, f!, 2);
      const cambiaForma = c.forma !== f!.forma;
      const cambiaColor = c.color !== f!.color;
      expect(cambiaForma !== cambiaColor).toBe(true);
      expect(c.relleno).toBe(f!.relleno);
      if (cambiaForma) {
        parecidas++;
        expect(PARECIDAS[FORMAS_CAMBIO[f!.forma]!]).toContain(FORMAS_CAMBIO[c.forma]!);
      }
    }
    expect(parecidas).toBeGreaterThan(100);
  });

  it('sutileza 3: cambia solo el relleno, o la forma a una parecida', () => {
    const azar = new Azar(24);
    let deRelleno = 0;
    for (let k = 0; k < 300; k++) {
      const [f] = generarFiguras(azar, 1, 3);
      const c = aplicarCambio(azar, f!, 3);
      const cambiaForma = c.forma !== f!.forma;
      const cambiaRelleno = c.relleno !== f!.relleno;
      expect(cambiaForma !== cambiaRelleno).toBe(true);
      expect(c.color).toBe(f!.color);
      if (cambiaRelleno) deRelleno++;
      else expect(PARECIDAS[FORMAS_CAMBIO[f!.forma]!]).toContain(FORMAS_CAMBIO[c.forma]!);
    }
    expect(deRelleno).toBeGreaterThan(80);
  });

  it('todas las formas parecidas existen y ninguna se parece a sí misma', () => {
    for (const forma of FORMAS_CAMBIO) {
      const lista = PARECIDAS[forma];
      expect(lista.length).toBeGreaterThan(0);
      for (const otra of lista) {
        expect(FORMAS_CAMBIO).toContain(otra);
        expect(otra === forma).toBe(false);
      }
    }
  });

  it('la capacidad estimada vale N si se acierta siempre y 0 si se responde al azar', () => {
    for (let n = 2; n <= MAX_ELEMENTOS; n++) {
      expect(aporteCapacidad(n, true)).toBeCloseTo(n, 9);
      // Acertando 1 de cada N (puro azar), la media es cero.
      const media = (aporteCapacidad(n, true) + (n - 1) * aporteCapacidad(n, false)) / n;
      expect(media).toBeCloseTo(0, 9);
    }
    expect(aporteCapacidad(1, true)).toBe(1);
    expect(aporteCapacidad(1, false)).toBe(0);
  });

  it('la tabla de niveles progresa: más figuras, menos tiempo, más pausa, cambios más sutiles', () => {
    let previo = nivelesCambio(1);
    expect(previo).toEqual({ elementos: 3, exposicion: 2500, retencion: 900, sutileza: 0 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesCambio(n);
      expect(p.elementos).toBeGreaterThanOrEqual(previo.elementos);
      expect(p.exposicion).toBeLessThan(previo.exposicion);
      expect(p.retencion).toBeGreaterThan(previo.retencion);
      expect(p.sutileza).toBeGreaterThanOrEqual(previo.sutileza);
      previo = p;
    }
    expect(nivelesCambio(50)).toEqual({ elementos: MAX_ELEMENTOS, exposicion: 900, retencion: 1500, sutileza: 3 });
  });
});
