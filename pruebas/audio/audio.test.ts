// Pruebas del DSP que corre en el hilo de audio. Aquí se ejecuta en el hilo normal: son
// clases puras, sin dependencias del navegador.
import { describe, expect, it } from 'vitest';
import { IDS_AMBIENTE, type IdAmbiente } from '../../src/audio/tipos';
import { notaDeRacha, tonicaDelDia, TONICAS, type PerfilMusica } from '../../src/audio/tonalidad';
import { NIVEL_AMBIENTE, crearAmbiente } from '../../src/audio/worklet/ambientes';
import { Compositor } from '../../src/audio/worklet/compositor';
import { Limitador } from '../../src/audio/worklet/limitador';
import { ONDA_SIERRA, Sinte } from '../../src/audio/worklet/sinte';

const FS = 48000;
const N = 128;

interface Medida {
  rms: number;
  pico: number;
  dc: number;
  malas: number;
  /** RMS de cada segundo. */
  ventanas: number[];
}

/** Genera `segundos` de audio con `paso` y mide la salida directa. */
function medir(
  paso: (L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array) => void,
  segundos: number,
  desde = 0,
): Medida {
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const EL = new Float32Array(N);
  const ER = new Float32Array(N);
  let s2 = 0;
  let cuenta = 0;
  let pico = 0;
  let dc = 0;
  let malas = 0;
  let v2 = 0;
  let vc = 0;
  const ventanas: number[] = [];
  const bloques = Math.floor((segundos * FS) / N);
  for (let b = 0; b < bloques; b++) {
    paso(L, R, EL, ER);
    if (b * N < desde * FS) continue;
    for (let i = 0; i < N; i++) {
      const l = L[i]!;
      const r = R[i]!;
      if (!Number.isFinite(l) || !Number.isFinite(r) || !Number.isFinite(EL[i]!) || !Number.isFinite(ER[i]!)) {
        malas++;
        continue;
      }
      const m = (l * l + r * r) / 2;
      s2 += m;
      v2 += m;
      vc++;
      dc += (l + r) / 2;
      const a = Math.max(Math.abs(l), Math.abs(r));
      if (a > pico) pico = a;
      cuenta++;
    }
    if (vc >= FS) {
      ventanas.push(Math.sqrt(v2 / vc));
      v2 = 0;
      vc = 0;
    }
  }
  return { rms: Math.sqrt(s2 / Math.max(1, cuenta)), pico, dc: dc / Math.max(1, cuenta), malas, ventanas };
}

function medirAmbiente(id: IdAmbiente, segundos: number, semilla = 12345): Medida {
  const gen = crearAmbiente(id, FS, semilla);
  return medir((L, R, EL, ER) => gen.procesar(L, R, EL, ER, N), segundos);
}

