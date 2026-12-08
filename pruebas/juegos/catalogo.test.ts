/**
 * Pruebas comunes a todos los juegos del catálogo: metadatos completos y tablas de niveles
 * válidas del 1 al 50.
 */
import { describe, expect, it } from 'vitest';
import { JUEGOS } from '../../src/juegos/catalogo';
import { resumenNivel } from '../../src/motor/tipos';
import { AREAS, CATEGORIAS, INFO_CATEGORIA } from '../../src/nucleo/areas';
import { NIVEL_MAX, NIVEL_MIN } from '../../src/nucleo/tipos';

describe('Catálogo de juegos', () => {
  it('no repite identificadores ni números', () => {
    expect(new Set(JUEGOS.map((j) => j.id)).size).toBe(JUEGOS.length);
    expect(new Set(JUEGOS.map((j) => j.numero)).size).toBe(JUEGOS.length);
    for (const j of JUEGOS) {
      expect(j.numero).toBeGreaterThanOrEqual(1);
      expect(j.numero).toBeLessThanOrEqual(24);
      expect(j.id).toMatch(/^[a-z][a-z0-9-]*$/);
    }
  });

  for (const j of JUEGOS) {
    describe(`${j.numero}. ${j.nombre}`, () => {
      it('tiene los metadatos completos y coherentes', () => {
        expect(CATEGORIAS).toContain(j.categoria);
        expect(AREAS).toContain(j.area);
        expect(INFO_CATEGORIA[j.categoria].areas).toContain(j.area);
        expect(j.nombre.trim().length).toBeGreaterThanOrEqual(3);
        for (const texto of [j.lema, j.descripcion, j.entrena, j.base, j.controles.tactil, j.controles.teclado]) {
          expect(texto.trim().length).toBeGreaterThan(3);
        }
        expect(j.instrucciones.length).toBeGreaterThanOrEqual(2);
        expect(j.instrucciones.length).toBeLessThanOrEqual(4);
        expect(j.duracion).toBeGreaterThanOrEqual(60);
        expect(j.duracion).toBeLessThanOrEqual(120);
        expect(j.ensayosZen).toBeGreaterThan(0);
        expect(j.contrarreloj.inicio).toBeGreaterThanOrEqual(20);
        expect(j.contrarreloj.premio).toBeGreaterThan(0);
        expect(j.contrarreloj.castigo).toBeGreaterThan(0);
        expect(j.columnas.length).toBeGreaterThan(0);
      });

      it('no promete nada médico ni habla de inteligencia', () => {
        const textos = [j.lema, j.descripcion, j.entrena, j.base, ...j.instrucciones].join(' ').toLowerCase();
        for (const prohibida of ['coeficiente', ' ci ', 'cura', 'previene', 'demencia', 'alzheimer', 'más inteligente', 'garantiza']) {
          expect(textos.includes(prohibida)).toBe(false);
        }
      });

      it('define los 50 niveles con valores numéricos válidos', () => {
        for (let n = NIVEL_MIN; n <= NIVEL_MAX; n++) {
          const p = j.niveles(n) as Record<string, unknown>;
          for (const [clave, valor] of Object.entries(p)) {
            if (typeof valor === 'number') {
              expect(Number.isFinite(valor)).toBe(true);
              expect(valor).toBeGreaterThanOrEqual(0);
            } else if (typeof valor !== 'boolean' && typeof valor !== 'string') {
              throw new Error(`Parámetro «${clave}» de tipo inesperado en el nivel ${n}`);
            }
          }
          expect(resumenNivel(j, n).length).toBeGreaterThan(0);
        }
      });

      it('la tabla cambia de principio a fin (la dificultad progresa)', () => {
        expect(JSON.stringify(j.niveles(1))).not.toBe(JSON.stringify(j.niveles(50)));
        // No hay tramos largos de niveles idénticos: como mucho 3 seguidos iguales.
        let iguales = 0;
        for (let n = 2; n <= NIVEL_MAX; n++) {
          if (JSON.stringify(j.niveles(n)) === JSON.stringify(j.niveles(n - 1))) iguales++;
          else iguales = 0;
          expect(iguales).toBeLessThan(3);
        }
      });
    });
  }
});
