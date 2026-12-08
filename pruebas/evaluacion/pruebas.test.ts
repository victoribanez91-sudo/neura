import { describe, expect, it } from 'vitest';
import { completarEstado, estadoInicial } from '../../src/datos/esquema';
import { fusionar } from '../../src/datos/fusion';
import { resumirCalibracion } from '../../src/evaluacion/calibracion';
import { DIAS_ENTRE_EVALUACIONES, PRUEBAS, diasParaRepetir, edadEn, lineasDeResultado } from '../../src/evaluacion/protocolo';
import { ANALOGIAS, generarMatrices, generarSeries, generarVerbal } from '../../src/evaluacion/pruebas/razonamiento';
import { planReaccion, resumirReaccion } from '../../src/evaluacion/pruebas/reaccion';
import { generarFigura, generarRotaciones, giroY, mismaFigura, orientaciones, proyectar, reflejar, VISTA_BASE } from '../../src/evaluacion/pruebas/rotacion3d';
import {
  CORSI,
  DIGITOS_DIRECTOS,
  DIGITOS_INVERSOS,
  LETRAS_NUMEROS,
  ProcedimientoSpan,
  TABLERO_CORSI,
  ordenarLetrasNumeros,
  secuenciaCubos,
  secuenciaDigitos,
  secuenciaLetrasNumeros,
} from '../../src/evaluacion/pruebas/span';
import { LAMINAS_TMT, caminoSeCruza, etiquetasTmt, generarLamina } from '../../src/evaluacion/pruebas/tmt';
import { ORDEN_PRUEBAS, type EvaluacionNeuro } from '../../src/evaluacion/tipos';
import { MS_DIA } from '../../src/nucleo/fechas';
import { Azar } from '../../src/nucleo/azar';

function evaluacion(cambios: Partial<EvaluacionNeuro> = {}): EvaluacionNeuro {
  return {
    id: 'ev-1',
    fecha: Date.UTC(2026, 0, 10),
    edad: 35,
    estudios: 13,
    dispositivo: { id: 'pc', tipo: 'pc', nombre: 'PC', detalle: '1920×1080' },
    calibracion: { hz: 60, periodo: 16.7, variacion: 0.5, retardoEntrada: 2, retardoEstimado: 37, duda: 27, fiable: true },
    semilla: 1,
    antesDeTiempo: false,
    voz: 'Helena',
    resultados: {},
    ...cambios,
  };
}

describe('Procedimiento de amplitud', () => {
  it('hace todos los intentos de cada longitud y para al fallar todos los de una', () => {
    const p = new ProcedimientoSpan(DIGITOS_DIRECTOS);
    expect(p.actual()).toEqual({ longitud: 2, intento: 1 });
    p.registrar('1 2', '1 2', true);
    expect(p.actual()).toEqual({ longitud: 2, intento: 2 }); // Aunque el primero saliera bien.
    p.registrar('3 4', '3 5', false);
    expect(p.actual()).toEqual({ longitud: 3, intento: 1 });
    p.registrar('', '', false);
    p.registrar('', '', true);
    expect(p.actual()).toEqual({ longitud: 4, intento: 1 });
    p.registrar('', '', false);
    expect(p.actual()).not.toBeNull();
    p.registrar('', '', false);
    expect(p.actual()).toBeNull();
    expect(p.resultado()).toMatchObject({ span: 3, total: 2 });
    expect(() => p.registrar('', '', true)).toThrow();
  });

  it('termina al completar la última longitud, con las puntuaciones máximas del baremo', () => {
    const maximos: [typeof DIGITOS_DIRECTOS, number, number][] = [
      [DIGITOS_DIRECTOS, 9, 16],
      [DIGITOS_INVERSOS, 8, 14],
      [CORSI, 9, 16],
      [LETRAS_NUMEROS, 7, 21],
    ];
    for (const [config, span, total] of maximos) {
      const p = new ProcedimientoSpan(config);
      while (p.actual()) p.registrar('', '', true);
      expect(p.resultado()).toMatchObject({ span, total });
    }
  });

  it('sin ningún acierto la amplitud es 0', () => {
    const p = new ProcedimientoSpan(LETRAS_NUMEROS);
    while (p.actual()) p.registrar('', '', false);
    expect(p.ensayos).toHaveLength(3);
    expect(p.resultado()).toMatchObject({ span: 0, total: 0 });
  });

  it('en Letras y números la amplitud es el número de elemento, no la longitud', () => {
    const p = new ProcedimientoSpan(LETRAS_NUMEROS);
    for (let i = 0; i < 3; i++) p.registrar('', '', true); // Elemento 1 (2 caracteres).
    p.registrar('', '', true); // Elemento 2 (3 caracteres).
    p.registrar('', '', false);
    p.registrar('', '', false);
    for (let i = 0; i < 3; i++) p.registrar('', '', false);
    expect(p.resultado()).toMatchObject({ span: 2, total: 4 });
  });
});

