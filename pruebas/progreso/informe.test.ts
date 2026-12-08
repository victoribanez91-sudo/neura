import { describe, expect, it } from 'vitest';
import { estadoInicial, type RegistroPartida } from '../../src/datos/esquema';
import { tamanoArchivo } from '../../src/nucleo/formato';
import type { AreaId } from '../../src/nucleo/tipos';
import { informeMensual } from '../../src/progreso/estadisticas';
import { diasDelMes, prepararInforme } from '../../src/ui/informe/datos';
import { partida } from '../ayudas';

const AREA: Record<string, AreaId> = { flechas: 'atencion', rayo: 'reflejos', lluvia: 'calculo' };
const areaDe = (id: string): AreaId | undefined => AREA[id];
const NOMBRE: Record<string, string> = { flechas: 'Flechas', rayo: 'Rayo', lluvia: 'Lluvia de cálculos' };
const nombreDe = (id: string): string => NOMBRE[id] ?? id;

/** Una partida el día `dia` del mes (2026), a mediodía. */
function jugada(juego: string, mes: number, dia: number, cambios: Partial<RegistroPartida> = {}): RegistroPartida {
  const fecha = new Date(2026, mes - 1, dia, 12, 0, 0).getTime();
  return partida({ juego, fecha, desfase: new Date(fecha).getTimezoneOffset(), ...cambios });
}

