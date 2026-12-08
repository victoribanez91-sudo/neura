import { describe, expect, it } from 'vitest';
import { Azar, hashTexto } from '../../src/nucleo/azar';
import { Escalera, ajustePorPartida, nivelDeArranque } from '../../src/nucleo/escalera';
import {
  desviacion,
  dPrima,
  media,
  mediana,
  percentil,
  regresionLineal,
  resumirTR,
} from '../../src/nucleo/estadistica';
import {
  claveDia,
  claveSemana,
  diasEntre,
  fechaDeClave,
  franjaDeHora,
  horaLocal,
  reloj,
  sumarDias,
} from '../../src/nucleo/fechas';
import {
  calcularEstrellas,
  factorVelocidad,
  indiceDeNivel,
  multiplicadorRacha,
  nivelEfectivo,
  puntosBase,
  puntosEnsayo,
} from '../../src/nucleo/puntuacion';
import { conSigno, decimal, entero, milisegundos, minutosTexto, plural, porcentaje } from '../../src/nucleo/formato';

describe('Azar (generador con semilla)', () => {
  it('la misma semilla produce la misma secuencia', () => {
    const a = new Azar(1234);
    const b = new Azar(1234);
    for (let i = 0; i < 200; i++) expect(a.siguiente()).toBe(b.siguiente());
  });

  it('semillas distintas producen secuencias distintas', () => {
    const a = new Azar(1);
    const b = new Azar(2);
    let iguales = 0;
    for (let i = 0; i < 100; i++) if (a.siguiente() === b.siguiente()) iguales++;
    expect(iguales).toBeLessThan(3);
  });

  it('siguiente() está en [0, 1) y bien repartido', () => {
    const a = new Azar(99);
    let suma = 0;
    for (let i = 0; i < 20000; i++) {
      const x = a.siguiente();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      suma += x;
    }
    expect(suma / 20000).toBeCloseTo(0.5, 1);
  });

  it('entero() incluye los dos extremos y no se sale', () => {
    const a = new Azar(7);
    const vistos = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const n = a.entero(3, 6);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(6);
      vistos.add(n);
    }
    expect(vistos.size).toBe(4);
  });

  it('barajado() conserva los elementos y no toca el original', () => {
    const a = new Azar(5);
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    const copia = a.barajado(original);
    expect(original).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(copia.slice().sort((x, y) => x - y)).toEqual(original);
  });

  it('muestra() devuelve elementos distintos', () => {
    const a = new Azar(11);
    const m = a.muestra([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 6);
    expect(m).toHaveLength(6);
    expect(new Set(m).size).toBe(6);
  });

  it('elegirDistinto() nunca repite el valor anterior', () => {
    const a = new Azar(3);
    let previo = 'a';
    for (let i = 0; i < 300; i++) {
      const x = a.elegirDistinto(['a', 'b', 'c'], previo);
      expect(x).not.toBe(previo);
      previo = x;
    }
  });

  it('hashTexto es estable', () => {
    expect(hashTexto('neura')).toBe(hashTexto('neura'));
    expect(hashTexto('neura')).not.toBe(hashTexto('neurb'));
  });
});

