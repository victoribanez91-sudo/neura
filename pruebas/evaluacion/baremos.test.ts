import { describe, expect, it } from 'vitest';
import { NN_JOVENES, WOODS_2015, compararNN, compararReaccion, distribucionNormal, escalarNN, type PruebaNN } from '../../src/evaluacion/baremos';

const PRUEBAS: PruebaNN[] = [
  'digitosDirectos',
  'digitosInversos',
  'corsiDirectoSpan',
  'corsiDirectoTotal',
  'corsiInversoSpan',
  'corsiInversoTotal',
  'lnsSpan',
  'lnsTotal',
  'tmtA',
  'tmtB',
];

describe('Baremos NEURONORMA jóvenes (Tamayo et al., 2012)', () => {
  it('la tabla de datos tiene la forma del artículo', () => {
    expect(NN_JOVENES.percentiles).toHaveLength(17);
    expect(NN_JOVENES.percentiles.map((f) => f[0])).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    for (const p of PRUEBAS) expect(NN_JOVENES.bruta[p]!.length).toBeGreaterThan(4);
    for (const fila of Object.values(NN_JOVENES.ajusteEstudios)) expect(fila).toHaveLength(13);
    for (const m of Object.values(NN_JOVENES.ajusteEdadEstudios)) {
      expect(m).toHaveLength(13);
      for (const fila of m) expect(fila).toHaveLength(32);
    }
  });

  it('convierte brutas en escalares como la Tabla 1', () => {
    // Valores leídos directamente de la Tabla 1 del artículo.
    expect(escalarNN('digitosDirectos', 6)).toBe(10);
    expect(escalarNN('digitosDirectos', 9)).toBe(18);
    expect(escalarNN('digitosDirectos', 4)).toBe(4);
    expect(escalarNN('digitosInversos', 5)).toBe(11);
    expect(escalarNN('corsiDirectoSpan', 6)).toBe(11);
    expect(escalarNN('corsiDirectoTotal', 8)).toBe(9);
    expect(escalarNN('corsiInversoTotal', 13)).toBe(18);
    expect(escalarNN('lnsTotal', 11)).toBe(10);
    expect(escalarNN('lnsSpan', 4)).toBe(10);
    expect(escalarNN('tmtA', 26)).toBe(10);
    expect(escalarNN('tmtA', 12)).toBe(18);
    expect(escalarNN('tmtA', 70)).toBe(2);
    expect(escalarNN('tmtB', 58)).toBe(10);
    expect(escalarNN('tmtB', 158)).toBe(2);
  });

  it('una bruta que la tabla no lista recibe la escalar de la inmediata inferior', () => {
    expect(escalarNN('digitosDirectos', 2)).toBe(2); // Solo aparecen 0 y 3.
    expect(escalarNN('corsiDirectoTotal', 15)).toBe(18);
    expect(escalarNN('corsiDirectoSpan', 2)).toBe(2);
  });

  it('los tiempos del TMT no dejan huecos entre tramos', () => {
    for (const p of ['tmtA', 'tmtB'] as const) {
      for (let s = 1; s <= 400; s++) expect(escalarNN(p, s)).toBeGreaterThanOrEqual(2);
    }
  });

  it('aplica las correcciones de las Tablas 3 a 7', () => {
    const escalar = (p: PruebaNN, bruta: number, edad: number, est: number): number => {
      const c = compararNN(p, bruta, edad, est);
      if (!c.disponible) throw new Error(c.motivo);
      return c.escalar!;
    };
    // Tabla 3: dígitos directos, 8 años de estudios +1; 18 años de estudios -1.
    expect(escalar('digitosDirectos', 6, 30, 8)).toBe(11);
    expect(escalar('digitosDirectos', 6, 30, 13)).toBe(10);
    expect(escalar('digitosDirectos', 6, 30, 18)).toBe(9);
    // Tabla 3: Letras y números total, 20 años de estudios -2.
    expect(escalar('lnsTotal', 11, 30, 20)).toBe(8);
    // Tabla 4: Corsi directo (span), 49 años y 8 de estudios +3; 18 años y 20 de estudios -3.
    expect(escalar('corsiDirectoSpan', 6, 49, 8)).toBe(14);
    expect(escalar('corsiDirectoSpan', 6, 18, 20)).toBe(8);
    // Tabla 7: TMT A, 18 años y 20 de estudios -3; 49 años y 9 de estudios +2.
    expect(escalar('tmtA', 26, 18, 20)).toBe(7);
    expect(escalar('tmtA', 26, 49, 9)).toBe(12);
    // Corsi inverso (span) no tiene corrección en el artículo.
    expect(escalar('corsiInversoSpan', 5, 49, 8)).toBe(escalarNN('corsiInversoSpan', 5));
  });

  it('da el rango percentil de la fuente y un intervalo que lo contiene', () => {
    const c = compararNN('digitosDirectos', 6, 35, 13);
    expect(c).toMatchObject({ disponible: true, pMin: 41, pMax: 59, texto: '41–59', margenMin: 29, margenMax: 71 });
  });

  it('nunca extrapola: sin tabla, sin comparación', () => {
    expect(compararNN('tmtA', 30, 50, 12).disponible).toBe(false);
    expect(compararNN('tmtA', 30, 17, 12).disponible).toBe(false);
    expect(compararNN('tmtA', 30, 30, 7).disponible).toBe(false);
    expect(compararNN('tmtA', 30, null, 12).disponible).toBe(false);
    expect(compararNN('tmtA', 30, 30, null).disponible).toBe(false);
  });

  it('con más de 20 años de estudios usa la corrección de 20 y lo dice', () => {
    const c = compararNN('lnsTotal', 11, 30, 24);
    expect(c.disponible && c.escalar).toBe(8);
    expect(c.disponible && c.notas.join(' ')).toContain('20');
  });

  it('toda combinación de edad, estudios y prueba da un resultado dentro de la escala', () => {
    for (const p of PRUEBAS) {
      for (let edad = 18; edad <= 49; edad++) {
        for (let est = 8; est <= 20; est++) {
          for (const bruta of [0, 3, 6, 9, 25, 60, 200]) {
            const c = compararNN(p, bruta, edad, est);
            if (!c.disponible) throw new Error(`${p} ${edad} ${est}`);
            expect(c.escalar).toBeGreaterThanOrEqual(2);
            expect(c.escalar).toBeLessThanOrEqual(18);
            expect(c.margenMin).toBeLessThanOrEqual(c.pMin);
            expect(c.margenMax).toBeGreaterThanOrEqual(c.pMax);
          }
        }
      }
    }
  });
});

