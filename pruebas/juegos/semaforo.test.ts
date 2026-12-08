/**
 * Semáforo (go/no-go): la tabla de niveles solo aprieta y el aspecto de la señal de alto
 * sigue los tramos previstos.
 */
import { describe, expect, it } from 'vitest';
import { aspectoAlto, huecoAlto, nivelesSemaforo } from '../../src/juegos/semaforo/definicion';

describe('Semáforo', () => {
  it('la tabla de niveles solo aprieta', () => {
    let previo = nivelesSemaforo(1);
    expect(previo).toEqual({ paso: 0.8, intervalo: 1500, ventana: 900, disperso: false, parecido: 0, tardias: 0, retardo: 0 });
    for (let n = 2; n <= 50; n++) {
      const p = nivelesSemaforo(n);
      expect(p.intervalo).toBeLessThanOrEqual(previo.intervalo);
      expect(p.ventana).toBeLessThanOrEqual(previo.ventana);
      expect(p.paso).toBeLessThanOrEqual(previo.paso);
      expect(p.parecido).toBeGreaterThanOrEqual(previo.parecido);
      expect(p.tardias).toBeGreaterThanOrEqual(previo.tardias);
      expect(p.retardo).toBeGreaterThanOrEqual(previo.retardo);
      previo = p;
    }
    expect(previo.intervalo).toBe(700);
    expect(previo.ventana).toBe(380);
    expect(previo.paso).toBe(0.75);
    expect(previo.parecido).toBe(1);
    expect(previo.tardias).toBe(0.5);
    expect(previo.retardo).toBe(200);
  });

  it('siempre queda un respiro entre una señal y la siguiente', () => {
    for (let n = 1; n <= 50; n++) {
      const p = nivelesSemaforo(n);
      expect(p.intervalo - p.ventana).toBeGreaterThanOrEqual(300);
      // Una señal tardía cambia antes de que acabe su plazo (y deja tiempo para frenar).
      expect(p.retardo).toBeLessThan(p.ventana - 150);
    }
  });

  it('los tramos empiezan donde dice la cabecera', () => {
    expect(nivelesSemaforo(14).disperso).toBe(false);
    expect(nivelesSemaforo(15).disperso).toBe(true);
    expect(nivelesSemaforo(24).parecido).toBe(0);
    expect(nivelesSemaforo(25).parecido).toBeGreaterThan(0);
    expect(nivelesSemaforo(37).tardias).toBe(0);
    expect(nivelesSemaforo(38).tardias).toBeGreaterThan(0);
    expect(aspectoAlto(nivelesSemaforo(10).parecido)).toBe('hexagono-rojo');
    expect(aspectoAlto(nivelesSemaforo(25).parecido)).toBe('hexagono-verde');
    expect(aspectoAlto(nivelesSemaforo(34).parecido)).toBe('hexagono-verde');
    expect(aspectoAlto(nivelesSemaforo(35).parecido)).toBe('hueco');
    expect(aspectoAlto(nivelesSemaforo(50).parecido)).toBe('hueco');
  });

  it('el hueco de la señal de alto se cierra con el parecido, sin llegar a desaparecer', () => {
    expect(huecoAlto(0.5)).toBeCloseTo(0.55, 6);
    expect(huecoAlto(1)).toBeCloseTo(0.2, 6);
    let previo = huecoAlto(0.5);
    for (let s = 0.55; s <= 1.0001; s += 0.05) {
      const h = huecoAlto(s);
      expect(h).toBeLessThan(previo);
      expect(h).toBeGreaterThanOrEqual(0.2 - 1e-9);
      previo = h;
    }
  });
});