describe('Escalera adaptativa', () => {
  /** Jugador simulado: acierta con probabilidad que cae al subir el nivel (umbral = nivel real). */
  function simular(nivelReal: number, nivelInicial: number, ensayos: number, semilla: number) {
    const azar = new Azar(semilla);
    const e = new Escalera({ nivelInicial });
    let aciertosTardios = 0;
    let ensayosTardios = 0;
    for (let i = 0; i < ensayos; i++) {
      // Curva psicométrica logística: 80 % de acierto justo en el nivel real.
      const p = 1 / (1 + Math.exp((e.nivel - nivelReal) / 1.5 - Math.log(4)));
      const acierto = azar.siguiente() < p;
      e.registrar(acierto);
      if (i >= ensayos / 3) {
        ensayosTardios++;
        if (acierto) aciertosTardios++;
      }
    }
    return { e, precisionTardia: aciertosTardios / ensayosTardios };
  }

  it('converge a la zona del 75-85 % de acierto', () => {
    let total = 0;
    const n = 30;
    for (let s = 1; s <= n; s++) total += simular(20, 8, 240, s).precisionTardia;
    const precisionMedia = total / n;
    expect(precisionMedia).toBeGreaterThan(0.75);
    expect(precisionMedia).toBeLessThan(0.85);
  });

  it('la estimación se acerca al nivel real del jugador, empiece por debajo o por encima', () => {
    for (const inicio of [3, 40]) {
      let suma = 0;
      const n = 30;
      for (let s = 1; s <= n; s++) suma += simular(22, inicio, 300, 100 + s).e.estimacion();
      expect(Math.abs(suma / n - 22)).toBeLessThan(3);
    }
  });

  it('un fallo baja cuatro veces lo que sube un acierto (objetivo 80 %)', () => {
    const e = new Escalera({ nivelInicial: 20, arranqueRapido: false });
    const n0 = e.nivel;
    e.registrar(true);
    const subida = e.nivel - n0;
    e.registrar(false);
    const bajada = n0 + subida - e.nivel;
    expect(bajada / subida).toBeCloseTo(4, 5);
  });

  it('el arranque rápido dobla las subidas solo hasta el primer fallo', () => {
    const e = new Escalera({ nivelInicial: 10 });
    e.registrar(true);
    expect(e.nivel).toBeCloseTo(10.8, 5);
    e.registrar(false);
    const tras = e.nivel;
    e.registrar(true);
    expect(e.nivel - tras).toBeCloseTo(0.4, 5);
  });

  it('nunca se sale de los límites', () => {
    const e = new Escalera({ nivelInicial: 49 });
    for (let i = 0; i < 100; i++) e.registrar(true);
    expect(e.nivel).toBe(50);
    for (let i = 0; i < 200; i++) e.registrar(false);
    expect(e.nivel).toBe(1);
    expect(e.nivelEntero).toBe(1);
  });

  it('cuenta ensayos, aciertos e inversiones', () => {
    const e = new Escalera({ nivelInicial: 10 });
    for (const r of [true, true, false, true, false, false, true]) e.registrar(r);
    expect(e.ensayos).toBe(7);
    expect(e.aciertos).toBe(4);
    expect(e.inversiones).toBe(4);
    expect(e.precision).toBeCloseTo(4 / 7, 6);
  });

  it('ajuste por partida (juegos de bloque) busca la misma zona', () => {
    expect(ajustePorPartida(0.97)).toBe(2);
    expect(ajustePorPartida(0.88)).toBe(1);
    expect(ajustePorPartida(0.8)).toBe(0);
    expect(ajustePorPartida(0.65)).toBe(-1);
    expect(ajustePorPartida(0.4)).toBe(-2);
  });

  it('la siguiente partida arranca medio nivel por debajo de la estimación', () => {
    expect(nivelDeArranque(12.3)).toBeCloseTo(11.8, 6);
    expect(nivelDeArranque(1)).toBe(1);
  });
});

describe('Puntuación', () => {
  it('los niveles altos puntúan más', () => {
    expect(puntosBase(1)).toBe(60);
    expect(puntosBase(50)).toBe(550);
    expect(puntosBase(80)).toBe(550);
  });

  it('responder rápido da hasta un 50 % más', () => {
    expect(factorVelocidad(0, 1000)).toBeCloseTo(1.5, 6);
    expect(factorVelocidad(500, 1000)).toBeCloseTo(1.25, 6);
    expect(factorVelocidad(1000, 1000)).toBe(1);
    expect(factorVelocidad(2500, 1000)).toBe(1);
    expect(factorVelocidad()).toBe(1);
  });

  it('la racha multiplica hasta ×2', () => {
    expect(multiplicadorRacha(0)).toBe(1);
    expect(multiplicadorRacha(10)).toBeCloseTo(1.5, 6);
    expect(multiplicadorRacha(20)).toBe(2);
    expect(multiplicadorRacha(500)).toBe(2);
  });

  it('puntosEnsayo combina todo y redondea', () => {
    expect(puntosEnsayo(10, 0)).toBe(150);
    expect(puntosEnsayo(10, 20, 0, 1000)).toBe(450);
    expect(puntosEnsayo(10, 0, undefined, undefined, 2)).toBe(300);
  });

  it('estrellas según precisión y velocidad', () => {
    expect(calcularEstrellas(0.95, 0.7)).toBe(3);
    expect(calcularEstrellas(0.95, 0.4)).toBe(2);
    expect(calcularEstrellas(0.85, 0.1)).toBe(1);
    expect(calcularEstrellas(0.5, 1)).toBe(0);
  });

  it('nivel efectivo e índice', () => {
    expect(nivelEfectivo(true, 10, 14.2, 0.5)).toBeCloseTo(14.2, 6);
    expect(nivelEfectivo(false, 20, 0, 0.8)).toBeCloseTo(20, 6);
    expect(nivelEfectivo(false, 20, 0, 0.4)).toBeLessThan(20);
    expect(nivelEfectivo(false, 20, 0, 1)).toBeGreaterThan(20);
    expect(indiceDeNivel(25)).toBe(500);
    expect(indiceDeNivel(99)).toBe(1000);
  });
});