describe('Secuencias', () => {
  const azar = new Azar(42);
  it('dígitos: del 1 al 9, sin repetir y sin escaleras', () => {
    for (let n = 2; n <= 9; n++) {
      for (let k = 0; k < 40; k++) {
        const s = secuenciaDigitos(azar, n);
        expect(s).toHaveLength(n);
        expect(new Set(s).size).toBe(n);
        expect(s.every((d) => d >= 1 && d <= 9)).toBe(true);
        if (n < 9) for (let i = 2; i < n; i++) expect(s[i]! - s[i - 1]! === s[i - 1]! - s[i - 2]! && Math.abs(s[i]! - s[i - 1]!) === 1).toBe(false);
      }
    }
  });
  it('cubos: nueve en el tablero y secuencias sin repetir', () => {
    expect(TABLERO_CORSI).toHaveLength(9);
    for (const a of TABLERO_CORSI) for (const b of TABLERO_CORSI) if (a !== b) expect(Math.hypot((a.x - b.x) * 5, (a.y - b.y) * 4)).toBeGreaterThan(0.9);
    const s = secuenciaCubos(azar, 9);
    expect(new Set(s).size).toBe(9);
  });
  it('letras y números: mezcla los dos tipos y nunca viene ya ordenada', () => {
    for (let n = 2; n <= 8; n++) {
      for (let k = 0; k < 40; k++) {
        const s = secuenciaLetrasNumeros(azar, n);
        expect(s).toHaveLength(n);
        expect(new Set(s).size).toBe(n);
        expect(s.some((c) => /\d/.test(c))).toBe(true);
        expect(s.some((c) => /[A-Z]/.test(c))).toBe(true);
        expect(ordenarLetrasNumeros(s).join('')).not.toBe(s.join(''));
      }
    }
    expect(ordenarLetrasNumeros(['S', '2', 'A', '9', 'F', '1'])).toEqual(['1', '2', '9', 'A', 'F', 'S']);
  });
});

describe('Trail Making Test', () => {
  it('las etiquetas siguen el orden de la prueba', () => {
    expect(etiquetasTmt('A', 25).slice(-2)).toEqual(['24', '25']);
    expect(etiquetasTmt('B', 25).slice(0, 6)).toEqual(['1', 'A', '2', 'B', '3', 'C']);
    expect(etiquetasTmt('B', 25).slice(-3)).toEqual(['12', 'L', '13']);
  });
  it('las láminas tienen 25 círculos separados, dentro del marco y con un camino que no se cruza', () => {
    for (const parte of ['A', 'B'] as const) {
      for (let l = 0; l < LAMINAS_TMT; l++) {
        const p = generarLamina(parte, l);
        expect(p).toHaveLength(25);
        expect(caminoSeCruza(p)).toBe(false);
        for (const q of p) {
          expect(q.x).toBeGreaterThanOrEqual(0.05);
          expect(q.x).toBeLessThanOrEqual(0.95);
          expect(q.y).toBeGreaterThanOrEqual(0.05);
          expect(q.y).toBeLessThanOrEqual(0.67);
        }
        for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) expect(Math.hypot(p[i]!.x - p[j]!.x, p[i]!.y - p[j]!.y)).toBeGreaterThanOrEqual(0.115);
        expect(generarLamina(parte, l)).toEqual(p); // Siempre la misma.
      }
    }
    expect(generarLamina('A', 100, 8)).toHaveLength(8);
  });
});

describe('Tiempo de reacción', () => {
  it('reparte por igual lados e intervalos', () => {
    const plan = planReaccion(new Azar(7), 100);
    expect(plan.filter((e) => e.lado === 1)).toHaveLength(50);
    expect(plan.filter((e) => e.espera === 1000)).toHaveLength(20);
  });
  it('solo cuentan las respuestas entre 110 y 1000 ms', () => {
    const r = resumirReaccion([50, 200, 300, 1200], 2, 1);
    expect(r).toMatchObject({ validos: 2, media: 250, anticipaciones: 2, omisiones: 3 });
    expect(resumirReaccion([], 0, 5)).toMatchObject({ validos: 0, media: 0 });
  });
  it('la calibración estima el retardo y detecta una pantalla irregular', () => {
    const buena = resumirCalibracion(Array(100).fill(16.67), [2, 3, 2]);
    expect(buena.hz).toBeCloseTo(60, 0);
    expect(buena.fiable).toBe(true);
    expect(buena.retardoEstimado).toBeGreaterThan(buena.periodo);
    const mala = resumirCalibracion(
      Array.from({ length: 100 }, (_, i) => (i % 2 ? 8 : 40)),
      [],
    );
    expect(mala.fiable).toBe(false);
  });
});

