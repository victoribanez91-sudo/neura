/**
 * Diana: peso por puntería y tabla de niveles.
 */
import { describe, expect, it } from 'vitest';
import { MAX_DIANAS, nivelesDiana, pesoPunteria } from '../../src/juegos/diana/definicion';

describe('Diana', () => {
  it('el centro vale más que el borde', () => {
    expect(pesoPunteria(0, 100)).toBe(1.5);
    expect(pesoPunteria(100, 100)).toBe(1);
    expect(pesoPunteria(50, 100)).toBeCloseTo(1.25, 6);
    // Un toque en el margen de tolerancia (fuera del radio) no baja de 1.
    expect(pesoPunteria(120, 100)).toBe(1);
    expect(pesoPunteria(10, 0)).toBe(1);
  });

  it('la tabla de niveles solo aprieta', () => {
    let previo = nivelesDiana(1);
    expect(previo).toEqual({ radio: 110, vida: 2200, simultaneas: 1, senuelos: 0, velocidad: 0 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesDiana(n);
      expect(p.radio).toBeLessThan(previo.radio);
      expect(p.vida).toBeLessThanOrEqual(previo.vida);
      expect(p.simultaneas).toBeGreaterThanOrEqual(previo.simultaneas);
      expect(p.senuelos).toBeGreaterThanOrEqual(previo.senuelos);
      expect(p.velocidad).toBeGreaterThanOrEqual(previo.velocidad);
      previo = p;
    }
    expect(previo).toEqual({ radio: 40, vida: 750, simultaneas: MAX_DIANAS, senuelos: 0.3, velocidad: 180 });
  });

  it('los tramos empiezan donde dice la cabecera', () => {
    expect(nivelesDiana(9).senuelos).toBe(0);
    expect(nivelesDiana(10).senuelos).toBeGreaterThan(0);
    expect(nivelesDiana(13).simultaneas).toBe(1);
    expect(nivelesDiana(14).simultaneas).toBe(2);
    expect(nivelesDiana(31).simultaneas).toBe(2);
    expect(nivelesDiana(32).simultaneas).toBe(3);
    expect(nivelesDiana(21).velocidad).toBe(0);
    expect(nivelesDiana(22).velocidad).toBe(40);
  });
});