describe('Estadística', () => {
  it('media, mediana, percentil y desviación', () => {
    const v = [2, 4, 4, 4, 5, 5, 7, 9];
    expect(media(v)).toBe(5);
    expect(mediana(v)).toBe(4.5);
    expect(percentil(v, 0)).toBe(2);
    expect(percentil(v, 1)).toBe(9);
    expect(desviacion(v)).toBeGreaterThan(2);
    expect(desviacion(v)).toBeLessThan(2.3);
    expect(media([])).toBe(0);
  });

  it('resumen de tiempos de reacción', () => {
    expect(resumirTR([])).toBeNull();
    const r = resumirTR([300, 320, 340, 360, 380]);
    expect(r).not.toBeNull();
    expect(r!.n).toBe(5);
    expect(r!.media).toBeCloseTo(340, 6);
    expect(r!.mediana).toBeCloseTo(340, 6);
  });

  it('regresión lineal', () => {
    const r = regresionLineal([0, 1, 2, 3, 4], [1, 3, 5, 7, 9]);
    expect(r.pendiente).toBeCloseTo(2, 6);
    expect(r.ordenada).toBeCloseTo(1, 6);
    expect(r.r2).toBeCloseTo(1, 6);
  });

  it("d' crece con la discriminación", () => {
    const bueno = dPrima(18, 2, 1, 19);
    const malo = dPrima(11, 9, 8, 12);
    expect(bueno).toBeGreaterThan(malo);
    expect(dPrima(10, 10, 10, 10)).toBeCloseTo(0, 6);
  });
});

describe('Fechas', () => {
  it('clave de día: ida y vuelta', () => {
    const ms = new Date(2026, 2, 5, 15, 30).getTime();
    expect(claveDia(ms)).toBe('2026-03-05');
    expect(claveDia(fechaDeClave('2026-03-05'))).toBe('2026-03-05');
  });

  it('sumar días cruza meses y años', () => {
    expect(sumarDias('2026-01-31', 1)).toBe('2026-02-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(sumarDias('2025-12-31', 1)).toBe('2026-01-01');
  });

  it('días entre dos fechas (por día natural, no por horas)', () => {
    const a = new Date(2026, 0, 10, 23, 50).getTime();
    const b = new Date(2026, 0, 11, 0, 10).getTime();
    expect(diasEntre(a, b)).toBe(1);
    expect(diasEntre(a, a)).toBe(0);
  });

  it('la semana empieza en lunes', () => {
    const lunes = new Date(2026, 0, 5, 10).getTime();
    const domingo = new Date(2026, 0, 11, 22).getTime();
    const lunesSiguiente = new Date(2026, 0, 12, 1).getTime();
    expect(claveSemana(lunes)).toBe(claveSemana(domingo));
    expect(claveSemana(lunes)).not.toBe(claveSemana(lunesSiguiente));
  });

  it('hora local con desfase guardado y franjas', () => {
    const ms = Date.UTC(2026, 0, 10, 12, 0);
    expect(horaLocal(ms, -60)).toBe(13);
    expect(horaLocal(ms, 300)).toBe(7);
    expect(franjaDeHora(8)).toBe('manana');
    expect(franjaDeHora(23)).toBe('noche');
  });

  it('reloj mm:ss', () => {
    expect(reloj(0)).toBe('0:00');
    expect(reloj(75)).toBe('1:15');
  });
});

describe('Formato de números (español de España)', () => {
  it('los enteros llevan punto de millares también con cuatro cifras', () => {
    expect(entero(9968)).toBe('9.968');
    expect(entero(10935)).toBe('10.935');
    expect(entero(999)).toBe('999');
    expect(entero(12.6)).toBe('13');
  });

  it('coma decimal, unidades con espacio y signo tipográfico', () => {
    expect(decimal(1.25, 1)).toBe('1,3');
    expect(milisegundos(350)).toBe('350 ms');
    expect(porcentaje(0.456)).toBe('46 %');
    expect(conSigno(12)).toBe('+12');
    expect(conSigno(-3)).toBe('−3');
    expect(conSigno(0)).toBe('0');
    expect(conSigno(0.04, 1)).toBe('0,0');
  });

  it('minutos y horas', () => {
    expect(minutosTexto(45)).toBe('45 min');
    expect(minutosTexto(119)).toBe('119 min');
    expect(minutosTexto(432)).toBe('7,2 h');
    expect(minutosTexto(600)).toBe('10 h');
    expect(minutosTexto(3000)).toBe('50 h');
  });

  it('singular y plural', () => {
    expect(plural(1, 'partida', 'partidas')).toBe('1 partida');
    expect(plural(0, 'día', 'días')).toBe('0 días');
    expect(plural(2500, 'punto', 'puntos')).toBe('2.500 puntos');
  });
});