describe('Informe mensual: textos', () => {
  it('días de cada mes', () => {
    expect(diasDelMes('2026-02')).toBe(28);
    expect(diasDelMes('2028-02')).toBe(29);
    expect(diasDelMes('2026-11')).toBe(30);
    expect(diasDelMes('2026-12')).toBe(31);
  });

  it('un mes cerrado: título, periodo, cifras, áreas y resumen', () => {
    const e = estadoInicial(new Date(2026, 9, 1).getTime());
    e.enfoque = [{ id: 'f1', fecha: new Date(2026, 10, 5, 9).getTime(), tipo: 'enfoque', minutos: 25, ambiente: 'lluvia', completada: true, dispositivo: 'x' }];
    e.logros = { 'racha-3': new Date(2026, 10, 12).getTime() };
    const p = [
      // Octubre: punto de partida.
      ...[20, 21, 22, 23].map((d) => jugada('flechas', 10, d, { indice: 200, puntuacion: 1000 })),
      // Noviembre: mejora en atención, y reflejos por primera vez.
      ...[10, 11, 12, 13].map((d) => jugada('flechas', 11, d, { indice: 280, puntuacion: 1500 + d })),
      jugada('rayo', 11, 13, { indice: 240, tr: { media: 270, mediana: 262, desviacion: 20, n: 12 } }),
    ];
    const ahora = new Date(2026, 11, 8, 10).getTime();
    const t = prepararInforme(informeMensual(e, p, '2026-11', areaDe), nombreDe, ahora);

    expect(t.enCurso).toBe(false);
    expect(t.poster.titulo).toBe('Noviembre de 2026');
    expect(t.poster.periodo).toBe('Del 1 al 30 de noviembre');
    expect(t.poster.pie).toBe('Generado con Neura el 8 dic 2026');

    const cifra = (nombre: string) => t.poster.cifras.find((c) => c.nombre === nombre);
    expect(cifra('Días activos')?.valor).toBe('5');
    expect(cifra('Días activos')?.nota).toBe('de 30');
    expect(cifra('Partidas')?.valor).toBe('5');
    expect(cifra('Enfoque')?.valor).toBe('25 min');
    expect(cifra('Mejor racha')?.valor).toBe('4 días');
    expect(cifra('Reacción')?.valor).toBe('262 ms');
    expect(cifra('Récords')?.valor).toBe('1');
    expect(t.poster.cifras.length).toBeLessThanOrEqual(8);

    // Áreas: las ocho, con cambio solo donde hay dato antes y después.
    expect(t.poster.areas).toHaveLength(8);
    const atencion = t.poster.areas.find((a) => a.nombre === 'Atención')!;
    expect(atencion.valor).toBeGreaterThan(250);
    expect(atencion.cambio).toBeGreaterThan(50);
    const reflejos = t.poster.areas.find((a) => a.nombre === 'Reflejos')!;
    expect(reflejos.valor).toBe(240);
    expect(reflejos.cambio).toBeNull();
    expect(t.poster.areas.find((a) => a.nombre === 'Lenguaje')!.valor).toBeNull();
    expect(t.poster.tope).toBeGreaterThanOrEqual(atencion.valor!);

    expect(t.poster.masJugados[0]).toEqual({ nombre: 'Flechas', valor: '4 partidas' });
    expect(t.poster.records[0]?.nombre).toBe('Flechas');
    expect(t.poster.logros).toEqual(['Tres seguidos']);

    expect(t.poster.indice.signo).toBe('mas');
    expect(t.poster.indice.nota).toContain('más que al empezar el mes');
    expect(t.resumen[0]).toBe('Entrenaste 5 días de 30, con una racha de 4 días seguidos.');
    expect(t.resumen.some((f) => f.startsWith('Tu índice global ha subido'))).toBe(true);
    expect(t.resumen.some((f) => f.startsWith('Lo que más ha mejorado: Atención'))).toBe(true);
  });

  it('el mes en curso llega hasta hoy y lo dice', () => {
    const e = estadoInicial(new Date(2026, 10, 1).getTime());
    const p = [jugada('flechas', 12, 2, { indice: 200 }), jugada('flechas', 12, 3, { indice: 210 })];
    const ahora = new Date(2026, 11, 8, 10).getTime();
    const t = prepararInforme(informeMensual(e, p, '2026-12', areaDe), nombreDe, ahora);
    expect(t.enCurso).toBe(true);
    expect(t.poster.periodo).toBe('Del 1 al 8 de diciembre (mes en curso)');
    expect(t.poster.cifras[0]?.nota).toBe('de 8');
    expect(t.resumen[0]).toBe('Llevas 2 días de 8.');
    // Primer mes con datos: no hay con qué comparar.
    expect(t.poster.indice.signo).toBe('sin');
    expect(t.poster.indice.nota).toBe('Primer mes con datos');
  });

  it('un mes sin actividad no inventa nada', () => {
    const e = estadoInicial(new Date(2026, 0, 1).getTime());
    const t = prepararInforme(informeMensual(e, [], '2026-03', areaDe), nombreDe, new Date(2026, 11, 8).getTime());
    expect(t.resumen).toEqual(['Este mes no hay actividad registrada.']);
    expect(t.poster.indice.valor).toBe('—');
    expect(t.poster.masJugados).toEqual([]);
    expect(t.poster.records).toEqual([]);
  });

  it('una bajada se cuenta sin dramatizar', () => {
    const e = estadoInicial(new Date(2026, 9, 1).getTime());
    const p = [
      ...[20, 21, 22, 23].map((d) => jugada('flechas', 10, d, { indice: 300 })),
      ...[10, 11, 12, 13].map((d) => jugada('flechas', 11, d, { indice: 260 })),
    ];
    const t = prepararInforme(informeMensual(e, p, '2026-11', areaDe), nombreDe, new Date(2026, 11, 8).getTime());
    expect(t.poster.indice.signo).toBe('menos');
    expect(t.resumen.some((f) => f.includes('ha bajado') && f.includes('es normal que oscile'))).toBe(true);
    expect(t.resumen.some((f) => f.startsWith('Lo que más ha mejorado'))).toBe(false);
  });
});

describe('Tamaño de archivo', () => {
  it('bytes, kB y MB', () => {
    expect(tamanoArchivo(840)).toBe('840 B');
    expect(tamanoArchivo(36_069)).toBe('36 kB');
    expect(tamanoArchivo(1_400_000)).toBe('1,4 MB');
  });
});
