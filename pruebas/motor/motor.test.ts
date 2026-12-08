/**
 * Pruebas del motor de juego (la parte pura: marcador, registro de partida, temporizadores
 * y animaciones).
 */
import { describe, expect, it } from 'vitest';
import { Animador, lineal } from '../../src/motor/animacion';
import { Marcador, TR_MINIMO } from '../../src/motor/marcador';
import { ENSAYOS_MINIMOS, construirRegistro, type DatosRegistro } from '../../src/motor/registro';
import { Temporizadores } from '../../src/motor/reloj';
import type { OpcionesPartida } from '../../src/motor/tipos';
import { multiplicadorRacha, puntosEnsayo } from '../../src/nucleo/puntuacion';
import { PC } from '../ayudas';

function datos(marcador: Marcador, opciones: OpcionesPartida, cambios: Partial<DatosRegistro> = {}): DatosRegistro {
  return {
    juego: 'flechas',
    adaptacion: 'ensayo',
    opciones,
    marcador,
    propio: {},
    inicio: Date.UTC(2026, 11, 8, 10, 0, 0),
    duracion: 75,
    dispositivo: PC,
    ambiente: 'marron',
    musica: 'drone',
    semilla: 1234,
    pausasLargas: 0,
    version: '1.0.0',
    ...cambios,
  };
}

describe('Marcador', () => {
  it('suma puntos, lleva la racha y la corta con un fallo', () => {
    const m = new Marcador({ nivelInicial: 10, escalera: false });
    const p1 = m.acierto({ tr: 400, limite: 1000 });
    expect(p1).toBe(puntosEnsayo(10, 0, 400, 1000));
    const p2 = m.acierto({ tr: 400, limite: 1000 });
    expect(p2).toBe(puntosEnsayo(10, 1, 400, 1000));
    expect(p2).toBeGreaterThan(p1);
    expect(m.racha).toBe(2);
    expect(m.multiplicador).toBeCloseTo(multiplicadorRacha(2), 6);
    m.fallo();
    expect(m.racha).toBe(0);
    expect(m.rachaMax).toBe(2);
    expect(m.puntos).toBe(p1 + p2);
    expect(m.ensayos).toBe(3);
    expect(m.aciertos).toBe(2);
    expect(m.errores).toBe(1);
    expect(m.precision).toBeCloseTo(2 / 3, 6);
  });

  it('distingue errores, omisiones y comisiones', () => {
    const m = new Marcador({ nivelInicial: 5, escalera: false });
    m.fallo();
    m.fallo({ tipo: 'omision' });
    m.fallo({ tipo: 'comision' });
    expect(m.errores).toBe(3);
    expect(m.omisiones).toBe(1);
    expect(m.comisiones).toBe(1);
  });

  it('una respuesta anticipada no cuenta como ensayo ni rompe la racha', () => {
    const m = new Marcador({ nivelInicial: 5, escalera: false });
    m.acierto();
    m.anticipada();
    expect(m.anticipadas).toBe(1);
    expect(m.ensayos).toBe(1);
    expect(m.racha).toBe(1);
  });

  it(`descarta los tiempos de reacción por debajo de ${TR_MINIMO} ms`, () => {
    const m = new Marcador({ nivelInicial: 5, escalera: false });
    m.acierto({ tr: 120 });
    m.acierto({ tr: 300 });
    m.anotarTR(90);
    const { tr } = m.resumenTR();
    expect(tr?.n).toBe(1);
    expect(tr?.media).toBe(300);
  });

  it('no guarda el tiempo de reacción de un ensayo con pausa en medio', () => {
    const m = new Marcador({ nivelInicial: 5, escalera: false });
    m.trInvalido = true;
    m.acierto({ tr: 500, limite: 1000 });
    expect(m.resumenTR().tr).toBeNull();
    expect(m.velocidad()).toBeNull();
    m.trInvalido = false;
    m.acierto({ tr: 500, limite: 1000 });
    expect(m.resumenTR().tr?.n).toBe(1);
    expect(m.velocidad()).toBeCloseTo(0.5, 6);
  });

  it('separa los tiempos de reacción por tipo de entrada y sabe cuál predomina', () => {
    const m = new Marcador({ nivelInicial: 5, escalera: false });
    m.acierto({ tr: 300, entrada: 'teclado' });
    m.acierto({ tr: 320, entrada: 'teclado' });
    m.acierto({ tr: 500, entrada: 'tactil' });
    const { tr, trEntrada } = m.resumenTR();
    expect(tr?.n).toBe(3);
    expect(trEntrada.teclado?.n).toBe(2);
    expect(trEntrada.teclado?.media).toBe(310);
    expect(trEntrada.tactil?.media).toBe(500);
    expect(trEntrada.raton).toBeUndefined();
    expect(m.entradaPrincipal()).toBe('teclado');
  });

  it('con escalera, sube con los aciertos, baja con los fallos y avisa del cambio de nivel', () => {
    const m = new Marcador({ nivelInicial: 10, escalera: true });
    const cambios: Array<[number, number]> = [];
    m.oyente = {
      acierto: () => undefined,
      fallo: () => undefined,
      anticipada: () => undefined,
      nivel: (nuevo, anterior) => cambios.push([nuevo, anterior]),
    };
    for (let i = 0; i < 5; i++) m.acierto();
    expect(m.nivel).toBeGreaterThan(10);
    const alto = m.nivel;
    m.fallo();
    expect(m.nivel).toBeLessThan(alto);
    expect(cambios.length).toBeGreaterThan(0);
    expect(cambios[0]).toEqual([11, 10]);
  });

  it('un acierto parcial («fijo») no mueve la escalera', () => {
    const m = new Marcador({ nivelInicial: 10, escalera: true });
    m.acierto({ fijo: true });
    m.fallo({ fijo: true });
    expect(m.nivel).toBe(10);
    expect(m.ensayos).toBe(2);
  });

  it('respeta el techo de la escalera', () => {
    const m = new Marcador({ nivelInicial: 10, escalera: true, techo: 11 });
    for (let i = 0; i < 20; i++) m.acierto();
    expect(m.nivel).toBe(11);
  });

  it('en la práctica cuenta aciertos pero no da puntos', () => {
    const m = new Marcador({ nivelInicial: 1, escalera: false, practica: true });
    expect(m.acierto({ tr: 300, limite: 1000 })).toBe(0);
    expect(m.puntos).toBe(0);
    expect(m.aciertos).toBe(1);
  });
});

