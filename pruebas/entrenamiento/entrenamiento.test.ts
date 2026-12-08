/**
 * Pruebas del entrenamiento: planificador de la sesión diaria, ciclo de 4 semanas,
 * evaluación, sesiones y retos.
 */
import { describe, expect, it } from 'vitest';
import { estadoInicial, type EstadoApp, type RegistroPartida } from '../../src/datos/esquema';
import { CARGA, actualizarPlan, empezarCiclo, situacionDelPlan } from '../../src/entrenamiento/ciclo';
import { ORDEN_EVALUACION, crearEvaluacion, resumirEvaluacion } from '../../src/entrenamiento/evaluacion';
import { CALENTAMIENTO, crearSesion, planificarSesion } from '../../src/entrenamiento/planificador';
import { crearSesionReto, retoFinde, retoSemanal, retoSuperado, type JuegoReto } from '../../src/entrenamiento/retos';
import { avanceSesion, opcionesDePaso, sesionRetomable, siguientePaso } from '../../src/entrenamiento/sesion';
import { AREAS } from '../../src/nucleo/areas';
import { MS_DIA, claveDia, diaSemana, sumarDias } from '../../src/nucleo/fechas';
import type { AreaId } from '../../src/nucleo/tipos';
import { partida } from '../ayudas';

/** Lunes 5 de enero de 2026 a mediodía, hora local. */
const LUNES = new Date(2026, 0, 5, 12, 0, 0).getTime();

const JUEGOS: JuegoReto[] = (
  [
    ['constelacion', 'memoria'],
    ['pulso', 'memoria'],
    ['flechas', 'atencion'],
    ['enjambre', 'atencion'],
    ['igual', 'velocidad'],
    ['semaforo', 'velocidad'],
    ['rayo', 'reflejos'],
    ['diana', 'reflejos'],
    ['regla', 'flexibilidad'],
    ['rotacion', 'flexibilidad'],
    ['matrices', 'razonamiento'],
    ['torre', 'razonamiento'],
    ['lluvia', 'calculo'],
    ['estimacion', 'calculo'],
    ['anagramas', 'lenguaje'],
    ['palabra', 'lenguaje'],
  ] as Array<[string, AreaId]>
).map(([id, area]) => ({ id, nombre: id, area, duracion: 75, inicioContrarreloj: 30 }));

const areaDe = (id: string): AreaId | undefined => JUEGOS.find((j) => j.id === id)?.area;

/** Una partida de `juego` jugada `dias` días después del lunes de referencia. */
function jugada(juego: string, dias: number, cambios: Partial<RegistroPartida> = {}): RegistroPartida {
  const fecha = LUNES + dias * MS_DIA;
  return partida({ juego, fecha, desfase: new Date(fecha).getTimezoneOffset(), indice: 300, ...cambios });
}

function estado(cambios: (e: EstadoApp) => void = () => undefined): EstadoApp {
  const e = estadoInicial(LUNES);
  cambios(e);
  return e;
}

function juegosDe(pasos: ReturnType<typeof planificarSesion>['pasos']): string[] {
  return pasos.filter((p) => p.tipo === 'juego').map((p) => p.juego!);
}