describe('Pruebas de razonamiento', () => {
  it('matrices: 12 cuadros con una única respuesta correcta entre opciones distintas', () => {
    for (let semilla = 1; semilla <= 30; semilla++) {
      const m = generarMatrices(new Azar(semilla));
      expect(m).toHaveLength(12);
      expect(m.map((e) => e.reglas)).toEqual([1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4]);
      for (const e of m) {
        expect(e.casillas).toHaveLength(8);
        expect(e.opciones).toHaveLength(6);
        expect(new Set(e.opciones.map((c) => JSON.stringify(c))).size).toBe(6);
        expect(e.correcta).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('series: 12, con respuesta entera y distinta en cada evaluación', () => {
    const a = generarSeries(new Azar(1));
    const b = generarSeries(new Azar(2));
    expect(a).toHaveLength(12);
    for (const e of a) {
      expect(e.terminos.length).toBeGreaterThanOrEqual(5);
      expect(Number.isInteger(e.respuesta)).toBe(true);
    }
    expect(a[0]!.terminos[1]! - a[0]!.terminos[0]!).toBe(a[0]!.respuesta - a[0]!.terminos.at(-1)!);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
    expect(generarSeries(new Azar(1))).toEqual(a);
  });
  it('verbal: banco sin opciones repetidas y 15 analogías, cinco por nivel', () => {
    expect(ANALOGIAS.filter((x) => x.nivel === 1)).toHaveLength(10);
    expect(ANALOGIAS.filter((x) => x.nivel === 2)).toHaveLength(10);
    expect(ANALOGIAS.filter((x) => x.nivel === 3)).toHaveLength(10);
    for (const x of ANALOGIAS) {
      expect(new Set(x.opciones).size).toBe(5);
      expect(x.opciones).not.toContain(x.c);
    }
    const v = generarVerbal(new Azar(3));
    expect(v).toHaveLength(15);
    for (const e of v) {
      const original = ANALOGIAS.find((x) => x.a === e.a && x.c === e.c)!;
      expect(e.opciones[e.correcta]).toBe(original.opciones[0]);
    }
  });
});

describe('Rotación mental 3D', () => {
  it('hay 24 orientaciones', () => {
    expect(orientaciones()).toHaveLength(24);
  });
  it('las figuras tienen 10 cubos unidos y no coinciden con su reflejo', () => {
    const azar = new Azar(11);
    for (let k = 0; k < 40; k++) {
      const f = generarFigura(azar);
      expect(f).toHaveLength(10);
      expect(new Set(f.map((c) => c.join())).size).toBe(10);
      for (let i = 1; i < f.length; i++) expect(Math.abs(f[i]![0] - f[i - 1]![0]) + Math.abs(f[i]![1] - f[i - 1]![1]) + Math.abs(f[i]![2] - f[i - 1]![2])).toBe(1);
      expect(mismaFigura(f, reflejar(f))).toBe(false);
      expect(mismaFigura(f, f.map((c) => [c[2], c[1], -c[0]] as const))).toBe(true); // Girada 90°.
    }
  });
  it('genera 16 parejas, mitad iguales y mitad reflejadas, y las proyecta', () => {
    const r = generarRotaciones(new Azar(5));
    expect(r).toHaveLength(16);
    expect(r.filter((e) => e.igual)).toHaveLength(8);
    for (const e of r) {
      expect(mismaFigura(e.cubos, e.otra)).toBe(e.igual);
      const caras = proyectar(e.otra, giroY(e.giro));
      expect(caras.length).toBeGreaterThan(10);
      for (const c of caras) for (const [x, y] of c.puntos) expect(Math.abs(x) < 5 && Math.abs(y) < 5).toBe(true);
    }
    expect(proyectar(r[0]!.cubos, VISTA_BASE).length).toBeGreaterThan(10);
  });
});

describe('Protocolo', () => {
  it('tiene las doce pruebas en orden fijo, cada una con sus instrucciones', () => {
    expect(ORDEN_PRUEBAS).toHaveLength(12);
    for (const id of ORDEN_PRUEBAS) expect(PRUEBAS[id].instrucciones.length).toBeGreaterThan(0);
    expect(ORDEN_PRUEBAS.filter((id) => PRUEBAS[id].conBaremo)).toHaveLength(8);
  });
  it('calcula la edad en años cumplidos', () => {
    expect(edadEn('1990-06-15', new Date(2026, 5, 14).getTime())).toBe(35);
    expect(edadEn('1990-06-15', new Date(2026, 5, 15).getTime())).toBe(36);
    expect(edadEn(null, Date.now())).toBeNull();
    expect(edadEn('ayer', Date.now())).toBeNull();
  });
  it('recomienda esperar tres meses', () => {
    const ev = evaluacion();
    expect(diasParaRepetir([], ev.fecha)).toBe(0);
    expect(diasParaRepetir([ev], ev.fecha + 10 * MS_DIA)).toBe(DIAS_ENTRE_EVALUACIONES - 10);
    expect(diasParaRepetir([ev], ev.fecha + 90 * MS_DIA)).toBe(0);
  });
  it('compara cada prueba con su tabla y deja sin comparación las que no la tienen', () => {
    const ev = evaluacion();
    const digitos = lineasDeResultado('digitosDirectos', { tipo: 'span', span: 6, total: 9, ensayos: [], modalidad: 'audio' }, ev);
    expect(digitos[0]!.comparacion).toMatchObject({ disponible: true, texto: '41–59' });
    const visual = lineasDeResultado('digitosDirectos', { tipo: 'span', span: 6, total: 9, ensayos: [], modalidad: 'visual' }, ev);
    expect(visual[0]!.comparacion!.disponible).toBe(false);
    const corsi = lineasDeResultado('corsiDirecto', { tipo: 'span', span: 6, total: 9, ensayos: [] }, ev);
    expect(corsi.map((l) => l.comparacion!.disponible)).toEqual([true, true]);
    const tmt = lineasDeResultado('tmtB', { tipo: 'tmt', segundos: 58.4, errores: 1, lamina: 0 }, ev);
    expect(tmt[0]).toMatchObject({ mejorAlto: false, valor: '58,4 s', nota: '1 error' });
    expect(tmt[0]!.comparacion).toMatchObject({ disponible: true, texto: '41–59' });
    const matrices = lineasDeResultado('matrices', { tipo: 'aciertos', aciertos: 9, total: 12, segundos: 200 }, ev);
    expect(matrices[0]!.comparacion).toBeUndefined();
    const mayor = lineasDeResultado('tmtA', { tipo: 'tmt', segundos: 30, errores: 0, lamina: 0 }, evaluacion({ edad: 62 }));
    expect(mayor[0]!.comparacion!.disponible).toBe(false);
    const reaccion = { tipo: 'reaccion', media: 250, mediana: 245, desviacion: 30, validos: 98, anticipaciones: 0, omisiones: 2 } as const;
    expect(lineasDeResultado('reaccion', reaccion, ev)[0]!.comparacion!.disponible).toBe(true);
    expect(lineasDeResultado('reaccion', { ...reaccion, validos: 20 }, ev)[0]!.comparacion!.disponible).toBe(false);
    const irregular = evaluacion({ calibracion: { ...ev.calibracion, fiable: false } });
    expect(lineasDeResultado('reaccion', reaccion, irregular)[0]!.comparacion!.disponible).toBe(false);
  });
});

describe('Datos de la evaluación', () => {
  it('un estado antiguo sin el bloque se completa sin perder nada', () => {
    const viejo = estadoInicial(1) as unknown as Record<string, unknown>;
    delete viejo['neuro'];
    const e = completarEstado(viejo, 2);
    expect(e.neuro).toEqual({ perfil: { nacimiento: null, estudios: null }, evaluaciones: [], referencias: [] });
  });
  it('al fusionar se unen evaluaciones y referencias, y el perfil local manda', () => {
    const local = estadoInicial(1);
    const otro = estadoInicial(1);
    local.neuro.perfil.estudios = 16;
    local.neuro.evaluaciones.push(evaluacion({ id: 'a', fecha: 100 }));
    otro.neuro.perfil = { nacimiento: '1990-01-01', estudios: 12 };
    otro.neuro.evaluaciones.push(evaluacion({ id: 'a', fecha: 100 }), evaluacion({ id: 'b', fecha: 200 }));
    otro.neuro.referencias.push({ id: 'r', dia: '2025-01-01', fecha: 50, prueba: 'WAIS-IV', ci: 110, indices: {}, nota: '' });
    const f = fusionar({ estado: local, partidas: [] }, { estado: otro, partidas: [] }, { ajustes: 'conservar' }).estado;
    expect(f.neuro.evaluaciones.map((e) => e.id)).toEqual(['a', 'b']);
    expect(f.neuro.referencias).toHaveLength(1);
    expect(f.neuro.perfil).toEqual({ nacimiento: '1990-01-01', estudios: 16 });
    // Una copia hecha antes de que existiera el módulo no trae el bloque.
    const sin = estadoInicial(1) as unknown as Record<string, unknown>;
    delete sin['neuro'];
    const g = fusionar({ estado: local, partidas: [] }, { estado: sin as never, partidas: [] }, { ajustes: 'conservar' }).estado;
    expect(g.neuro.evaluaciones).toHaveLength(1);
  });
});
