/**
 * Pruebas del progreso: índices, racha, lectura de resultados y estadísticas.
 */
import { describe, expect, it } from 'vitest';
import { estadoInicial, progresoVacio, type RegistroPartida } from '../../src/datos/esquema';
import { MS_DIA, claveDia, sumarDias } from '../../src/nucleo/fechas';
import type { AreaId } from '../../src/nucleo/tipos';
import { actividadPorDia, calcularRacha, diaDePartida } from '../../src/progreso/actividad';
import {
  evolucionDeJuego,
  informeMensual,
  mapaDeCalor,
  rendimientoPorAmbiente,
  rendimientoPorFranja,
  resumenGeneral,
  serieReflejos,
} from '../../src/progreso/estadisticas';
import { calcularIndices, nivelSugerido } from '../../src/progreso/indices';
import { compararResultado, cuentaParaIndice } from '../../src/progreso/resultado';
import { partida } from '../ayudas';

/** Miércoles 14 de enero de 2026 a mediodía, hora local. */
const HOY = new Date(2026, 0, 14, 12, 0, 0).getTime();
const DIA = claveDia(HOY);

const AREA: Record<string, AreaId> = {
  constelacion: 'memoria',
  pulso: 'memoria',
  flechas: 'atencion',
  rayo: 'reflejos',
  lluvia: 'calculo',
};
const areaDe = (id: string): AreaId | undefined => AREA[id];

function jugada(juego: string, dias: number, cambios: Partial<RegistroPartida> = {}, hora = 12): RegistroPartida {
  const base = new Date(HOY + dias * MS_DIA);
  const fecha = new Date(base.getFullYear(), base.getMonth(), base.getDate(), hora, 0, 0).getTime();
  return partida({ juego, fecha, desfase: new Date(fecha).getTimezoneOffset(), ...cambios });
}

describe('Índices', () => {
  it('el índice de un juego pesa más las partidas recientes', () => {
    const p = [jugada('flechas', -5, { indice: 100 }), jugada('flechas', -4, { indice: 100 }), jugada('flechas', -1, { indice: 300 })];
    const i = calcularIndices(p, areaDe);
    const flechas = i.juegos.get('flechas')!;
    expect(flechas.partidas).toBe(3);
    expect(flechas.indice).toBeGreaterThan(167);
    expect(flechas.indice).toBeLessThan(300);
  });

  it('el índice de un área promedia sus juegos y el global, las áreas con datos', () => {
    const p = [
      ...[1, 2, 3, 4].map((d) => jugada('constelacion', -d, { indice: 200 })),
      ...[1, 2, 3, 4].map((d) => jugada('pulso', -d, { indice: 400 })),
      ...[1, 2, 3, 4].map((d) => jugada('flechas', -d, { indice: 500 })),
    ];
    const i = calcularIndices(p, areaDe);
    expect(i.areas.memoria).toBe(300);
    expect(i.areas.atencion).toBe(500);
    expect(i.areas.lenguaje).toBeNull();
    expect(i.global).toBe(400);
    expect(i.cobertura).toBe(2);
  });

  it('solo cuentan las partidas clásicas con respuestas', () => {
    expect(cuentaParaIndice(jugada('flechas', 0))).toBe(true);
    expect(cuentaParaIndice(jugada('flechas', 0, { variante: 'zen' }))).toBe(false);
    expect(cuentaParaIndice(jugada('flechas', 0, { variante: 'contrarreloj' }))).toBe(false);
    expect(cuentaParaIndice(jugada('flechas', 0, { modo: 'medidor' }))).toBe(false);
    expect(cuentaParaIndice(jugada('flechas', 0, { ensayos: 0 }))).toBe(false);
    const i = calcularIndices([jugada('flechas', -1, { variante: 'zen', indice: 900 })], areaDe);
    expect(i.global).toBeNull();
  });

  it('puede calcularse «a fecha de» para comparar con el pasado', () => {
    const p = [jugada('flechas', -40, { indice: 100 }), jugada('flechas', -1, { indice: 500 })];
    const antes = calcularIndices(p, areaDe, HOY - 30 * MS_DIA);
    expect(antes.areas.atencion).toBe(100);
    expect(calcularIndices(p, areaDe).areas.atencion).toBeGreaterThan(100);
  });

  it('sugiere un nivel prudente para un juego sin estrenar', () => {
    const p = [1, 2, 3, 4].map((d) => jugada('constelacion', -d, { indice: 400 }));
    const i = calcularIndices(p, areaDe);
    expect(nivelSugerido('constelacion', i, areaDe)).toBe(20);
    expect(nivelSugerido('pulso', i, areaDe)).toBe(12);
    expect(nivelSugerido('flechas', i, areaDe)).toBe(1);
  });
});