describe('Planificador de la sesión diaria', () => {
  it('ajusta el número de juegos a los minutos elegidos', () => {
    for (const [minutos, juegos] of [
      [10, 4],
      [12, 5],
      [15, 6],
    ] as const) {
      const e = estado((x) => {
        x.ajustes.entrenamiento.minutos = minutos;
        x.ajustes.entrenamiento.respiracion = false;
      });
      const plan = planificarSesion(e, [], JUEGOS, LUNES);
      expect(juegosDe(plan.pasos)).toHaveLength(juegos);
      expect(plan.pasos).toHaveLength(juegos);
    }
  });

  it('añade la respiración y la pausa activa si están activadas', () => {
    const e = estado((x) => {
      x.ajustes.entrenamiento.respiracion = true;
      x.ajustes.entrenamiento.pausaActiva = true;
    });
    const plan = planificarSesion(e, [], JUEGOS, LUNES);
    expect(plan.pasos[0]!.tipo).toBe('respiracion');
    expect(plan.pasos.filter((p) => p.tipo === 'pausa')).toHaveLength(1);
  });

  it('empieza con un calentamiento suave y termina con un cierre', () => {
    const e = estado((x) => (x.ajustes.entrenamiento.respiracion = false));
    const plan = planificarSesion(e, [], JUEGOS, LUNES);
    const primero = plan.pasos[0]!;
    const ultimo = plan.pasos[plan.pasos.length - 1]!;
    expect(primero.papel).toBe('calentamiento');
    expect(CALENTAMIENTO).toContain(primero.juego);
    expect(primero.ajusteNivel).toBe(-3);
    expect(ultimo.papel).toBe('cierre');
    expect(plan.pasos.filter((p) => p.papel === 'nucleo').length).toBeGreaterThan(0);
  });

  it('no repite juegos ni áreas dentro de una sesión', () => {
    const plan = planificarSesion(estado(), [], JUEGOS, LUNES);
    const juegos = juegosDe(plan.pasos);
    expect(new Set(juegos).size).toBe(juegos.length);
    const areas = juegos.map((j) => areaDe(j));
    expect(new Set(areas).size).toBe(areas.length);
  });

  it('es determinista: el mismo día y los mismos datos dan el mismo plan', () => {
    const e = estado();
    const historial = [jugada('flechas', -2), jugada('rayo', -1)];
    const a = planificarSesion(e, historial, JUEGOS, LUNES);
    const b = planificarSesion(e, historial, JUEGOS, LUNES + 3 * 3600_000);
    expect(a).toEqual(b);
    const otroDia = planificarSesion(e, historial, JUEGOS, LUNES + MS_DIA);
    expect(JSON.stringify(otroDia.pasos) === JSON.stringify(a.pasos)).toBe(false);
  });

  it('trae al núcleo el área que lleva muchos días sin trabajarse', () => {
    // Todo jugado ayer y anteayer salvo Lenguaje, que lleva 12 días parado.
    const historial: RegistroPartida[] = [];
    for (const j of JUEGOS) {
      if (j.area === 'lenguaje') historial.push(jugada(j.id, -12), jugada(j.id, -13), jugada(j.id, -14), jugada(j.id, -15));
      else historial.push(jugada(j.id, -1), jugada(j.id, -2), jugada(j.id, -3), jugada(j.id, -4));
    }
    const plan = planificarSesion(estado(), historial, JUEGOS, LUNES);
    const nucleo = plan.pasos.filter((p) => p.papel === 'nucleo').map((p) => areaDe(p.juego!));
    expect(nucleo).toContain('lenguaje');
    expect(plan.motivo).toMatch(/Lenguaje/);
  });

  it('en la semana de desarrollo insiste en el área con más margen', () => {
    const historial: RegistroPartida[] = [];
    for (const j of JUEGOS) {
      const indice = j.area === 'calculo' ? 120 : 420;
      for (let d = 1; d <= 4; d++) historial.push(jugada(j.id, -d, { indice }));
    }
    const e = estado((x) => {
      x.plan.inicioCiclo = claveDia(LUNES - 8 * MS_DIA);
      x.plan.ciclo = 1;
    });
    const plan = planificarSesion(e, historial, JUEGOS, LUNES);
    expect(plan.fase).toBe('desarrollo');
    const nucleo = plan.pasos.filter((p) => p.papel === 'nucleo').map((p) => areaDe(p.juego!));
    expect(nucleo).toContain('calculo');
  });

  it('en la semana de descarga la sesión es más corta y más suave', () => {
    const normal = planificarSesion(estado(), [], JUEGOS, LUNES);
    const e = estado((x) => {
      x.plan.inicioCiclo = claveDia(LUNES - 22 * MS_DIA);
      x.plan.ciclo = 1;
    });
    const descarga = planificarSesion(e, [], JUEGOS, LUNES);
    expect(descarga.fase).toBe('descarga');
    expect(descarga.semanaCiclo).toBe(4);
    expect(juegosDe(descarga.pasos).length).toBe(juegosDe(normal.pasos).length - 1);
    for (const p of descarga.pasos.filter((x) => x.papel === 'nucleo')) expect(p.ajusteNivel).toBe(CARGA.descarga.ajusteNivel);
    expect(descarga.motivo).toMatch(/descarga/);
  });

  it('a lo largo de una semana pasa por las ocho áreas al menos dos veces', () => {
    const e = estado((x) => (x.ajustes.entrenamiento.minutos = 12));
    const historial: RegistroPartida[] = [];
    const veces: Record<string, number> = {};
    for (let dia = 0; dia < 7; dia++) {
      const ahora = LUNES + dia * MS_DIA;
      const plan = planificarSesion(e, historial, JUEGOS, ahora);
      for (const j of juegosDe(plan.pasos)) {
        historial.push(jugada(j, dia));
        const area = areaDe(j)!;
        veces[area] = (veces[area] ?? 0) + 1;
      }
    }
    for (const area of AREAS) expect(veces[area] ?? 0).toBeGreaterThanOrEqual(2);
  });

  it('explica la sesión en una frase y estima su duración', () => {
    const plan = planificarSesion(estado(), [], JUEGOS, LUNES);
    expect(plan.motivo.length).toBeGreaterThan(10);
    expect(plan.motivo.endsWith('.')).toBe(true);
    expect(plan.minutos).toBeGreaterThanOrEqual(6);
    expect(plan.minutos).toBeLessThanOrEqual(16);
    const sesion = crearSesion(plan, LUNES);
    expect(sesion.tipo).toBe('diaria');
    expect(sesion.dia).toBe(claveDia(LUNES));
    expect(sesion.completada).toBe(false);
    expect(sesion.pasos).toEqual(plan.pasos);
  });

  it('funciona con un catálogo pequeño', () => {
    const plan = planificarSesion(estado(), [], JUEGOS.slice(0, 2), LUNES);
    expect(juegosDe(plan.pasos).length).toBeGreaterThan(0);
    expect(juegosDe(plan.pasos).length).toBeLessThanOrEqual(2);
  });
});

