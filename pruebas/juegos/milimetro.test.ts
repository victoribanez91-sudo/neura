/**
 * Al milímetro: la curva de niveles solo se endurece y las ayudas de puntuación del error
 * se comportan como dicen.
 */
import { describe, expect, it } from 'vitest';
import { finura, nivelesMilimetro, pesoDeError, textoDeError } from '../../src/juegos/milimetro/definicion';

describe('Al milímetro', () => {
  it('el margen se estrecha y el recorrido se acorta nivel a nivel', () => {
    let previo = nivelesMilimetro(1);
    expect(previo.tolerancia).toBe(120);
    expect(previo.recorrido).toBe(2200);
    expect(previo.oculto).toBe(0);
    expect(previo.direcciones).toBe(false);
    for (let n = 2; n <= 50; n++) {
      const p = nivelesMilimetro(n);
      expect(p.tolerancia).toBeLessThanOrEqual(previo.tolerancia);
      expect(p.recorrido).toBeLessThan(previo.recorrido);
      expect(p.oculto).toBeGreaterThanOrEqual(previo.oculto);
      previo = p;
    }
    const ultimo = nivelesMilimetro(50);
    expect(ultimo.tolerancia).toBe(25);
    expect(ultimo.recorrido).toBe(1200);
    expect(ultimo.oculto).toBe(0.6);
    expect(ultimo.direcciones).toBe(true);
  });

  it('la cortina aparece en el nivel 15 y las direcciones en el 30', () => {
    expect(nivelesMilimetro(14).oculto).toBe(0);
    expect(nivelesMilimetro(15).oculto).toBe(0.15);
    expect(nivelesMilimetro(29).direcciones).toBe(false);
    expect(nivelesMilimetro(30).direcciones).toBe(true);
  });

  it('la finura vale 1 en el instante exacto y 0 en el borde del margen', () => {
    expect(finura(0, 100)).toBe(1);
    expect(finura(50, 100)).toBeCloseTo(0.5, 6);
    expect(finura(-50, 100)).toBeCloseTo(0.5, 6);
    expect(finura(100, 100)).toBe(0);
    expect(finura(300, 100)).toBe(0);
    expect(finura(10, 0)).toBe(0);
  });

  it('el peso del acierto va de 1 a 1,5', () => {
    expect(pesoDeError(0, 80)).toBeCloseTo(1.5, 6);
    expect(pesoDeError(80, 80)).toBeCloseTo(1, 6);
    expect(pesoDeError(-40, 80)).toBeCloseTo(1.25, 6);
  });

  it('describe el error con su signo', () => {
    expect(textoDeError(34.4)).toBe('+34 ms tarde');
    expect(textoDeError(-20.2)).toBe('−20 ms antes');
    expect(textoDeError(0.3)).toBe('¡Exacto!');
    expect(textoDeError(-0.4)).toBe('¡Exacto!');
  });
});
