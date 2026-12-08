/**
 * Rutas: el camino generado tiene la longitud pedida, avanza por casillas vecinas y no
 * repite ninguna; la tabla de niveles cabe siempre en su rejilla.
 */
import { describe, expect, it } from 'vitest';
import { MAX_LADO, generarCamino, nivelesRutas, vecinas } from '../../src/juegos/rutas/definicion';
import { Azar } from '../../src/nucleo/azar';

function esValido(camino: number[], lado: number): boolean {
  const vistas = new Set<number>();
  for (let i = 0; i < camino.length; i++) {
    const c = camino[i]!;
    if (c < 0 || c >= lado * lado || vistas.has(c)) return false;
    vistas.add(c);
    if (i > 0) {
      const previa = camino[i - 1]!;
      const distancia = Math.abs((c % lado) - (previa % lado)) + Math.abs(Math.floor(c / lado) - Math.floor(previa / lado));
      if (distancia !== 1) return false;
    }
  }
  return true;
}

describe('Rutas', () => {
  it('las vecinas de una casilla son las de arriba, abajo, izquierda y derecha', () => {
    expect(vecinas(0, 4).sort((a, b) => a - b)).toEqual([1, 4]);
    expect(vecinas(5, 4).sort((a, b) => a - b)).toEqual([1, 4, 6, 9]);
    expect(vecinas(15, 4).sort((a, b) => a - b)).toEqual([11, 14]);
    expect(vecinas(3, 4).sort((a, b) => a - b)).toEqual([2, 7]);
  });

  it('genera caminos de la longitud pedida, por casillas vecinas y sin repetir', () => {
    const azar = new Azar(31);
    for (let lado = 3; lado <= MAX_LADO; lado++) {
      for (let longitud = 1; longitud <= Math.min(14, lado * lado); longitud++) {
        for (let k = 0; k < 25; k++) {
          const camino = generarCamino(azar, lado, longitud);
          expect(camino).toHaveLength(longitud);
          expect(esValido(camino, lado)).toBe(true);
        }
      }
    }
  });

  it('llega también a los casos límite (casi toda la rejilla)', () => {
    const azar = new Azar(8);
    for (let k = 0; k < 20; k++) {
      const casiTodo = generarCamino(azar, 4, 14);
      expect(casiTodo).toHaveLength(14);
      expect(esValido(casiTodo, 4)).toBe(true);
    }
    const entero = generarCamino(azar, 4, 16);
    expect(entero).toHaveLength(16);
    expect(esValido(entero, 4)).toBe(true);
    // Si se pide más de lo que cabe, se queda con lo que cabe.
    expect(generarCamino(azar, 3, 40)).toHaveLength(9);
  });

  it('la misma semilla da el mismo camino y semillas distintas dan caminos variados', () => {
    expect(generarCamino(new Azar(77), 6, 12)).toEqual(generarCamino(new Azar(77), 6, 12));
    const azar = new Azar(3);
    const salidas = new Set<number>();
    for (let k = 0; k < 60; k++) salidas.add(generarCamino(azar, 5, 6)[0]!);
    expect(salidas.size).toBeGreaterThan(10);
  });

  it('en todos los niveles el camino cabe en la rejilla y la dificultad no retrocede', () => {
    let previo = nivelesRutas(1);
    expect(previo).toEqual({ lado: 4, longitud: 4, ritmo: 450, salidaOculta: false });
    const azar = new Azar(12);
    for (let n = 1; n <= 50; n++) {
      const p = nivelesRutas(n);
      expect(p.longitud).toBeLessThanOrEqual(p.lado * p.lado);
      expect(p.lado).toBeGreaterThanOrEqual(previo.lado);
      expect(p.longitud).toBeGreaterThanOrEqual(previo.longitud);
      if (n > 1) expect(p.ritmo).toBeLessThan(previo.ritmo);
      expect(p.salidaOculta).toBe(n >= 25);
      expect(esValido(generarCamino(azar, p.lado, p.longitud), p.lado)).toBe(true);
      previo = p;
    }
    expect(nivelesRutas(50)).toEqual({ lado: MAX_LADO, longitud: 14, ritmo: 220, salidaOculta: true });
  });
});