describe('Ciclo de 4 semanas', () => {
  it('sin evaluación no hay ciclo', () => {
    expect(situacionDelPlan(estado().plan, claveDia(LUNES))).toBeNull();
  });

  it('reparte las fases por semanas y pide reevaluar al acabar', () => {
    const e = estado();
    const hoy = claveDia(LUNES);
    empezarCiclo(e.plan, hoy);
    expect(e.plan.ciclo).toBe(1);
    const fases = [0, 7, 14, 21].map((d) => situacionDelPlan(e.plan, sumarDias(hoy, d))!.fase);
    expect(fases).toEqual(['base', 'desarrollo', 'pico', 'descarga']);
    expect(situacionDelPlan(e.plan, sumarDias(hoy, 27))!.reevaluar).toBe(false);
    expect(situacionDelPlan(e.plan, sumarDias(hoy, 28))!.reevaluar).toBe(true);
    expect(situacionDelPlan(e.plan, sumarDias(hoy, 28))!.semana).toBe(4);
  });

  it('marca la reevaluación pendiente al terminar el ciclo', () => {
    const e = estado();
    const hoy = claveDia(LUNES);
    empezarCiclo(e.plan, hoy);
    expect(actualizarPlan(e.plan, sumarDias(hoy, 10), sumarDias(hoy, 9))).toBe(false);
    expect(actualizarPlan(e.plan, sumarDias(hoy, 28), sumarDias(hoy, 27))).toBe(true);
    expect(e.plan.reevaluacionPendiente).toBe(true);
  });

  it('tras un parón largo vuelve a empezar por la semana 1', () => {
    const e = estado();
    const hoy = claveDia(LUNES);
    empezarCiclo(e.plan, hoy);
    const vuelta = sumarDias(hoy, 20);
    expect(actualizarPlan(e.plan, vuelta, sumarDias(hoy, 3))).toBe(true);
    expect(e.plan.inicioCiclo).toBe(vuelta);
    expect(situacionDelPlan(e.plan, vuelta)!.fase).toBe('base');
    expect(e.plan.ciclo).toBe(1);
  });
});

