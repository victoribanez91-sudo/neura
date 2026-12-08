/**
 * Eco: la serie generada es válida y la tabla de niveles progresa como se describe.
 */
import { describe, expect, it } from 'vitest';
import { MAX_PULSADORES, generarSecuencia, nivelesEco } from '../../src/juegos/eco/definicion';
import { Azar } from '../../src/nucleo/azar';

describe('Eco', () => {
  it('genera series de la longitud pedida, dentro de rango y sin repetir pulsador seguido', () => {
    const azar = new Azar(2024);
    for (let pulsadores = 2; pulsadores <= MAX_PULSADORES; pulsadores++) {
      for (let longitud = 1; longitud <= 12; longitud++) {
        for (let k = 0; k < 20; k++) {
          const serie = generarSecuencia(azar, longitud, pulsadores);
          expect(serie).toHaveLength(longitud);
          for (let i = 0; i < serie.length; i++) {
            expect(serie[i]!).toBeGreaterThanOrEqual(0);
            expect(serie[i]!).toBeLessThan(pulsadores);
            if (i > 0) expect(serie[i] === serie[i - 1]).toBe(false);
          }
        }
      }
    }
  });

  it('con un solo pulsador no se queda colgado', () => {
    expect(generarSecuencia(new Azar(1), 4, 1)).toEqual([0, 0, 0, 0]);
  });

  it('la misma semilla da la misma serie', () => {
    expect(generarSecuencia(new Azar(99), 9, 8)).toEqual(generarSecuencia(new Azar(99), 9, 8));
  });

  it('usa todos los pulsadores a la larga', () => {
    const azar = new Azar(5);
    const vistos = new Set<number>();
    for (let k = 0; k < 50; k++) for (const v of generarSecuencia(azar, 9, 8)) vistos.add(v);
    expect(vistos.size).toBe(8);
  });

  it('la dificultad nunca retrocede y la luz se apaga entre los niveles 19 y 30', () => {
    let previo = nivelesEco(1);
    expect(previo).toEqual({ longitud: 3, pulsadores: 4, ritmo: 700, luz: 1 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesEco(n);
      expect(p.longitud).toBeGreaterThanOrEqual(previo.longitud);
      expect(p.pulsadores).toBeGreaterThanOrEqual(previo.pulsadores);
      expect(p.ritmo).toBeLessThan(previo.ritmo);
      expect(p.luz).toBeLessThanOrEqual(previo.luz);
      if (n <= 19) expect(p.luz).toBe(1);
      if (n > 19 && n < 30) expect(p.luz).toBeLessThan(previo.luz);
      if (n >= 30) expect(p.luz).toBe(0);
      previo = p;
    }
    expect(nivelesEco(50)).toEqual({ longitud: 9, pulsadores: MAX_PULSADORES, ritmo: 380, luz: 0 });
  });
});
