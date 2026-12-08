/**
 * Lluvia de cálculos: cada operación generada da de verdad el resultado que dice, que es
 * siempre un entero no negativo y cabe en el visor; y la curva de niveles solo se endurece.
 */
import { describe, expect, it } from 'vitest';
import { MAX_CIFRAS, NOMBRE_TIPO, generarOperacion, nivelesLluvia } from '../../src/juegos/lluvia/definicion';
import { Azar } from '../../src/nucleo/azar';

/**
 * Calcula una operación escrita como «a × b + c» de forma independiente del generador:
 * primero multiplicaciones y divisiones, después sumas y restas, de izquierda a derecha.
 * Devuelve NaN si algo no cuadra (símbolo desconocido, división por cero o no exacta).
 */
function calcular(texto: string): number {
  const piezas = texto.split(' ');
  if (piezas.length % 2 === 0) return Number.NaN;
  const numeros: number[] = [];
  const signos: string[] = [];
  for (let i = 0; i < piezas.length; i++) {
    if (i % 2 === 0) {
      if (!/^\d+$/.test(piezas[i]!)) return Number.NaN;
      numeros.push(Number(piezas[i]));
    } else {
      signos.push(piezas[i]!);
    }
  }
  // Primera pasada: × y ÷.
  const terminos: number[] = [numeros[0]!];
  const sumas: string[] = [];
  for (let i = 0; i < signos.length; i++) {
    const s = signos[i]!;
    const n = numeros[i + 1]!;
    if (s === '×') terminos[terminos.length - 1] = terminos[terminos.length - 1]! * n;
    else if (s === '÷') {
      const previo = terminos[terminos.length - 1]!;
      if (n === 0 || previo % n !== 0) return Number.NaN;
      terminos[terminos.length - 1] = previo / n;
    } else if (s === '+' || s === '−') {
      sumas.push(s);
      terminos.push(n);
    } else return Number.NaN;
  }
  // Segunda pasada: + y −.
  let total = terminos[0]!;
  for (let i = 0; i < sumas.length; i++) total = sumas[i] === '+' ? total + terminos[i + 1]! : total - terminos[i + 1]!;
  return total;
}

describe('Lluvia de cálculos', () => {
  it('el comprobador de la prueba calcula bien', () => {
    expect(calcular('7 + 8')).toBe(15);
    expect(calcular('20 − 5 + 3')).toBe(18);
    expect(calcular('6 × 4 − 5')).toBe(19);
    expect(calcular('3 + 6 × 4')).toBe(27);
    expect(calcular('48 ÷ 6')).toBe(8);
    expect(calcular('7 ÷ 2')).toBeNaN();
    expect(calcular('7 ÷ 0')).toBeNaN();
  });

  for (let tipo = 1; tipo <= 6; tipo++) {
    it(`tramo ${tipo} (${NOMBRE_TIPO[tipo]}): el resultado es correcto, entero y no negativo`, () => {
      const azar = new Azar(300 + tipo);
      const signos = new Set<string>();
      for (const rango of [0, 0.25, 0.5, 0.75, 1]) {
        for (let i = 0; i < 400; i++) {
          const op = generarOperacion(azar, tipo, rango);
          expect(calcular(op.texto)).toBe(op.resultado);
          expect(Number.isInteger(op.resultado)).toBe(true);
          expect(op.resultado).toBeGreaterThanOrEqual(0);
          expect(String(op.resultado).length).toBeLessThanOrEqual(MAX_CIFRAS);
          for (const s of op.texto.split(' ')) if (!/^\d+$/.test(s)) signos.add(s);
        }
      }
      // Cada tramo usa las operaciones que anuncia.
      if (tipo === 1) expect([...signos]).toEqual(['+']);
      if (tipo === 2) expect(signos.size).toBe(2);
      if (tipo === 3) expect([...signos]).toEqual(['×']);
      if (tipo === 4) expect(signos.size).toBe(4);
      if (tipo >= 5) expect(signos.has('×')).toBe(true);
    });
  }

  it('los números crecen con el rango dentro de un tramo', () => {
    const maximo = (tipo: number, rango: number): number => {
      const azar = new Azar(17);
      let max = 0;
      for (let i = 0; i < 500; i++) max = Math.max(max, generarOperacion(azar, tipo, rango).resultado);
      return max;
    };
    for (const tipo of [1, 2, 3, 6]) expect(maximo(tipo, 1)).toBeGreaterThan(maximo(tipo, 0));
  });

  it('la misma semilla da las mismas operaciones', () => {
    const a = new Azar(8);
    const b = new Azar(8);
    for (let i = 0; i < 30; i++) expect(generarOperacion(a, 5, 0.5)).toEqual(generarOperacion(b, 5, 0.5));
  });

  it('la curva de niveles solo se endurece', () => {
    let previo = nivelesLluvia(1);
    expect(previo).toEqual({ tipo: 1, rango: 0, caida: 9000, intervalo: 3500, simultaneas: 1 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesLluvia(n);
      expect(p.tipo).toBeGreaterThanOrEqual(previo.tipo);
      if (p.tipo === previo.tipo) expect(p.rango).toBeGreaterThan(previo.rango);
      expect(p.caida).toBeLessThanOrEqual(previo.caida);
      expect(p.intervalo).toBeLessThanOrEqual(previo.intervalo);
      expect(p.simultaneas).toBeGreaterThanOrEqual(previo.simultaneas);
      expect(p.rango).toBeGreaterThanOrEqual(0);
      expect(p.rango).toBeLessThanOrEqual(1);
      previo = p;
    }
    expect(nivelesLluvia(50)).toEqual({ tipo: 6, rango: 1, caida: 4500, intervalo: 1600, simultaneas: 4 });
    expect(nivelesLluvia(8).tipo).toBe(1);
    expect(nivelesLluvia(9).tipo).toBe(2);
    expect(nivelesLluvia(25).tipo).toBe(4);
    expect(nivelesLluvia(45).tipo).toBe(6);
  });
});
