/**
 * Tinta (Stroop): el generador de ensayos respeta las proporciones del nivel y la tabla de
 * niveles nunca se hace más fácil.
 */
import { describe, expect, it } from 'vitest';
import { generarEnsayoTinta, nivelesTinta, respuestaTinta, type EnsayoTinta, type ParamsTinta } from '../../src/juegos/tinta/definicion';
import { Azar } from '../../src/nucleo/azar';

function muchos(p: ParamsTinta, semilla: number, n = 4000, forzar = false): EnsayoTinta[] {
  const azar = new Azar(semilla);
  const lista: EnsayoTinta[] = [];
  let previo: EnsayoTinta | null = null;
  for (let i = 0; i < n; i++) {
    previo = generarEnsayoTinta(azar, p, previo, forzar);
    lista.push(previo);
  }
  return lista;
}

describe('Tinta', () => {
  it('la respuesta correcta es la tinta, salvo con marco, que es la palabra', () => {
    expect(respuestaTinta({ palabra: 2, tinta: 0, inverso: false })).toBe(0);
    expect(respuestaTinta({ palabra: 2, tinta: 0, inverso: true })).toBe(2);
  });

  it('respeta la proporción de incongruentes y solo usa los colores del nivel', () => {
    const p: ParamsTinta = { limite: 2000, incongruentes: 0.6, colores: 4, inversos: 0 };
    const lista = muchos(p, 11);
    let incongruentes = 0;
    for (const e of lista) {
      expect(e.palabra).toBeGreaterThanOrEqual(0);
      expect(e.palabra).toBeLessThan(4);
      expect(e.tinta).toBeGreaterThanOrEqual(0);
      expect(e.tinta).toBeLessThan(4);
      expect(e.inverso).toBe(false);
      if (e.palabra !== e.tinta) incongruentes++;
    }
    const tasa = incongruentes / lista.length;
    expect(tasa).toBeGreaterThan(0.55);
    expect(tasa).toBeLessThan(0.66);
  });

  it('los ensayos con marco aparecen en la proporción pedida y son siempre incongruentes', () => {
    const p: ParamsTinta = { limite: 1200, incongruentes: 0.7, colores: 6, inversos: 0.3 };
    const lista = muchos(p, 23);
    let conMarco = 0;
    for (const e of lista) {
      if (!e.inverso) continue;
      conMarco++;
      expect(e.palabra === e.tinta).toBe(false);
    }
    const tasa = conMarco / lista.length;
    expect(tasa).toBeGreaterThan(0.26);
    expect(tasa).toBeLessThan(0.34);
  });

  it('sin marco en el nivel no sale ninguno, y «forzar congruente» lo cumple siempre', () => {
    const sinMarco = muchos({ limite: 2000, incongruentes: 0.8, colores: 5, inversos: 0 }, 5, 800);
    expect(sinMarco.some((e) => e.inverso)).toBe(false);
    const faciles = muchos({ limite: 2000, incongruentes: 0.8, colores: 5, inversos: 0.3 }, 6, 400, true);
    for (const e of faciles) {
      expect(e.palabra).toBe(e.tinta);
      expect(e.inverso).toBe(false);
    }
  });

  it('nunca repite exactamente el estímulo anterior', () => {
    const lista = muchos({ limite: 2000, incongruentes: 0.4, colores: 3, inversos: 0 }, 77, 3000);
    for (let i = 1; i < lista.length; i++) {
      const a = lista[i - 1]!;
      const b = lista[i]!;
      expect(a.palabra === b.palabra && a.tinta === b.tinta && a.inverso === b.inverso).toBe(false);
    }
  });

  it('la misma semilla da la misma serie', () => {
    const p = nivelesTinta(40);
    expect(muchos(p, 99, 200)).toEqual(muchos(p, 99, 200));
  });

  it('la tabla de niveles solo aprieta: menos tiempo, más incongruentes, más colores', () => {
    let previo = nivelesTinta(1);
    expect(previo).toEqual({ limite: 3000, incongruentes: 0.4, colores: 3, inversos: 0 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesTinta(n);
      expect(p.limite).toBeLessThanOrEqual(previo.limite);
      expect(p.incongruentes).toBeGreaterThanOrEqual(previo.incongruentes);
      expect(p.colores).toBeGreaterThanOrEqual(previo.colores);
      expect(p.inversos).toBeGreaterThanOrEqual(previo.inversos);
      previo = p;
    }
    expect(previo).toEqual({ limite: 900, incongruentes: 0.8, colores: 6, inversos: 0.3 });
    expect(nivelesTinta(27).inversos).toBe(0);
    expect(nivelesTinta(28).inversos).toBeGreaterThan(0);
  });
});
