import { describe, expect, it } from 'vitest';
import { reconstruirProgreso } from '../../src/datos/derivados';
import { estadoInicial, type RegistroPartida } from '../../src/datos/esquema';
import { MS_DIA, claveDia } from '../../src/nucleo/fechas';
import type { AreaId } from '../../src/nucleo/tipos';
import {
  LOGROS,
  avanceDeLogro,
  calcularRecords,
  logroCumplido,
  logroPorId,
  logrosNuevos,
  medirLogros,
  textoDeAvance,
} from '../../src/progreso/logros';
import { partida } from '../ayudas';

/** Miércoles 14 de enero de 2026 a mediodía, hora local. */
const HOY = new Date(2026, 0, 14, 12, 0, 0).getTime();
const DIA = claveDia(HOY);

const AREA: Record<string, AreaId> = { constelacion: 'memoria', flechas: 'atencion', rayo: 'reflejos', lluvia: 'calculo' };
const areaDe = (id: string): AreaId | undefined => AREA[id];

function jugada(juego: string, dias: number, cambios: Partial<RegistroPartida> = {}, hora = 12): RegistroPartida {
  const base = new Date(HOY + dias * MS_DIA);
  const fecha = new Date(base.getFullYear(), base.getMonth(), base.getDate(), hora, 0, 0).getTime();
  return partida({ juego, fecha, desfase: new Date(fecha).getTimezoneOffset(), ...cambios });
}

describe('Catálogo de logros', () => {
  it('los identificadores son únicos y todos tienen nombre, descripción y meta', () => {
    const ids = new Set(LOGROS.map((l) => l.id));
    expect(ids.size).toBe(LOGROS.length);
    expect(LOGROS.length).toBeGreaterThanOrEqual(40);
    for (const l of LOGROS) {
      expect(l.nombre.length).toBeGreaterThan(3);
      expect(l.descripcion.endsWith('.')).toBe(true);
      expect(l.meta).toBeGreaterThan(0);
      expect(logroPorId(l.id)).toBe(l);
    }
  });

  it('ningún nombre se repite', () => {
    const nombres = LOGROS.map((l) => l.nombre);
    expect(new Set(nombres).size).toBe(nombres.length);
  });
});