describe('Registro de partida', () => {
  it('adaptativo por ensayo: el nivel final es la estimación de la escalera', () => {
    const m = new Marcador({ nivelInicial: 10, escalera: true });
    for (let i = 0; i < 30; i++) {
      if (i % 5 === 4) m.fallo();
      else m.acierto({ tr: 400, limite: 1000, entrada: 'teclado' });
    }
    const r = construirRegistro(datos(m, { modo: 'adaptativo', variante: 'normal' }));
    expect(r.nivel).toBe(10);
    expect(r.nivelFinal).toBeCloseTo(m.escalera!.estimacion(), 2);
    expect(r.nivelSiguiente).toBeCloseTo(m.escalera!.estimacion() - 0.5, 2);
    expect(r.indice).toBe(Math.round(m.escalera!.estimacion() * 20));
    expect(r.ensayos).toBe(30);
    expect(r.aciertos).toBe(24);
    expect(r.precision).toBeCloseTo(0.8, 4);
    expect(r.entrada).toBe('teclado');
    expect(r.tr?.n).toBe(24);
    expect(r.extra?.velocidad).toBeCloseTo(0.6, 3);
    expect(r.juego).toBe('flechas');
    expect(r.app).toBe('1.0.0');
  });

  it(`con menos de ${ENSAYOS_MINIMOS} ensayos no mueve el nivel ni da estrellas`, () => {
    const m = new Marcador({ nivelInicial: 10, escalera: true });
    m.acierto();
    m.acierto();
    const r = construirRegistro(datos(m, { modo: 'adaptativo', variante: 'normal' }));
    expect(r.nivelSiguiente).toBeUndefined();
    expect(r.nivelFinal).toBe(10);
    expect(r.estrellas).toBe(0);
  });

  it('sin ningún ensayo el índice es 0', () => {
    const m = new Marcador({ nivelInicial: 20, escalera: false });
    const r = construirRegistro(datos(m, { modo: 'nivel', nivel: 20, variante: 'normal' }));
    expect(r.indice).toBe(0);
    expect(r.precision).toBe(0);
    expect(r.tr).toBeNull();
  });

  it('zen y contrarreloj no cambian el nivel guardado ni dan estrellas', () => {
    for (const variante of ['zen', 'contrarreloj'] as const) {
      const m = new Marcador({ nivelInicial: 10, escalera: true });
      for (let i = 0; i < 20; i++) m.acierto({ tr: 300, limite: 1000 });
      const r = construirRegistro(datos(m, { modo: 'adaptativo', variante }));
      expect(r.nivelSiguiente).toBeUndefined();
      expect(r.estrellas).toBe(0);
      expect(r.variante).toBe(variante);
    }
  });

  it('«conservarNivel» (semana de descarga) no toca el nivel guardado', () => {
    const m = new Marcador({ nivelInicial: 10, escalera: true });
    for (let i = 0; i < 20; i++) m.acierto();
    const r = construirRegistro(datos(m, { modo: 'adaptativo', variante: 'normal', conservarNivel: true }));
    expect(r.nivelSiguiente).toBeUndefined();
  });

  it('adaptación por partida: sube, mantiene o baja según la precisión', () => {
    const jugar = (aciertos: number, fallos: number): number | undefined => {
      const m = new Marcador({ nivelInicial: 12, escalera: false });
      for (let i = 0; i < aciertos; i++) m.acierto();
      for (let i = 0; i < fallos; i++) m.fallo();
      return construirRegistro(datos(m, { modo: 'adaptativo', variante: 'normal' }, { adaptacion: 'partida' })).nivelSiguiente;
    };
    expect(jugar(20, 0)).toBe(14);
    expect(jugar(18, 2)).toBe(13);
    expect(jugar(16, 4)).toBe(12);
    expect(jugar(13, 7)).toBe(11);
    expect(jugar(8, 12)).toBe(10);
  });

  it('dificultad fija: guarda la dificultad y calcula estrellas con precisión y velocidad', () => {
    const m = new Marcador({ nivelInicial: 16, escalera: false });
    for (let i = 0; i < 19; i++) m.acierto({ tr: 300, limite: 1000 });
    m.fallo();
    const r = construirRegistro(datos(m, { modo: 'fijo', dificultad: 'normal', variante: 'normal' }));
    expect(r.dificultad).toBe('normal');
    expect(r.estrellas).toBe(3);
    expect(r.nivelSiguiente).toBeUndefined();
    expect(r.nivel).toBe(16);
  });

  it('la velocidad propia del juego manda sobre la medida por tiempos', () => {
    const m = new Marcador({ nivelInicial: 16, escalera: false });
    for (let i = 0; i < 20; i++) m.acierto({ tr: 100, limite: 1000 });
    const r = construirRegistro(
      datos(m, { modo: 'nivel', nivel: 16, variante: 'normal' }, { propio: { velocidad: 0.1, extra: { amplitud: 7.123456, raro: Number.NaN } } }),
    );
    expect(r.estrellas).toBe(1);
    expect(r.extra?.amplitud).toBe(7.123);
    expect(r.extra?.raro).toBeUndefined();
    expect(r.extra?.velocidad).toBe(0.1);
  });

  it('guarda sesión, semilla, sonido y desfase horario', () => {
    const m = new Marcador({ nivelInicial: 5, escalera: false });
    for (let i = 0; i < 5; i++) m.acierto();
    const d = datos(m, { modo: 'adaptativo', variante: 'normal', sesion: 'sesion-1' }, { adaptacion: 'partida', pausasLargas: 2 });
    const r = construirRegistro(d);
    expect(r.sesion).toBe('sesion-1');
    expect(r.semilla).toBe(1234);
    expect(r.ambiente).toBe('marron');
    expect(r.musica).toBe('drone');
    expect(r.pausasLargas).toBe(2);
    expect(r.desfase).toBe(new Date(d.inicio).getTimezoneOffset());
    expect(r.id.length).toBeGreaterThan(10);
  });
});