describe('Actividad y racha', () => {
  it('agrupa por el día local en que se jugó', () => {
    const p = jugada('flechas', 0, {}, 23);
    expect(diaDePartida(p)).toBe(DIA);
    const dias = actividadPorDia([p, jugada('rayo', 0, { duracion: 30 }), jugada('rayo', -1)]);
    expect(dias.get(DIA)?.partidas).toBe(2);
    expect(dias.get(DIA)?.segundos).toBe(120);
    expect(dias.size).toBe(2);
  });

  it('cuenta los días seguidos hasta hoy, o hasta ayer si hoy aún no se ha hecho nada', () => {
    const dias = new Set([DIA, sumarDias(DIA, -1), sumarDias(DIA, -2), sumarDias(DIA, -5), sumarDias(DIA, -6)]);
    const r = calcularRacha(dias, DIA);
    expect(r.actual).toBe(3);
    expect(r.hoyHecho).toBe(true);
    expect(r.mejor).toBe(3);
    const manana = calcularRacha(dias, sumarDias(DIA, 1));
    expect(manana.actual).toBe(3);
    expect(manana.hoyHecho).toBe(false);
    expect(calcularRacha(dias, sumarDias(DIA, 2)).actual).toBe(0);
    expect(calcularRacha(new Set<string>(), DIA)).toEqual({ actual: 0, mejor: 0, hoyHecho: false });
  });

  it('las sesiones de enfoque también cuentan como actividad', () => {
    const e = estadoInicial(HOY);
    e.enfoque.push({ id: 'e1', fecha: HOY, tipo: 'enfoque', minutos: 25, ambiente: 'lluvia', completada: true, dispositivo: 'pc' });
    const dias = actividadPorDia([], e.enfoque);
    expect(dias.get(DIA)?.minutosEnfoque).toBe(25);
    const resumen = resumenGeneral(e, [jugada('flechas', -1, { duracion: 120 })], DIA);
    expect(resumen.minutosEnfoque).toBe(25);
    expect(resumen.minutosJuego).toBe(2);
    expect(resumen.racha.actual).toBe(2);
    expect(resumen.diasActivos).toBe(2);
  });
});

