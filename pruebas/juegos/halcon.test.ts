/**
 * Ojo de halcón: geometría de las direcciones, teclas, figuras y tabla de niveles.
 */
import { describe, expect, it } from 'vitest';
import {
  DIRECCIONES,
  TECLA_DIRECCION,
  direccionDe,
  interiorEstrella,
  nivelesHalcon,
  pesoDestello,
} from '../../src/juegos/halcon/definicion';

describe('Ojo de halcón', () => {
  it('convierte un desplazamiento en una de las 8 direcciones (horario desde la derecha)', () => {
    expect(direccionDe(100, 0)).toBe(0);
    expect(direccionDe(100, 100)).toBe(1);
    expect(direccionDe(0, 100)).toBe(2);
    expect(direccionDe(-100, 100)).toBe(3);
    expect(direccionDe(-100, 0)).toBe(4);
    expect(direccionDe(-100, -100)).toBe(5);
    expect(direccionDe(0, -100)).toBe(6);
    expect(direccionDe(100, -100)).toBe(7);
    // Un toque algo desviado cae en el sector más cercano.
    expect(direccionDe(100, 30)).toBe(0);
    expect(direccionDe(100, -30)).toBe(0);
    expect(direccionDe(-100, -5)).toBe(4);
    expect(direccionDe(30, 100)).toBe(2);
    expect(direccionDe(60, 100)).toBe(1);
  });

  it('cada dirección reproduce el punto del que sale', () => {
    for (let k = 0; k < DIRECCIONES; k++) {
      const a = (k * Math.PI) / 4;
      expect(direccionDe(Math.cos(a) * 300, Math.sin(a) * 300)).toBe(k);
    }
  });

  it('las teclas siguen la disposición del teclado numérico y no se repiten', () => {
    expect(TECLA_DIRECCION).toHaveLength(DIRECCIONES);
    expect(new Set(TECLA_DIRECCION).size).toBe(DIRECCIONES);
    expect(TECLA_DIRECCION[0]).toBe('6');
    expect(TECLA_DIRECCION[2]).toBe('2');
    expect(TECLA_DIRECCION[4]).toBe('4');
    expect(TECLA_DIRECCION[6]).toBe('8');
    expect(TECLA_DIRECCION).not.toContain('5');
  });

  it('la estrella se acerca al rombo con el parecido, pero nunca llega a serlo', () => {
    expect(interiorEstrella(0)).toBeCloseTo(0.32, 6);
    expect(interiorEstrella(1)).toBeCloseTo(0.56, 6);
    expect(interiorEstrella(1)).toBeLessThan(Math.SQRT1_2 - 0.1);
    expect(interiorEstrella(5)).toBeCloseTo(0.56, 6);
    expect(interiorEstrella(-1)).toBeCloseTo(0.32, 6);
  });

  it('un destello más breve pesa más', () => {
    expect(pesoDestello(500)).toBe(1);
    expect(pesoDestello(900)).toBe(1);
    expect(pesoDestello(60)).toBe(2);
    expect(pesoDestello(280)).toBeCloseTo(1.5, 6);
  });

  it('la tabla de niveles solo aprieta', () => {
    let previo = nivelesHalcon(1);
    expect(previo).toEqual({ exposicion: 500, excentricidad: 250, distractores: 0, similitud: 0 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesHalcon(n);
      expect(p.exposicion).toBeLessThanOrEqual(previo.exposicion);
      expect(p.excentricidad).toBeGreaterThan(previo.excentricidad);
      expect(p.distractores).toBeGreaterThanOrEqual(previo.distractores);
      expect(p.similitud).toBeGreaterThanOrEqual(previo.similitud);
      previo = p;
    }
    expect(previo).toEqual({ exposicion: 60, excentricidad: 460, distractores: 24, similitud: 1 });
    expect(nivelesHalcon(11).distractores).toBe(0);
    expect(nivelesHalcon(12).distractores).toBe(4);
  });
});