describe('Temporizadores', () => {
  it('dispara en el fotograma más cercano a la hora, no en el primero que la supera', () => {
    const t = new Temporizadores();
    let disparos = 0;
    t.programar(0.1, () => disparos++);
    const periodo = 1 / 60;
    let reloj = 0;
    let fotogramas = 0;
    while (disparos === 0 && fotogramas < 20) {
      reloj += periodo;
      fotogramas++;
      t.actualizar(reloj, periodo / 2);
    }
    // 100 ms a 60 Hz son 6 fotogramas exactos.
    expect(fotogramas).toBe(6);
  });

  it('cancelar evita el disparo', () => {
    const t = new Temporizadores();
    let disparos = 0;
    const id = t.programar(1, () => disparos++);
    t.cancelar(id);
    t.actualizar(5, 0);
    expect(disparos).toBe(0);
  });

  it('un temporizador creado dentro de otro espera al paso siguiente', () => {
    const t = new Temporizadores();
    const orden: string[] = [];
    t.programar(1, () => {
      orden.push('a');
      t.programar(1, () => orden.push('b'));
    });
    t.actualizar(2, 0);
    expect(orden).toEqual(['a']);
    t.actualizar(2, 0);
    expect(orden).toEqual(['a', 'b']);
  });

  it('limpiar descarta todo lo pendiente', () => {
    const t = new Temporizadores();
    let disparos = 0;
    t.programar(1, () => disparos++);
    t.programar(2, () => disparos++);
    t.limpiar();
    t.actualizar(10, 0);
    expect(disparos).toBe(0);
  });
});