describe('Lectura de un resultado', () => {
  it('detecta un récord personal (pero no en la primera partida)', () => {
    const r = jugada('flechas', 0, { puntuacion: 5000 });
    expect(compararResultado(r, undefined, []).esRecord).toBe(true);
    expect(compararResultado(r, undefined, []).primeraVez).toBe(true);
    // Batir un cero no se anuncia.
    expect(compararResultado(r, undefined, []).superaMarca).toBe(false);
    const previo = { ...progresoVacio(), partidas: 3, mejorPuntuacion: 4000 };
    const c = compararResultado(r, previo, []);
    expect(c.esRecord).toBe(true);
    expect(c.superaMarca).toBe(true);
    expect(c.comentario).toBe('Tu mejor puntuación hasta ahora en este juego.');
    expect(c.primeraVez).toBe(false);
    expect(c.mejorAnterior).toBe(4000);
    expect(compararResultado(jugada('flechas', 0, { puntuacion: 3000 }), previo, []).esRecord).toBe(false);
  });

  it('el récord de contrarreloj va por separado y zen no tiene récord', () => {
    const previo = { ...progresoVacio(), partidas: 3, mejorPuntuacion: 9000, mejorContrarreloj: 1000 };
    const contrarreloj = compararResultado(jugada('flechas', 0, { variante: 'contrarreloj', puntuacion: 2000 }), previo, []);
    expect(contrarreloj.esRecord).toBe(true);
    expect(contrarreloj.superaMarca).toBe(true);
    expect(contrarreloj.comentario).toBe('Tu mejor contrarreloj hasta ahora en este juego.');
    expect(compararResultado(jugada('flechas', 0, { variante: 'zen', puntuacion: 99999 }), previo, []).esRecord).toBe(false);
    // Primera vez en contrarreloj de un juego ya jugado en clásico: no hay marca que batir.
    const sinMarca = { ...progresoVacio(), partidas: 3, mejorPuntuacion: 9000 };
    const primera = compararResultado(jugada('flechas', 0, { variante: 'contrarreloj', puntuacion: 2000 }), sinMarca, []);
    expect(primera.superaMarca).toBe(false);
    expect(primera.comentario).toBe('En contrarreloj cada acierto suma tiempo y cada fallo lo resta.');
  });

  it('informa del cambio de nivel y de las estrellas ganadas', () => {
    const adaptativa = jugada('flechas', 0, { nivel: 12, nivelSiguiente: 14.2 });
    const c = compararResultado(adaptativa, { ...progresoVacio(), partidas: 1 }, []);
    expect(c.nivelAntes).toBe(12);
    expect(c.nivelDespues).toBe(14);

    const previo = { ...progresoVacio(), partidas: 5, porNivel: { '20': { puntuacion: 100, estrellas: 1, fecha: 1 } } };
    const fija = jugada('flechas', 0, { modo: 'nivel', nivel: 20, estrellas: 3, nivelSiguiente: undefined });
    const f = compararResultado(fija, previo, []);
    expect(f.estrellasAntes).toBe(1);
    expect(f.masEstrellas).toBe(true);
    expect(f.nivelAntes).toBeNull();
  });

  it('compara con el índice habitual y siempre comenta algo', () => {
    const anteriores = [1, 2, 3, 4].map((d) => jugada('flechas', -d, { indice: 200 }));
    const c = compararResultado(jugada('flechas', 0, { indice: 260 }), { ...progresoVacio(), partidas: 4 }, anteriores);
    expect(c.indiceHabitual).toBe(200);
    expect(c.comentario.length).toBeGreaterThan(10);
    expect(compararResultado(jugada('flechas', 0, { ensayos: 0 }), undefined, []).comentario).toMatch(/no se guarda/);
  });
});

