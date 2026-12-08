/**
 * Balanza: el comprobador por fuerza bruta razona bien y todos los puzles generados tienen
 * una respuesta única y deducible, que ninguna balanza da por sí sola.
 */
import { describe, expect, it } from 'vitest';
import {
  descartadas,
  generarBalanza,
  nivelesBalanza,
  resolverBalanza,
  type Pesada,
} from '../../src/juegos/balanza/definicion';
import { Azar } from '../../src/nucleo/azar';

describe('Balanza', () => {
  it('el comprobador deduce los extremos de una cadena de comparaciones', () => {
    // 0 > 1 y 2 < 1  ⇒  0 > 1 > 2
    const pesadas: Pesada[] = [
      { izquierda: [0], derecha: [1], relacion: 1 },
      { izquierda: [2], derecha: [1], relacion: -1 },
    ];
    expect(resolverBalanza(3, pesadas, 'mas')).toBe(0);
    expect(resolverBalanza(3, pesadas, 'menos')).toBe(2);
  });

  it('si la información no basta, no da respuesta', () => {
    // 0 > 1 y 2 > 1: la más pesada puede ser la 0 o la 2; la más ligera sí es la 1.
    const pesadas: Pesada[] = [
      { izquierda: [0], derecha: [1], relacion: 1 },
      { izquierda: [2], derecha: [1], relacion: 1 },
    ];
    expect(resolverBalanza(3, pesadas, 'mas')).toBeNull();
    expect(resolverBalanza(3, pesadas, 'menos')).toBe(1);
    // Una figura que no aparece en ninguna balanza lo deja todo abierto.
    expect(resolverBalanza(3, [{ izquierda: [0], derecha: [1], relacion: 1 }], 'mas')).toBeNull();
  });

  it('razona con sumas e igualdades', () => {
    // ●● = ■ (dos de la 0 equilibran una 1) y ▲ < ● (la 2 pesa menos que la 0).
    const pesadas: Pesada[] = [
      { izquierda: [0, 0], derecha: [1], relacion: 0 },
      { izquierda: [2], derecha: [0], relacion: -1 },
    ];
    expect(resolverBalanza(3, pesadas, 'mas')).toBe(1);
    expect(resolverBalanza(3, pesadas, 'menos')).toBe(2);
    // 0 + 1 < 2: la 2 pesa más que las otras dos, pero no se sabe cuál es la más ligera.
    const suma: Pesada[] = [{ izquierda: [0, 1], derecha: [2], relacion: -1 }];
    expect(resolverBalanza(3, suma, 'mas')).toBe(2);
    expect(resolverBalanza(3, suma, 'menos')).toBeNull();
  });

  it('sabe qué figuras descarta cada balanza', () => {
    expect(descartadas({ izquierda: [0], derecha: [1], relacion: 1 }, 'mas')).toEqual([1]);
    expect(descartadas({ izquierda: [0], derecha: [1], relacion: 1 }, 'menos')).toEqual([0]);
    expect(descartadas({ izquierda: [0, 1], derecha: [2], relacion: 0 }, 'mas')).toEqual([0, 1]);
    expect(descartadas({ izquierda: [2], derecha: [0, 0], relacion: 1 }, 'mas')).toEqual([0]);
    expect(descartadas({ izquierda: [2], derecha: [0, 1], relacion: 1 }, 'menos')).toEqual([2]);
    // Dos que juntas pesan MÁS que una no demuestran nada por sí solas.
    expect(descartadas({ izquierda: [0, 1], derecha: [2], relacion: 1 }, 'mas')).toEqual([]);
    expect(descartadas({ izquierda: [0, 1], derecha: [2, 3], relacion: 1 }, 'mas')).toEqual([]);
  });

  it('genera puzles coherentes, con respuesta única, en todos los tramos de nivel', () => {
    for (const nivel of [1, 4, 8, 9, 13, 17, 21, 26, 32, 38, 39, 45, 50]) {
      const p = nivelesBalanza(nivel);
      for (let semilla = 1; semilla <= 20; semilla++) {
        const puzle = generarBalanza(new Azar(nivel * 1000 + semilla), p);
        expect(puzle.figuras).toBe(p.figuras);
        expect(puzle.pesadas).toHaveLength(p.balanzas);
        expect(new Set(puzle.pesos).size).toBe(p.figuras);

        // Cada balanza dice la verdad sobre los pesos ocultos.
        for (const b of puzle.pesadas) {
          for (const lado of [b.izquierda, b.derecha]) {
            expect(lado.length).toBeGreaterThanOrEqual(1);
            expect(lado.length).toBeLessThanOrEqual(2);
            for (const f of lado) {
              expect(f).toBeGreaterThanOrEqual(0);
              expect(f).toBeLessThan(p.figuras);
            }
          }
          const izq = b.izquierda.reduce((s, f) => s + puzle.pesos[f]!, 0);
          const der = b.derecha.reduce((s, f) => s + puzle.pesos[f]!, 0);
          expect(b.relacion).toBe(izq > der ? 1 : izq < der ? -1 : 0);
        }

        // La respuesta es de verdad el extremo…
        const extremo = puzle.pregunta === 'mas' ? Math.max(...puzle.pesos) : Math.min(...puzle.pesos);
        expect(puzle.pesos[puzle.respuesta]).toBe(extremo);
        // …se puede deducir sin ambigüedad de lo que se ve…
        expect(resolverBalanza(puzle.figuras, puzle.pesadas, puzle.pregunta)).toBe(puzle.respuesta);
        // …y ninguna balanza la da ella sola.
        for (const b of puzle.pesadas) {
          expect(resolverBalanza(puzle.figuras, [b], puzle.pregunta) === puzle.respuesta).toBe(false);
        }
      }
    }
  });

  it('en los primeros niveles solo hay comparaciones de una contra una y se pregunta por la que más pesa', () => {
    const p = nivelesBalanza(5);
    for (let semilla = 1; semilla <= 30; semilla++) {
      const puzle = generarBalanza(new Azar(semilla), p);
      expect(puzle.pregunta).toBe('mas');
      for (const b of puzle.pesadas) {
        expect(b.izquierda).toHaveLength(1);
        expect(b.derecha).toHaveLength(1);
        expect(b.relacion === 0).toBe(false);
      }
    }
  });

  it('en los niveles altos aparecen sumas, igualdades y la pregunta por la que menos pesa', () => {
    const p = nivelesBalanza(45);
    let compuestas = 0;
    let igualdades = 0;
    let menos = 0;
    for (let semilla = 1; semilla <= 60; semilla++) {
      const puzle = generarBalanza(new Azar(7000 + semilla), p);
      if (puzle.pregunta === 'menos') menos++;
      for (const b of puzle.pesadas) {
        if (b.izquierda.length + b.derecha.length > 2) compuestas++;
        if (b.relacion === 0) igualdades++;
      }
    }
    expect(compuestas).toBeGreaterThan(20);
    expect(igualdades).toBeGreaterThan(3);
    expect(menos).toBeGreaterThan(10);
  });

  it('la misma semilla da el mismo puzle', () => {
    const p = nivelesBalanza(30);
    expect(generarBalanza(new Azar(99), p)).toEqual(generarBalanza(new Azar(99), p));
  });
});