function objeto() {
  return { x: 0, y: 0, alpha: 1, rotation: 0, scale: { x: 1, y: 1 }, destroyed: false };
}

describe('Animador', () => {
  it('interpola de donde está el objeto al destino', () => {
    const a = new Animador();
    const o = objeto();
    o.x = 10;
    a.a(o, { x: 110, escala: 2 }, 1, { curva: lineal });
    a.actualizar(0.5);
    expect(o.x).toBeCloseTo(60, 6);
    expect(o.scale.x).toBeCloseTo(1.5, 6);
    expect(o.scale.y).toBeCloseTo(1.5, 6);
    a.actualizar(0.6);
    expect(o.x).toBe(110);
    expect(o.scale.x).toBe(2);
  });

  it('llama a alTerminar una sola vez, aunque se animen varias propiedades', () => {
    const a = new Animador();
    const o = objeto();
    let veces = 0;
    a.a(o, { x: 5, y: 5, alpha: 0 }, 0.2, { alTerminar: () => veces++ });
    a.actualizar(0.3);
    a.actualizar(0.3);
    expect(veces).toBe(1);
  });

  it('una animación nueva sobre la misma propiedad sustituye a la anterior', () => {
    const a = new Animador();
    const o = objeto();
    let primera = 0;
    a.a(o, { x: 100 }, 1, { curva: lineal, alTerminar: () => primera++ });
    a.actualizar(0.5);
    a.a(o, { x: 0 }, 1, { curva: lineal });
    a.actualizar(1.1);
    expect(o.x).toBe(0);
    expect(primera).toBe(0);
  });

  it('respeta el retardo y arranca desde el valor que haya entonces', () => {
    const a = new Animador();
    const o = objeto();
    a.a(o, { x: 100 }, 1, { curva: lineal, retardo: 1 });
    a.actualizar(0.5);
    expect(o.x).toBe(0);
    o.x = 50;
    a.actualizar(0.5);
    a.actualizar(0.5);
    expect(o.x).toBeCloseTo(75, 6);
  });

  it('anima propiedades numéricas de cualquier objeto', () => {
    const a = new Animador();
    const estado = { brillo: 0 };
    a.valor(estado, 'brillo', 1, 0.5, { curva: lineal });
    a.actualizar(0.25);
    expect(estado.brillo).toBeCloseTo(0.5, 6);
  });

  it('parar detiene las animaciones de un objeto sin llamar a alTerminar', () => {
    const a = new Animador();
    const o = objeto();
    let veces = 0;
    a.a(o, { x: 100 }, 1, { curva: lineal, alTerminar: () => veces++ });
    a.actualizar(0.5);
    a.parar(o);
    a.actualizar(1);
    expect(o.x).toBeCloseTo(50, 6);
    expect(veces).toBe(0);
  });

  it('descarta las animaciones de un objeto destruido', () => {
    const a = new Animador();
    const o = objeto();
    a.a(o, { x: 100 }, 1, { curva: lineal });
    o.destroyed = true;
    a.actualizar(0.5);
    expect(o.x).toBe(0);
  });

  it('espera llama a la función cuando pasa el tiempo', () => {
    const a = new Animador();
    let veces = 0;
    a.espera(0.3, () => veces++);
    a.actualizar(0.2);
    expect(veces).toBe(0);
    a.actualizar(0.2);
    expect(veces).toBe(1);
  });
});