describe('Ambientes sintetizados', () => {
  it('hay al menos 12 ambientes', () => {
    expect(IDS_AMBIENTE.length).toBeGreaterThanOrEqual(12);
  });

  for (const id of IDS_AMBIENTE) {
    it(`${id}: suena, es estable, no satura y está calibrado`, () => {
      const m = medirAmbiente(id, 30);
      const nivel = NIVEL_AMBIENTE[id];
      expect(m.malas).toBe(0);
      expect(Math.abs(m.dc)).toBeLessThan(0.01);
      // Nivel medio calibrado en la misma zona para todos (entre −29 y −19 dBFS).
      expect(m.rms * nivel).toBeGreaterThan(0.035);
      expect(m.rms * nivel).toBeLessThan(0.11);
      // Los picos dejan margen: el limitador maestro casi nunca tiene que actuar.
      expect(m.pico * nivel).toBeLessThan(0.95);
      // Nunca se queda en silencio una vez arrancado (los 3 primeros segundos pueden ser de entrada).
      for (const v of m.ventanas.slice(3)) expect(v * nivel).toBeGreaterThan(0.012);
    });
  }

  it('la misma semilla da exactamente el mismo sonido; otra semilla, otro distinto', () => {
    const a = crearAmbiente('lluvia', FS, 5);
    const b = crearAmbiente('lluvia', FS, 5);
    const c = crearAmbiente('lluvia', FS, 6);
    const buf = () => [new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N)] as const;
    const [aL, aR, aEL, aER] = buf();
    const [bL, bR, bEL, bER] = buf();
    const [cL, cR, cEL, cER] = buf();
    let distintas = 0;
    for (let k = 0; k < 40; k++) {
      a.procesar(aL, aR, aEL, aER, N);
      b.procesar(bL, bR, bEL, bER, N);
      c.procesar(cL, cR, cEL, cER, N);
      expect(aL).toEqual(bL);
      for (let i = 0; i < N; i++) if (aL[i] !== cL[i]) distintas++;
    }
    expect(distintas).toBeGreaterThan(N * 30);
  });

  it('generar audio cuesta muy poco (muy por debajo del tiempo real)', () => {
    const t0 = performance.now();
    medirAmbiente('chimenea', 10);
    medirAmbiente('cafeteria', 10);
    const ms = performance.now() - t0;
    // 20 s de audio en bastante menos de 4 s incluso en una máquina lenta.
    expect(ms).toBeLessThan(4000);
  });
});

describe('Sintetizador de voces', () => {
  function tocar(sinte: Sinte, muestras: number): Float32Array {
    const salida = new Float32Array(muestras);
    const L = new Float32Array(N);
    const R = new Float32Array(N);
    const EL = new Float32Array(N);
    const ER = new Float32Array(N);
    for (let m = 0; m < muestras; m += N) {
      L.fill(0);
      R.fill(0);
      sinte.procesar(L, R, EL, ER, N, m);
      salida.set(L.subarray(0, Math.min(N, muestras - m)), m);
    }
    return salida;
  }

  it('una nota programada empieza en su muestra exacta (medición de tiempos de reacción)', () => {
    const sinte = new Sinte(FS, 8, 1);
    const inicio = 1000;
    sinte.nota({ frec: 440, dur: 0.05, vel: 0.5, onda: ONDA_SIERRA, a: 0.001 }, inicio);
    const y = tocar(sinte, 4096);
    let primera = -1;
    for (let i = 0; i < y.length; i++) {
      if (y[i] !== 0) {
        primera = i;
        break;
      }
    }
    expect(primera).toBeGreaterThanOrEqual(inicio);
    expect(primera).toBeLessThanOrEqual(inicio + 2);
  });

  it('la nota se apaga sola y libera la voz', () => {
    const sinte = new Sinte(FS, 8, 1);
    sinte.nota({ frec: 330, dur: 0.1, vel: 0.5, r: 0.1 });
    expect(sinte.sonando()).toBe(1);
    const y = tocar(sinte, FS);
    expect(sinte.sonando()).toBe(0);
    let energia = 0;
    for (let i = 0; i < 4800; i++) energia += y[i]! * y[i]!;
    expect(energia).toBeGreaterThan(1);
    for (let i = FS - 2000; i < FS; i++) expect(y[i]).toBe(0);
  });

  it('con más notas que voces no falla: roba la más apagada', () => {
    const sinte = new Sinte(FS, 4, 1);
    for (let k = 0; k < 20; k++) sinte.nota({ frec: 200 + 40 * k, dur: 0.3, vel: 0.2 });
    expect(sinte.sonando()).toBe(4);
    const y = tocar(sinte, 4096);
    for (const v of y) expect(Number.isFinite(v)).toBe(true);
  });

  it('soltarTodo apaga todas las voces con suavidad', () => {
    const sinte = new Sinte(FS, 8, 1);
    for (let k = 0; k < 5; k++) sinte.nota({ frec: 220 * (k + 1), dur: 10, vel: 0.2 });
    tocar(sinte, 4800);
    sinte.soltarTodo(0.05);
    tocar(sinte, FS / 2);
    expect(sinte.sonando()).toBe(0);
  });

  it('la panorámica reparte la señal entre los dos canales', () => {
    const energias = [-1, 1].map((pan) => {
      const sinte = new Sinte(FS, 4, 1);
      sinte.nota({ frec: 440, dur: 0.2, vel: 0.5, pan });
      const L = new Float32Array(N);
      const R = new Float32Array(N);
      const EL = new Float32Array(N);
      const ER = new Float32Array(N);
      let eL = 0;
      let eR = 0;
      for (let m = 0; m < 4800; m += N) {
        L.fill(0);
        R.fill(0);
        sinte.procesar(L, R, EL, ER, N, m);
        for (let i = 0; i < N; i++) {
          eL += L[i]! * L[i]!;
          eR += R[i]! * R[i]!;
        }
      }
      return { eL, eR };
    });
    expect(energias[0]!.eL).toBeGreaterThan(energias[0]!.eR * 20);
    expect(energias[1]!.eR).toBeGreaterThan(energias[1]!.eL * 20);
  });
});