describe('Medidas de los logros', () => {
  it('sin datos, todo a cero y ningún logro cumplido', () => {
    const e = estadoInicial(HOY);
    const m = medirLogros(e, [], areaDe, DIA);
    expect(m.partidas).toBe(0);
    expect(m.rachaMejor).toBe(0);
    expect(m.reaccion).toBe(0);
    expect(logrosNuevos(e, m)).toEqual([]);
    for (const l of LOGROS) expect(avanceDeLogro(l, m)).toBe(0);
  });

  it('cuenta racha, días, juegos distintos, variantes y minutos', () => {
    const e = estadoInicial(HOY);
    const p = [
      jugada('flechas', -3),
      jugada('flechas', -2, { variante: 'zen', nivelSiguiente: undefined }),
      jugada('constelacion', -1, { variante: 'contrarreloj', nivelSiguiente: undefined }),
      jugada('rayo', 0, { duracion: 120 }),
    ];
    const m = medirLogros(e, p, areaDe, DIA);
    expect(m.partidas).toBe(4);
    expect(m.diasActivos).toBe(4);
    expect(m.rachaMejor).toBe(4);
    expect(m.juegosDistintos).toBe(3);
    expect(m.variantes).toBe(3);
    expect(m.minutosJuego).toBe(6);
    const nuevos = logrosNuevos(e, m);
    expect(nuevos).toContain('partidas-1');
    expect(nuevos).toContain('racha-3');
    expect(nuevos).toContain('variantes-3');
    expect(nuevos).not.toContain('racha-7');
  });

  it('lo ya anotado no vuelve a salir como nuevo', () => {
    const e = estadoInicial(HOY);
    const p = [jugada('flechas', 0)];
    e.logros['partidas-1'] = HOY;
    expect(logrosNuevos(e, medirLogros(e, p, areaDe, DIA))).not.toContain('partidas-1');
  });

  it('nivel máximo, juegos a nivel 20 y estrellas salen del progreso por juego', () => {
    const e = estadoInicial(HOY);
    const p = [
      jugada('flechas', -2, { nivelFinal: 21.4, nivelSiguiente: 21 }),
      jugada('constelacion', -1, { nivelFinal: 8.2, nivelSiguiente: 8 }),
      // Nivel fijo 25 superado con tres estrellas: también demuestra el nivel.
      jugada('constelacion', 0, { modo: 'nivel', nivel: 25, nivelFinal: 25, nivelSiguiente: undefined, estrellas: 3 }),
    ];
    e.juegos = reconstruirProgreso(p);
    const m = medirLogros(e, p, areaDe, DIA);
    expect(m.nivelMax).toBe(25);
    expect(m.juegosNivel20).toBe(2);
    expect(m.estrellas).toBe(3);
    expect(logroCumplido(logroPorId('nivel-20')!, m)).toBe(true);
    expect(logroCumplido(logroPorId('nivel-30')!, m)).toBe(false);
  });

  it('la partida perfecta exige doce ensayos sin fallos', () => {
    const e = estadoInicial(HOY);
    const corta = [jugada('flechas', 0, { ensayos: 8, aciertos: 8, errores: 0, precision: 1 })];
    expect(medirLogros(e, corta, areaDe, DIA).partidaPerfecta).toBe(0);
    const larga = [jugada('flechas', 0, { ensayos: 20, aciertos: 20, errores: 0, precision: 1 })];
    expect(medirLogros(e, larga, areaDe, DIA).partidaPerfecta).toBe(1);
  });

  it('la reacción es la mejor mediana de Rayo y el logro se cumple al BAJAR de la meta', () => {
    const e = estadoInicial(HOY);
    const tr = (mediana: number, n = 12): RegistroPartida['tr'] => ({ media: mediana + 10, mediana, desviacion: 30, n });
    const p = [
      jugada('rayo', -2, { tr: tr(282) }),
      jugada('rayo', -1, { tr: tr(246) }),
      // Con muy pocas respuestas no cuenta, aunque sea rapidísima.
      jugada('rayo', 0, { tr: tr(190, 3) }),
      // Otro juego no cuenta.
      jugada('flechas', 0, { tr: tr(150) }),
    ];
    const m = medirLogros(e, p, areaDe, DIA);
    expect(m.reaccion).toBe(246);
    expect(logroCumplido(logroPorId('reaccion-250')!, m)).toBe(true);
    expect(logroCumplido(logroPorId('reaccion-220')!, m)).toBe(false);
    expect(textoDeAvance(logroPorId('reaccion-220')!, m)).toBe('Tu mejor marca: 246 ms');
    const avance = avanceDeLogro(logroPorId('reaccion-220')!, m);
    expect(avance).toBeGreaterThan(0.8);
    expect(avance).toBeLessThan(1);
  });

  it('enfoque: bloques de 20 minutos o más, minutos y respiraciones', () => {
    const e = estadoInicial(HOY);
    e.enfoque = [
      { id: 'a', fecha: HOY, tipo: 'enfoque', minutos: 25, ambiente: 'lluvia', completada: true, dispositivo: 'x' },
      { id: 'b', fecha: HOY, tipo: 'enfoque', minutos: 8, ambiente: 'lluvia', completada: false, dispositivo: 'x' },
      { id: 'c', fecha: HOY, tipo: 'respiracion', minutos: 1, ambiente: 'silencio', completada: true, dispositivo: 'x' },
      { id: 'd', fecha: HOY, tipo: 'respiracion', minutos: 0.4, ambiente: 'silencio', completada: false, dispositivo: 'x' },
    ];
    const m = medirLogros(e, [], areaDe, DIA);
    expect(m.bloquesEnfoque).toBe(1);
    expect(m.minutosEnfoque).toBe(33);
    expect(m.respiraciones).toBe(1);
    expect(logrosNuevos(e, m)).toContain('bloques-1');
  });

  it('madrugador y fines de semana completos', () => {
    const e = estadoInicial(HOY);
    // El 10 y el 11 de enero de 2026 son sábado y domingo.
    const p = [jugada('flechas', -4, {}, 7), jugada('flechas', -3, {}, 7), jugada('flechas', -1, {}, 7), jugada('flechas', -1, {}, 6)];
    const m = medirLogros(e, p, areaDe, DIA);
    expect(m.diasMadrugador).toBe(3);
    expect(m.findesCompletos).toBe(1);
  });

  it('texto de avance para metas contables y de una sola vez', () => {
    const e = estadoInicial(HOY);
    const p = [jugada('flechas', 0), jugada('flechas', 0)];
    const m = medirLogros(e, p, areaDe, DIA);
    expect(textoDeAvance(logroPorId('partidas-50')!, m)).toBe('2 de 50');
    expect(textoDeAvance(logroPorId('perfecta-1')!, m)).toBe('Pendiente');
    expect(avanceDeLogro(logroPorId('partidas-50')!, m)).toBeCloseTo(0.04, 5);
  });
});

describe('Récords', () => {
  it('mejor partida, reacción, racha de aciertos, mejor día y nivel', () => {
    const e = estadoInicial(HOY);
    const p = [
      jugada('flechas', -2, { puntuacion: 4000, rachaMax: 12, nivelFinal: 14.6 }),
      jugada('constelacion', -1, { puntuacion: 9000, rachaMax: 31, duracion: 600 }),
      // El medidor diario y las variantes no cuentan como mejor partida.
      jugada('rayo', 0, { modo: 'medidor', puntuacion: 99999, tr: { media: 260, mediana: 251, desviacion: 20, n: 10 } }),
      jugada('flechas', 0, { variante: 'contrarreloj', puntuacion: 88888, nivelSiguiente: undefined }),
    ];
    e.juegos = reconstruirProgreso(p);
    const r = calcularRecords(e, p, DIA);
    expect(r.mejorPartida?.juego).toBe('constelacion');
    expect(r.mejorPartida?.puntuacion).toBe(9000);
    expect(r.reaccion?.ms).toBe(251);
    expect(r.rachaAciertos?.juego).toBe('constelacion');
    expect(r.rachaAciertos?.racha).toBe(31);
    expect(r.mejorDia?.minutos).toBe(10);
    expect(r.rachaDias).toBe(3);
    expect(r.nivel).toEqual({ juego: 'flechas', nivel: 14 });
  });

  it('sin datos no hay récords', () => {
    const r = calcularRecords(estadoInicial(HOY), [], DIA);
    expect(r.mejorPartida).toBeNull();
    expect(r.reaccion).toBeNull();
    expect(r.rachaAciertos).toBeNull();
    expect(r.mejorDia).toBeNull();
    expect(r.nivel).toBeNull();
    expect(r.rachaDias).toBe(0);
  });
});