describe('Evaluación', () => {
  it('tiene una prueba por área, en orden', () => {
    const s = crearEvaluacion(JUEGOS, 'inicial', 0, LUNES);
    expect(s.tipo).toBe('evaluacion');
    expect(s.evaluacion).toBe('inicial');
    expect(s.pasos).toHaveLength(8);
    expect(s.pasos.map((p) => areaDe(p.juego!))).toEqual([...ORDEN_EVALUACION]);
    expect(s.pasos.every((p) => p.papel === 'prueba' && !p.hecho)).toBe(true);
  });

  it('si falta el juego previsto usa otro de la misma área, y si no hay ninguno la salta', () => {
    const sinRayo = JUEGOS.filter((j) => j.id !== 'rayo' && j.area !== 'lenguaje');
    const s = crearEvaluacion(sinRayo, 'reevaluacion', 1, LUNES);
    expect(s.pasos).toHaveLength(7);
    expect(s.pasos[0]!.juego).toBe('diana');
  });

  it('resume los resultados por área y calcula la media', () => {
    const s = crearEvaluacion(JUEGOS, 'inicial', 0, LUNES);
    const partidas: RegistroPartida[] = [];
    s.pasos.forEach((p, i) => {
      const r = jugada(p.juego!, 0, { modo: 'evaluacion', indice: 100 + i * 20, nivelFinal: 5 + i });
      partidas.push(r);
      p.hecho = true;
      p.partida = r.id;
    });
    const ev = resumirEvaluacion(s, partidas, areaDe, LUNES + 1000);
    expect(Object.keys(ev.areas)).toHaveLength(8);
    expect(ev.areas.reflejos?.indice).toBe(100);
    expect(ev.areas.lenguaje?.indice).toBe(240);
    expect(ev.global).toBe(170);
    expect(ev.tipo).toBe('inicial');
  });
});

describe('Sesiones', () => {
  it('sabe por qué paso va y cuántos juegos lleva', () => {
    const s = crearSesion(planificarSesion(estado(), [], JUEGOS, LUNES), LUNES);
    expect(siguientePaso(s)).toBe(0);
    s.pasos[0]!.hecho = true;
    s.pasos[1]!.hecho = true;
    expect(siguientePaso(s)).toBe(2);
    const avance = avanceSesion(s);
    expect(avance.total).toBe(s.pasos.filter((p) => p.tipo === 'juego').length);
    expect(avance.hechos).toBe(s.pasos.slice(0, 2).filter((p) => p.tipo === 'juego').length);
    s.pasos.forEach((p) => (p.hecho = true));
    expect(siguientePaso(s)).toBe(-1);
  });

  it('una sesión a medias se retoma el mismo día, no al día siguiente', () => {
    const e = estado();
    const s = crearSesion(planificarSesion(e, [], JUEGOS, LUNES), LUNES);
    e.sesiones.push(s);
    e.sesionEnCurso = s.id;
    expect(sesionRetomable(e, claveDia(LUNES))?.id).toBe(s.id);
    expect(sesionRetomable(e, claveDia(LUNES + MS_DIA))).toBeNull();
    s.completada = true;
    expect(sesionRetomable(e, claveDia(LUNES))).toBeNull();
  });

  it('da a cada paso las opciones de partida que le tocan', () => {
    const e = estado();
    const diaria = crearSesion(planificarSesion(e, [], JUEGOS, LUNES), LUNES);
    const paso = diaria.pasos.find((p) => p.papel === 'calentamiento')!;
    const o = opcionesDePaso(diaria, paso, undefined, 4);
    expect(o.modo).toBe('adaptativo');
    expect(o.ajusteNivel).toBe(-3);
    expect(o.nivel).toBe(4);
    expect(o.sesion).toBe(diaria.id);
    expect(o.conservarNivel).toBeUndefined();

    // Semana de descarga: no se mueve el nivel guardado ni se pasa del habitual.
    diaria.semanaCiclo = 4;
    const progreso = { ...estadoInicial().juegos['x'], nivelAdaptativo: 17.4, fechaNivel: LUNES } as never;
    const od = opcionesDePaso(diaria, paso, progreso, 4);
    expect(od.conservarNivel).toBe(true);
    expect(od.techo).toBe(17);

    const evaluacion = crearEvaluacion(JUEGOS, 'inicial', 0, LUNES);
    const oe = opcionesDePaso(evaluacion, evaluacion.pasos[0]!, undefined, 1);
    expect(oe.modo).toBe('evaluacion');
    expect(oe.duracion).toBe(60);
    expect(oe.nivel).toBe(6);
    // Un juego puede pedir otro nivel de salida para la evaluación (Anagramas empieza en el 7).
    expect(opcionesDePaso(evaluacion, evaluacion.pasos[0]!, undefined, 1, 7).nivel).toBe(7);
    expect(opcionesDePaso(evaluacion, evaluacion.pasos[0]!, undefined, 12, 7).nivel).toBe(12);
  });
});