describe('Música adaptativa (compositor)', () => {
  const PERFILES: PerfilMusica[] = ['pads', 'drone', 'pulso', 'texturas', 'piano'];

  function medirPerfil(perfil: PerfilMusica, intensidad: number, tension: number, segundos = 30, semilla = 777): Medida {
    const c = new Compositor(FS, semilla);
    c.parametros(intensidad, tension, 126);
    c.ponerPerfil(perfil);
    return medir((L, R, EL, ER) => c.procesar(L, R, EL, ER, N), segundos, 4);
  }

  for (const perfil of PERFILES) {
    it(`${perfil}: suena, no satura y queda en la zona de nivel calibrada`, () => {
      for (const [intensidad, tension] of [
        [0.2, 0],
        [1, 1],
      ] as const) {
        const m = medirPerfil(perfil, intensidad, tension);
        expect(m.malas).toBe(0);
        expect(m.rms).toBeGreaterThan(0.012);
        expect(m.rms).toBeLessThan(0.1);
        expect(m.pico).toBeLessThan(0.9);
      }
    });
  }

  it('sin perfil no suena nada', () => {
    const c = new Compositor(FS, 1);
    const m = medir((L, R, EL, ER) => c.procesar(L, R, EL, ER, N), 3);
    expect(m.pico).toBe(0);
  });

  it('más intensidad = más capas y más energía (perfil rítmico)', () => {
    const baja = medirPerfil('pulso', 0.05, 0);
    const alta = medirPerfil('pulso', 1, 0);
    expect(alta.rms).toBeGreaterThan(baja.rms * 1.5);
  });

  it('la tensión de los últimos segundos añade energía', () => {
    for (const perfil of ['pads', 'piano'] as const) {
      const sin = medirPerfil(perfil, 0.5, 0, 24);
      const con = medirPerfil(perfil, 0.5, 1, 24);
      expect(con.rms).toBeGreaterThan(sin.rms);
    }
  });

  it('final(): resuelve y después se hace el silencio; reiniciar() vuelve a sonar', () => {
    const c = new Compositor(FS, 3);
    c.parametros(0.8, 0, 120);
    c.ponerPerfil('pulso');
    const paso = (L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array) => c.procesar(L, R, EL, ER, N);
    medir(paso, 6);
    c.final();
    const cola = medir(paso, 14);
    // Hay resolución (suena algo al principio) y luego silencio.
    expect(cola.ventanas[0]!).toBeGreaterThan(0.003);
    expect(cola.ventanas[cola.ventanas.length - 1]!).toBeLessThan(0.0015);
    c.reiniciar();
    const otra = medir(paso, 6, 2);
    expect(otra.rms).toBeGreaterThan(0.01);
  });

  it('cambiar de perfil no produce saltos bruscos de nivel', () => {
    const c = new Compositor(FS, 9);
    c.parametros(0.9, 0, 130);
    c.ponerPerfil('pulso');
    const L = new Float32Array(N);
    const R = new Float32Array(N);
    const EL = new Float32Array(N);
    const ER = new Float32Array(N);
    let previo = 0;
    let saltoMax = 0;
    for (let b = 0; b < (12 * FS) / N; b++) {
      if (b === Math.floor((6 * FS) / N)) c.ponerPerfil('pads');
      c.procesar(L, R, EL, ER, N);
      for (let i = 0; i < N; i++) {
        const d = Math.abs(L[i]! - previo);
        if (d > saltoMax) saltoMax = d;
        previo = L[i]!;
      }
    }
    expect(saltoMax).toBeLessThan(0.35);
  });
});

