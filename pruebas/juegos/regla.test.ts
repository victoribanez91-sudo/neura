/**
 * Cambio de regla: la regla cambia con la frecuencia pedida, las figuras salen con la
 * proporción de incongruentes pedida y la curva de niveles solo se endurece.
 */
import { describe, expect, it } from 'vitest';
import {
  REGLAS,
  esIncongruente,
  generarEstimulo,
  ladoCorrecto,
  nivelesRegla,
  siguienteRegla,
  type Regla,
} from '../../src/juegos/regla/definicion';
import { Azar } from '../../src/nucleo/azar';

describe('Cambio de regla', () => {
  it('el botón correcto es el del rasgo que manda', () => {
    const e = { color: 0, forma: 1, tamano: 0 } as const;
    expect(ladoCorrecto('color', e)).toBe(0);
    expect(ladoCorrecto('forma', e)).toBe(1);
    expect(ladoCorrecto('tamano', e)).toBe(0);
  });

  it('la regla cambia con la probabilidad pedida y nunca sale de las que están en juego', () => {
    for (const cuantas of [2, 3]) {
      const azar = new Azar(500 + cuantas);
      let regla: Regla = 'color';
      let cambios = 0;
      const total = 4000;
      const vistas = new Set<Regla>();
      for (let i = 0; i < total; i++) {
        const nueva = siguienteRegla(azar, regla, cuantas, 0.3);
        expect(REGLAS.indexOf(nueva)).toBeLessThan(cuantas);
        if (nueva !== regla) cambios++;
        regla = nueva;
        vistas.add(nueva);
      }
      expect(cambios / total).toBeGreaterThan(0.27);
      expect(cambios / total).toBeLessThan(0.33);
      expect(vistas.size).toBe(cuantas);
    }
  });

  it('sin probabilidad de cambio la regla se mantiene, y una regla fuera de juego se sustituye', () => {
    const azar = new Azar(9);
    for (let i = 0; i < 50; i++) expect(siguienteRegla(azar, 'forma', 2, 0)).toBe('forma');
    for (let i = 0; i < 50; i++) expect(siguienteRegla(azar, 'tamano', 2, 0)).not.toBe('tamano');
  });

  it('con dos reglas, la proporción de figuras incongruentes es la pedida', () => {
    const azar = new Azar(77);
    let incongruentes = 0;
    let derecha = 0;
    const total = 6000;
    for (let i = 0; i < total; i++) {
      const regla: Regla = i % 2 === 0 ? 'color' : 'forma';
      const e = generarEstimulo(azar, regla, 2, 0.6);
      if (esIncongruente(regla, e, 2)) incongruentes++;
      if (ladoCorrecto(regla, e) === 1) derecha++;
    }
    expect(incongruentes / total).toBeGreaterThan(0.57);
    expect(incongruentes / total).toBeLessThan(0.63);
    // Los dos botones se piden por igual.
    expect(derecha / total).toBeGreaterThan(0.46);
    expect(derecha / total).toBeLessThan(0.54);
  });

  it('una figura congruente pide el mismo botón con todas las reglas en juego', () => {
    const azar = new Azar(3);
    for (let i = 0; i < 300; i++) {
      const e = generarEstimulo(azar, 'tamano', 3, 0);
      expect(e.color).toBe(e.tamano);
      expect(e.forma).toBe(e.tamano);
      expect(esIncongruente('tamano', e, 3)).toBe(false);
    }
  });

  it('con tres reglas hay más figuras incongruentes que con dos', () => {
    const azar = new Azar(11);
    let dos = 0;
    let tres = 0;
    for (let i = 0; i < 3000; i++) {
      if (esIncongruente('color', generarEstimulo(azar, 'color', 2, 0.5), 2)) dos++;
      if (esIncongruente('color', generarEstimulo(azar, 'color', 3, 0.5), 3)) tres++;
    }
    expect(tres).toBeGreaterThan(dos);
  });

  it('la curva de niveles solo se endurece', () => {
    let previo = nivelesRegla(1);
    expect(previo).toEqual({ limite: 3000, cambios: 0.2, aviso: 800, incongruentes: 0.5, reglas: 2 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesRegla(n);
      expect(p.limite).toBeLessThanOrEqual(previo.limite);
      expect(p.cambios).toBeGreaterThanOrEqual(previo.cambios);
      expect(p.aviso).toBeLessThanOrEqual(previo.aviso);
      expect(p.incongruentes).toBeGreaterThanOrEqual(previo.incongruentes);
      expect(p.reglas).toBeGreaterThanOrEqual(previo.reglas);
      previo = p;
    }
    expect(nivelesRegla(26).aviso).toBe(0);
    expect(nivelesRegla(29).reglas).toBe(2);
    expect(nivelesRegla(30).reglas).toBe(3);
    expect(nivelesRegla(50)).toEqual({ limite: 1000, cambios: 0.5, aviso: 0, incongruentes: 0.75, reglas: 3 });
  });
});
