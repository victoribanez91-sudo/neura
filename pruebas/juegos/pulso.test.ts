/**
 * Pulso N-Back: la serie generada tiene la tasa de coincidencias pedida y los tramos de
 * niveles nunca bajan de dificultad.
 */
import { describe, expect, it } from 'vitest';
import { TASA_OBJETIVOS, VALORES, generarSerie, nivelesPulso } from '../../src/juegos/pulso/definicion';
import { Azar } from '../../src/nucleo/azar';

describe('Pulso N-Back', () => {
  it('genera series con la proporción de coincidencias pedida', () => {
    for (const n of [1, 2, 3, 4]) {
      const azar = new Azar(1000 + n);
      let objetivos = 0;
      let comparables = 0;
      for (let k = 0; k < 40; k++) {
        const serie = generarSerie(azar, 90, n, TASA_OBJETIVOS, 0.2);
        expect(serie).toHaveLength(90);
        for (let i = 0; i < serie.length; i++) {
          expect(serie[i]!).toBeGreaterThanOrEqual(0);
          expect(serie[i]!).toBeLessThan(VALORES);
          if (i >= n) {
            comparables++;
            if (serie[i] === serie[i - n]) objetivos++;
          }
        }
      }
      const tasa = objetivos / comparables;
      expect(tasa).toBeGreaterThan(TASA_OBJETIVOS - 0.04);
      expect(tasa).toBeLessThan(TASA_OBJETIVOS + 0.04);
    }
  });

  it('sin objetivos no hay coincidencias accidentales', () => {
    const azar = new Azar(7);
    const serie = generarSerie(azar, 500, 2, 0, 0.5);
    for (let i = 2; i < serie.length; i++) expect(serie[i] === serie[i - 2]).toBe(false);
  });

  it('la misma semilla da la misma serie', () => {
    const a = generarSerie(new Azar(42), 60, 3, 0.3, 0.1);
    const b = generarSerie(new Azar(42), 60, 3, 0.3, 0.1);
    expect(a).toEqual(b);
  });

  it('los tramos nunca bajan N y el ritmo se acelera dentro de cada tramo', () => {
    let previo = nivelesPulso(1);
    for (let nivel = 2; nivel <= 50; nivel++) {
      const p = nivelesPulso(nivel);
      expect(p.n).toBeGreaterThanOrEqual(previo.n);
      if (p.n === previo.n && p.doble === previo.doble) expect(p.intervalo).toBeLessThan(previo.intervalo);
      previo = p;
    }
    expect(nivelesPulso(1)).toEqual({ n: 1, doble: false, intervalo: 3000, senuelos: 0 });
    expect(nivelesPulso(50).n).toBe(4);
    expect(nivelesPulso(50).doble).toBe(true);
  });
});