describe('Limitador maestro', () => {
  function pasar(lim: Limitador, entrada: Float32Array): Float32Array {
    const salida = new Float32Array(entrada.length);
    const oL = new Float32Array(N);
    const oR = new Float32Array(N);
    for (let m = 0; m + N <= entrada.length; m += N) {
      const trozo = entrada.subarray(m, m + N);
      lim.procesar(trozo, trozo, oL, oR, N);
      salida.set(oL, m);
    }
    return salida;
  }

  it('por muy fuerte que entre la señal, la salida nunca satura', () => {
    const lim = new Limitador(FS);
    const x = new Float32Array(FS);
    for (let i = 0; i < x.length; i++) x[i] = 3 * Math.sin((2 * Math.PI * 220 * i) / FS) + (i % 5000 === 0 ? 6 : 0);
    const y = pasar(lim, x);
    let pico = 0;
    for (const v of y) pico = Math.max(pico, Math.abs(v));
    expect(pico).toBeLessThan(0.981);
    // Y tras el arranque trabaja de verdad como limitador (no recortando): pico ≈ techo.
    let picoEstable = 0;
    for (let i = FS / 2; i < FS; i++) if (i % 5000 > 400) picoEstable = Math.max(picoEstable, Math.abs(y[i]!));
    expect(picoEstable).toBeLessThan(0.93);
  });

  it('con señal normal es transparente (solo retrasa unos milisegundos)', () => {
    const lim = new Limitador(FS);
    const x = new Float32Array(FS / 2);
    for (let i = 0; i < x.length; i++) x[i] = 0.4 * Math.sin((2 * Math.PI * 330 * i) / FS);
    const y = pasar(lim, x);
    const retardo = Math.round((FS * 4) / 1000);
    for (let i = retardo + 10; i < x.length - N; i += 97) expect(y[i]!).toBeCloseTo(x[i - retardo]!, 5);
    expect(lim.reduccion).toBe(1);
  });

  it('sin entrada conectada da silencio', () => {
    const lim = new Limitador(FS);
    const oL = new Float32Array(N).fill(1);
    lim.procesar(undefined, undefined, oL, undefined, N);
    for (const v of oL) expect(v).toBe(0);
  });
});

describe('Tonalidad compartida', () => {
  it('la tónica del día es estable y está en la lista', () => {
    expect(tonicaDelDia(20260110)).toBe(tonicaDelDia(20260110));
    for (let s = 0; s < 50; s++) expect(TONICAS as readonly number[]).toContain(tonicaDelDia(s));
  });

  it('las rachas suben de tono, sin salirse de un registro agradable', () => {
    let previa = -Infinity;
    for (let racha = 0; racha <= 12; racha++) {
      const nota = notaDeRacha(50, 'mayor', racha);
      expect(nota).toBeGreaterThanOrEqual(previa);
      previa = nota;
    }
    expect(notaDeRacha(50, 'mayor', 200)).toBeLessThanOrEqual(50 + 48);
    expect(notaDeRacha(50, 'menor', 3)).not.toBe(notaDeRacha(50, 'mayor', 3));
  });
});
