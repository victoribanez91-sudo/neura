/**
 * Intruso: en cada conjunto generado hay exactamente un intruso, del tipo que toca, y el
 * resto de figuras son como deben ser.
 */
import { describe, expect, it } from 'vitest';
import {
  FORMAS_INTRUSO,
  GIRO_VISIBLE,
  MAX_ELEMENTOS,
  RELLENOS_INTRUSO,
  generarBusqueda,
  nivelesIntruso,
  type FiguraIntruso,
} from '../../src/juegos/intruso/definicion';
import { Azar } from '../../src/nucleo/azar';

function clave(f: FiguraIntruso): string {
  return `${f.forma}|${f.color}|${f.relleno}|${f.giro}`;
}

/** Tipos distintos de figura entre los distractores (todas menos el intruso). */
function tiposDeDistractor(figuras: FiguraIntruso[], intruso: number): Map<string, number> {
  const tipos = new Map<string, number>();
  figuras.forEach((f, i) => {
    if (i !== intruso) tipos.set(clave(f), (tipos.get(clave(f)) ?? 0) + 1);
  });
  return tipos;
}

describe('Intruso', () => {
  it('genera el número de figuras pedido con un único intruso en una posición válida', () => {
    const azar = new Azar(61);
    for (let tipo = 1; tipo <= 4; tipo++) {
      for (let n = 2; n <= MAX_ELEMENTOS; n += 3) {
        for (let k = 0; k < 10; k++) {
          const b = generarBusqueda(azar, n, tipo);
          expect(b.figuras).toHaveLength(n);
          expect(b.intruso).toBeGreaterThanOrEqual(0);
          expect(b.intruso).toBeLessThan(n);
          const raro = clave(b.figuras[b.intruso]!);
          const repetidos = b.figuras.filter((f) => clave(f) === raro).length;
          expect(repetidos).toBe(1);
          for (const f of b.figuras) {
            expect(f.forma).toBeGreaterThanOrEqual(0);
            expect(f.forma).toBeLessThan(FORMAS_INTRUSO.length);
            expect(f.color).toBeGreaterThanOrEqual(0);
            expect(f.color).toBeLessThan(6);
            expect(f.relleno).toBeGreaterThanOrEqual(0);
            expect(f.relleno).toBeLessThan(RELLENOS_INTRUSO.length);
          }
        }
      }
    }
  });

  it('tipo 1: todas iguales y el intruso con otra forma y otro color', () => {
    const azar = new Azar(62);
    for (let k = 0; k < 200; k++) {
      const b = generarBusqueda(azar, 12, 1);
      expect(tiposDeDistractor(b.figuras, b.intruso).size).toBe(1);
      const raro = b.figuras[b.intruso]!;
      const comun = b.figuras[b.intruso === 0 ? 1 : 0]!;
      expect(raro.forma === comun.forma).toBe(false);
      expect(raro.color === comun.color).toBe(false);
      expect(b.usaColor).toBe(true);
    }
  });

  it('tipo 2: el intruso se distingue solo por la forma o solo por el color', () => {
    const azar = new Azar(63);
    let porColor = 0;
    for (let k = 0; k < 200; k++) {
      const b = generarBusqueda(azar, 12, 2);
      expect(tiposDeDistractor(b.figuras, b.intruso).size).toBe(1);
      const raro = b.figuras[b.intruso]!;
      const comun = b.figuras[b.intruso === 0 ? 1 : 0]!;
      const otraForma = raro.forma !== comun.forma;
      const otroColor = raro.color !== comun.color;
      expect(otraForma !== otroColor).toBe(true);
      expect(b.usaColor).toBe(otroColor);
      if (otroColor) porColor++;
    }
    expect(porColor).toBeGreaterThan(50);
    expect(porColor).toBeLessThan(150);
  });

  it('tipo 3: dos tipos de distractor a partes iguales y un intruso que mezcla sus rasgos', () => {
    const azar = new Azar(64);
    for (let k = 0; k < 200; k++) {
      const n = 9 + (k % 12);
      const b = generarBusqueda(azar, n, 3);
      const tipos = tiposDeDistractor(b.figuras, b.intruso);
      expect(tipos.size).toBe(2);
      const cuentas = Array.from(tipos.values());
      expect(Math.abs(cuentas[0]! - cuentas[1]!)).toBeLessThanOrEqual(1);
      const raro = b.figuras[b.intruso]!;
      const formas = new Set<number>();
      const colores = new Set<number>();
      b.figuras.forEach((f, i) => {
        if (i !== b.intruso) {
          formas.add(f.forma);
          colores.add(f.color);
        }
      });
      expect(formas.size).toBe(2);
      expect(colores.size).toBe(2);
      // La forma y el color del intruso existen por separado entre los distractores…
      expect(formas.has(raro.forma)).toBe(true);
      expect(colores.has(raro.color)).toBe(true);
      // …pero nunca juntos: eso es lo que lo hace intruso.
      expect(tipos.has(clave(raro))).toBe(false);
      expect(b.usaColor).toBe(true);
    }
  });

  it('tipo 4: misma forma y color; cambia el giro o el relleno, y el giro siempre se ve', () => {
    const azar = new Azar(65);
    let girados = 0;
    for (let k = 0; k < 300; k++) {
      const b = generarBusqueda(azar, 20, 4);
      expect(tiposDeDistractor(b.figuras, b.intruso).size).toBe(1);
      const raro = b.figuras[b.intruso]!;
      const comun = b.figuras[b.intruso === 0 ? 1 : 0]!;
      expect(raro.forma).toBe(comun.forma);
      expect(raro.color).toBe(comun.color);
      const otroGiro = raro.giro !== comun.giro;
      const otroRelleno = raro.relleno !== comun.relleno;
      expect(otroGiro !== otroRelleno).toBe(true);
      expect(b.usaColor).toBe(false);
      if (otroGiro) {
        girados++;
        expect(comun.giro).toBe(0);
        expect(raro.giro).toBe(GIRO_VISIBLE[FORMAS_INTRUSO[raro.forma]!]);
        expect(raro.giro).toBeGreaterThan(0);
        // El círculo girado es idéntico: nunca se usa.
        expect(FORMAS_INTRUSO[raro.forma] === 'circulo').toBe(false);
      }
    }
    expect(girados).toBeGreaterThan(90);
    expect(girados).toBeLessThan(210);
  });

  it('el intruso aparece en todas las posiciones a la larga', () => {
    const azar = new Azar(66);
    const posiciones = new Set<number>();
    for (let k = 0; k < 400; k++) posiciones.add(generarBusqueda(azar, 10, 1).intruso);
    expect(posiciones.size).toBe(10);
  });

  it('la misma semilla da la misma búsqueda', () => {
    expect(generarBusqueda(new Azar(5), 30, 3)).toEqual(generarBusqueda(new Azar(5), 30, 3));
  });

  it('la tabla de niveles progresa: más figuras, menos tiempo y diferencias más difíciles', () => {
    let previo = nivelesIntruso(1);
    expect(previo).toEqual({ elementos: 6, limite: 6000, tipo: 1 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesIntruso(n);
      expect(p.elementos).toBeGreaterThanOrEqual(previo.elementos);
      expect(p.limite).toBeLessThan(previo.limite);
      expect(p.tipo).toBeGreaterThanOrEqual(previo.tipo);
      previo = p;
    }
    expect(nivelesIntruso(50)).toEqual({ elementos: MAX_ELEMENTOS, limite: 2500, tipo: 4 });
  });
});