describe('Estadísticas', () => {
  it('detecta la tendencia de un juego', () => {
    const sube = [1, 2, 3, 4, 5, 6].map((k) => jugada('flechas', -10 + k, { indice: 100 + k * 30 }));
    expect(evolucionDeJuego(sube, 'flechas').tendencia).toBe('subiendo');
    const baja = [1, 2, 3, 4, 5, 6].map((k) => jugada('flechas', -10 + k, { indice: 400 - k * 30 }));
    expect(evolucionDeJuego(baja, 'flechas').tendencia).toBe('bajando');
    const plana = [1, 2, 3, 4, 5, 6].map((k) => jugada('flechas', -10 + k, { indice: 300 + (k % 2) }));
    expect(evolucionDeJuego(plana, 'flechas').tendencia).toBe('estable');
    expect(evolucionDeJuego(sube.slice(0, 2), 'flechas').tendencia).toBe('pocos-datos');
    expect(evolucionDeJuego(sube, 'flechas').puntos).toHaveLength(6);
  });

  it('la serie de reflejos separa por día y por tipo de entrada', () => {
    const tr = (mediana: number, n = 10) => ({ media: mediana, mediana, desviacion: 20, n });
    const p = [
      jugada('rayo', -1, { entrada: 'raton', tr: tr(250), trEntrada: { raton: tr(250) } }),
      jugada('rayo', -1, { entrada: 'raton', tr: tr(270), trEntrada: { raton: tr(270) } }),
      jugada('rayo', -1, { entrada: 'tactil', tr: tr(310), trEntrada: { tactil: tr(310) } }),
      jugada('rayo', 0, { entrada: 'raton', tr: tr(240), trEntrada: { raton: tr(240) } }),
      jugada('rayo', 0, { entrada: 'raton', tr: tr(200, 2), trEntrada: { raton: tr(200, 2) } }),
      jugada('flechas', 0, { entrada: 'raton', tr: tr(500), trEntrada: { raton: tr(500) } }),
    ];
    const serie = serieReflejos(p);
    expect(serie).toHaveLength(3);
    const ayerRaton = serie.find((s) => s.dia === sumarDias(DIA, -1) && s.entrada === 'raton')!;
    expect(ayerRaton.ms).toBe(260);
    expect(ayerRaton.partidas).toBe(2);
    expect(serie.find((s) => s.dia === DIA)!.ms).toBe(240);
  });

  it('el mapa de calor tiene una columna por semana, de lunes a domingo', () => {
    const dias = actividadPorDia([jugada('flechas', 0, { duracion: 600 }), jugada('flechas', -1, { duracion: 60 })]);
    const mapa = mapaDeCalor(dias, 12, DIA);
    expect(mapa).toHaveLength(12);
    expect(mapa.every((c) => c.length === 7)).toBe(true);
    const ultima = mapa[11]!;
    // El 14 de enero de 2026 es miércoles: tercera fila de la última columna.
    expect(ultima[2]!.dia).toBe(DIA);
    expect(ultima[2]!.minutos).toBe(10);
    expect(ultima[2]!.nivel).toBe(2);
    expect(ultima[1]!.nivel).toBe(1);
    expect(ultima[3]!.futuro).toBe(true);
    expect(mapa[0]![0]!.nivel).toBe(0);
  });

  it('detecta a qué hora se rinde mejor, y no afirma nada con pocos datos', () => {
    const pocas = [jugada('flechas', -1, { indice: 300 }, 9), jugada('flechas', -2, { indice: 200 }, 22)];
    expect(rendimientoPorFranja(pocas).mejor).toBeNull();

    const muchas: RegistroPartida[] = [];
    for (let d = 1; d <= 20; d++) {
      muchas.push(jugada('flechas', -d, { indice: 330 }, 9));
      muchas.push(jugada('flechas', -d, { indice: 270 }, 22));
    }
    const r = rendimientoPorFranja(muchas);
    expect(r.mejor).toBe('manana');
    expect(r.fiable).toBe(true);
    expect(r.grupos[0]!.relativo).toBeCloseTo(10, 0);
    expect(r.grupos[1]!.relativo).toBeCloseTo(-10, 0);
  });

  it('no confunde la mejora de los meses con rendir mejor a cierta hora', () => {
    // Las primeras 20 partidas, de noche; las 20 siguientes, por la mañana. El índice sube
    // de forma constante todo el tiempo: la hora no influye.
    const p: RegistroPartida[] = [];
    for (let i = 0; i < 40; i++) {
      p.push(jugada('flechas', i - 40, { indice: 200 + i * 5 }, i < 20 ? 22 : 9));
    }
    const r = rendimientoPorFranja(p);
    expect(r.grupos).toHaveLength(2);
    expect(r.fiable).toBe(false);
    for (const g of r.grupos) expect(Math.abs(g.relativo)).toBeLessThan(1);
  });

  it('compara ambientes sonoros', () => {
    const p: RegistroPartida[] = [];
    for (let d = 1; d <= 20; d++) {
      p.push(jugada('flechas', -d, { indice: 320, ambiente: 'lluvia' }));
      p.push(jugada('flechas', -d, { indice: 280, ambiente: 'silencio' }));
    }
    const r = rendimientoPorAmbiente(p);
    expect(r.mejor).toBe('lluvia');
    expect(r.grupos).toHaveLength(2);
  });

  it('resume un mes: actividad, cambios por área y récords', () => {
    const e = estadoInicial(HOY);
    e.logros = { primera: new Date(2026, 0, 3).getTime(), antigua: new Date(2025, 10, 3).getTime() };
    const p = [
      // Diciembre: punto de partida.
      ...[20, 21, 22, 23].map((d) => jugada('flechas', -d - 14, { indice: 200, puntuacion: 1000 })),
      // Enero.
      ...[1, 2, 3, 4].map((d) => jugada('flechas', -d, { indice: 300, puntuacion: 1500 + d })),
      jugada('rayo', -1, { indice: 250, puntuacion: 800 }),
    ];
    const informe = informeMensual(e, p, '2026-01', areaDe);
    expect(informe.partidas).toBe(5);
    expect(informe.diasActivos).toBe(4);
    expect(informe.rachaMax).toBe(4);
    expect(informe.minutosJuego).toBe(8);
    const atencion = informe.cambios.find((c) => c.area === 'atencion')!;
    expect(atencion.antes).toBe(200);
    expect(atencion.despues).toBeGreaterThan(260);
    expect(informe.masJugados[0]).toEqual({ juego: 'flechas', partidas: 4 });
    // Récord de flechas (ya había partidas antes); rayo no, porque es su primera partida.
    expect(informe.records.map((r) => r.juego)).toEqual(['flechas']);
    expect(informe.records[0]!.puntuacion).toBe(1504);
    expect(informe.logros).toEqual(['primera']);
  });
});