describe('Tiempo de reacción (Woods et al., 2015)', () => {
  it('los grupos de edad cubren de 18 a 65 sin huecos', () => {
    for (let edad = 18; edad <= 65; edad++) expect(WOODS_2015.grupos.filter((g) => edad >= g[0] && edad <= g[1])).toHaveLength(1);
    expect(WOODS_2015.grupos.reduce((s, g) => s + g[2], 0)).toBe(1469);
  });

  it('la normal estándar está bien aproximada', () => {
    expect(distribucionNormal(0)).toBeCloseTo(0.5, 6);
    expect(distribucionNormal(1.96)).toBeCloseTo(0.975, 3);
    expect(distribucionNormal(-1)).toBeCloseTo(0.1587, 3);
  });

  it('quien iguala la media del grupo, descontado el retardo, queda en el percentil 50', () => {
    // 32-38 años: media 224,8 ms con 17,8 ms de retardo del equipo de los autores.
    const c = compararReaccion(224.8 - 17.8 + 40, 40, 20, 35);
    expect(c).toMatchObject({ disponible: true, pMin: 50 });
    if (c.disponible) {
      expect(c.margenMin).toBeLessThan(50);
      expect(c.margenMax).toBeGreaterThan(50);
    }
  });

  it('más rápido es mejor percentil, y fuera de 18-65 no hay comparación', () => {
    const rapido = compararReaccion(200, 30, 15, 30);
    const lento = compararReaccion(300, 30, 15, 30);
    expect(rapido.disponible && lento.disponible && rapido.pMin > lento.pMin).toBe(true);
    expect(compararReaccion(250, 30, 15, 70).disponible).toBe(false);
    expect(compararReaccion(250, 30, 15, null).disponible).toBe(false);
  });
});