describe('Retos', () => {
  it('el reto semanal es el mismo toda la semana y cambia a la siguiente', () => {
    const lunes = retoSemanal(JUEGOS, [], LUNES)!;
    const jueves = retoSemanal(JUEGOS, [], LUNES + 3 * MS_DIA)!;
    const siguiente = retoSemanal(JUEGOS, [], LUNES + 7 * MS_DIA)!;
    expect(jueves).toEqual(lunes);
    expect(siguiente.id === lunes.id).toBe(false);
    expect(lunes.pasos).toHaveLength(1);
    expect(lunes.pasos[0]!.variante).toBe('normal');
    expect(lunes.pasos[0]!.semilla).toBeDefined();
  });

  it('sitúa el reto semanal dos niveles por encima de lo habitual', () => {
    const reto0 = retoSemanal(JUEGOS, [], LUNES)!;
    const juego = reto0.pasos[0]!.juego!;
    const historial = [1, 2, 3, 4].map((d) => jugada(juego, -d, { indice: 400 }));
    const reto = retoSemanal(JUEGOS, historial, LUNES)!;
    expect(reto.pasos[0]!.nivel).toBe(22);
    // Lo jugado durante la semana no mueve el nivel del reto.
    const mas = [...historial, jugada(juego, 1, { indice: 900 })];
    expect(retoSemanal(JUEGOS, mas, LUNES + 2 * MS_DIA)!.pasos[0]!.nivel).toBe(22);
  });

  it('el reto semanal se supera con dos estrellas', () => {
    const reto = retoSemanal(JUEGOS, [], LUNES)!;
    expect(retoSuperado(reto, [jugada('x', 0, { estrellas: 1 })])).toBe(false);
    expect(retoSuperado(reto, [jugada('x', 0, { estrellas: 2 })])).toBe(true);
    expect(retoSuperado(reto, [])).toBe(false);
  });

  it('el especial de fin de semana solo existe sábado y domingo', () => {
    expect(diaSemana(LUNES)).toBe(0);
    expect(retoFinde(JUEGOS, [], LUNES + 4 * MS_DIA)).toBeNull();
    const sabado = retoFinde(JUEGOS, [], LUNES + 5 * MS_DIA)!;
    const domingo = retoFinde(JUEGOS, [], LUNES + 6 * MS_DIA)!;
    expect(sabado).toEqual(domingo);
    expect(sabado.pasos).toHaveLength(3);
    const juegos = sabado.pasos.map((p) => p.juego!);
    expect(new Set(juegos).size).toBe(3);
    expect(new Set(juegos.map((j) => areaDe(j))).size).toBe(3);
    expect(sabado.pasos.every((p) => p.variante === 'contrarreloj')).toBe(true);
    expect(sabado.segundos).toBe(135);
  });

  it('el especial se supera aguantando el tiempo total', () => {
    const reto = retoFinde(JUEGOS, [], LUNES + 5 * MS_DIA)!;
    const cortas = [1, 2, 3].map(() => jugada('x', 5, { duracion: 30 }));
    const largas = [1, 2, 3].map(() => jugada('x', 5, { duracion: 50 }));
    expect(retoSuperado(reto, cortas)).toBe(false);
    expect(retoSuperado(reto, largas)).toBe(true);
    expect(retoSuperado(reto, largas.slice(0, 2))).toBe(false);
    const sesion = crearSesionReto(reto, 1, LUNES + 5 * MS_DIA);
    expect(sesion.tipo).toBe('reto');
    expect(sesion.reto).toBe(reto.id);
    expect(sesion.pasos).toHaveLength(3);
  });
});
