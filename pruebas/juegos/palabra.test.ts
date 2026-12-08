/**
 * Palabra exacta: la tabla de niveles, la integridad del banco de preguntas y el reparto de
 * la baraja (determinista, sin repeticiones y con la respuesta bien repartida).
 */
import { describe, expect, it } from 'vitest';
import {
  BANCO,
  Baraja,
  MARCA_HUECO,
  MemoriaRecientes,
  completarFrase,
  fraseConHueco,
  preguntasDe,
  tipoSegun,
  type Ronda,
} from '../../src/juegos/palabra/banco';
import {
  NOMBRE_TRAMO,
  TIPOS,
  TRAMOS,
  mezclaDeTramos,
  nivelesPalabra,
  palabra,
  pesoDeTramo,
  pesosDeTramo,
  plazoDe,
  type TipoPregunta,
} from '../../src/juegos/palabra/definicion';
import { resumenNivel } from '../../src/motor/tipos';
import { AREAS, CATEGORIAS, INFO_CATEGORIA } from '../../src/nucleo/areas';
import { Azar } from '../../src/nucleo/azar';
import { NIVEL_MAX, NIVEL_MIN } from '../../src/nucleo/tipos';

/** Límites de longitud con los que se ha maquetado la escena. */
const MAX_ENUNCIADO = 110;
const MAX_PALABRA_SUELTA = 16;
const MAX_OPCION = 18;
const MAX_NOTA = 90;

const sinTildes = (s: string): string =>
  s
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[̀-́̈]/g, '');

function clave(r: Ronda): string {
  return `${r.pregunta.id}|${r.opciones.join(',')}|${r.correcta}`;
}

describe('Palabra exacta · definición', () => {
  it('la tabla va del vocabulario cotidiano al erudito y acorta el plazo', () => {
    expect(nivelesPalabra(1)).toEqual({ tramo: 1, limite: 12000, huecos: 0.3, sinonimos: 0, antonimos: 0 });
    expect(nivelesPalabra(50)).toEqual({ tramo: 5, limite: 7000, huecos: 0.35, sinonimos: 0.2, antonimos: 0.2 });
    let previo = nivelesPalabra(1);
    for (let n = 2; n <= 50; n++) {
      const p = nivelesPalabra(n);
      expect(p.tramo).toBeGreaterThan(previo.tramo);
      expect(p.limite).toBeLessThan(previo.limite);
      expect(p.huecos).toBeGreaterThanOrEqual(previo.huecos);
      expect(p.sinonimos).toBeGreaterThanOrEqual(previo.sinonimos);
      expect(p.antonimos).toBeGreaterThanOrEqual(previo.antonimos);
      // Siempre queda al menos una quinta parte de definiciones.
      expect(p.huecos + p.sinonimos + p.antonimos).toBeLessThanOrEqual(0.8);
      expect(p.tramo).toBeGreaterThanOrEqual(1);
      expect(p.tramo).toBeLessThanOrEqual(TRAMOS);
      previo = p;
    }
    // Los sinónimos entran en el nivel 4 y los antónimos en el 8.
    expect(nivelesPalabra(3).sinonimos).toBe(0);
    expect(nivelesPalabra(4).sinonimos).toBeGreaterThan(0);
    expect(nivelesPalabra(7).antonimos).toBe(0);
    expect(nivelesPalabra(8).antonimos).toBeGreaterThan(0);
  });

  it('cumple los criterios comunes del catálogo', () => {
    const j = palabra;
    expect(j.id).toBe('palabra');
    expect(j.numero).toBe(24);
    expect(CATEGORIAS).toContain(j.categoria);
    expect(AREAS).toContain(j.area);
    expect(INFO_CATEGORIA[j.categoria].areas).toContain(j.area);
    for (const texto of [j.nombre, j.lema, j.descripcion, j.entrena, j.base, j.controles.tactil, j.controles.teclado]) {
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

    const textos = [j.lema, j.descripcion, j.entrena, j.base, ...j.instrucciones].join(' ').toLowerCase();
    for (const prohibida of ['coeficiente', ' ci ', 'cura', 'previene', 'demencia', 'alzheimer', 'más inteligente', 'garantiza']) {
      expect(textos.includes(prohibida), prohibida).toBe(false);
    }

    let iguales = 0;
    for (let n = NIVEL_MIN; n <= NIVEL_MAX; n++) {
      const p = j.niveles(n) as unknown as Record<string, unknown>;
      for (const valor of Object.values(p)) {
        expect(typeof valor).toBe('number');
        expect(Number.isFinite(valor as number)).toBe(true);
        expect(valor as number).toBeGreaterThanOrEqual(0);
      }
      expect(resumenNivel(j, n).length).toBeGreaterThan(0);
      if (n > NIVEL_MIN) {
        if (JSON.stringify(j.niveles(n)) === JSON.stringify(j.niveles(n - 1))) iguales++;
        else iguales = 0;
        expect(iguales).toBeLessThan(3);
      }
    }
    // Las métricas propias saben presentarse.
    for (const m of j.metricas ?? []) {
      expect(m.formato(3).length).toBeGreaterThan(0);
      expect(m.titulo.length).toBeGreaterThan(3);
    }
  });

  it('mezcla los tramos alrededor del centro del nivel', () => {
    for (let n = 1; n <= 50; n++) {
      const centro = nivelesPalabra(n).tramo;
      const pesos = pesosDeTramo(centro);
      expect(pesos).toHaveLength(TRAMOS);
      expect(pesos.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
      // El tramo más cercano al centro es el que más pesa, y nunca entra uno a más de 1,5.
      const cercano = Math.round(centro) - 1;
      expect(pesos[cercano]).toBe(Math.max(...pesos));
      pesos.forEach((w, i) => {
        expect(w).toBeGreaterThanOrEqual(0);
        if (Math.abs(i + 1 - centro) >= 1.5) expect(w).toBe(0);
      });
    }
    expect(pesosDeTramo(1)[0]).toBeCloseTo(0.75, 6);
    expect(pesosDeTramo(1)[1]).toBeCloseTo(0.25, 6);
    expect(pesosDeTramo(5)[4]).toBeCloseTo(0.75, 6);
    const centro = pesosDeTramo(3);
    [0, 0.2, 0.6, 0.2, 0].forEach((esperado, i) => expect(centro[i]).toBeCloseTo(esperado, 6));
  });

  it('da más plazo a las preguntas largas y menos a la palabra suelta', () => {
    expect(plazoDe(10000, 0)).toBe(7500);
    expect(plazoDe(10000, 42)).toBe(10000);
    expect(plazoDe(10000, 60)).toBe(11200);
    expect(plazoDe(10000, 110)).toBe(13000);
    expect(plazoDe(10000, 500)).toBe(13000);
    expect(pesoDeTramo(1)).toBe(1);
    expect(pesoDeTramo(5)).toBeCloseTo(1.6, 6);
  });

  it('describe la mezcla de tramos con palabras', () => {
    expect(mezclaDeTramos(1)).toBe('Cotidiano');
    expect(mezclaDeTramos(1.2)).toBe('Cotidiano');
    expect(mezclaDeTramos(1.5)).toBe('Cotidiano y general');
    expect(mezclaDeTramos(1.8)).toBe('General');
    expect(mezclaDeTramos(4.5)).toBe('Selecto y erudito');
    expect(mezclaDeTramos(5)).toBe('Erudito');
    expect(NOMBRE_TRAMO).toHaveLength(TRAMOS);
    expect(resumenNivel(palabra, 1)).toBe('Cotidiano · Definiciones y frases · 12,0 s');
  });
});

describe('Palabra exacta · banco de preguntas', () => {
  it('tiene tamaño de sobra en cada tramo y en cada tipo', () => {
    expect(BANCO.length).toBeGreaterThanOrEqual(450);
    for (let tramo = 1; tramo <= TRAMOS; tramo++) {
      expect(BANCO.filter((q) => q.tramo === tramo).length, `tramo ${tramo}`).toBeGreaterThanOrEqual(90);
      for (const tipo of TIPOS) {
        // Con menos de 15 por cubo, una partida larga podría agotarlo.
        expect(preguntasDe(tramo, tipo).length, `tramo ${tramo}, ${tipo}`).toBeGreaterThanOrEqual(15);
      }
    }
    const minimos: Record<TipoPregunta, number> = { def: 150, hueco: 150, sin: 90, ant: 80 };
    for (const tipo of TIPOS) {
      expect(BANCO.filter((q) => q.tipo === tipo).length, tipo).toBeGreaterThanOrEqual(minimos[tipo]);
    }
    BANCO.forEach((q, i) => expect(q.indice).toBe(i));
  });

  it('no repite identificadores ni enunciados', () => {
    expect(new Set(BANCO.map((q) => q.id)).size).toBe(BANCO.length);
    // Una misma palabra puede preguntarse como sinónimo y como antónimo, pero no dos veces
    // de la misma forma; definiciones y frases no se repiten nunca.
    const vistos = new Set<string>();
    for (const q of BANCO) {
      const k = `${q.tipo === 'sin' || q.tipo === 'ant' ? q.tipo : 'texto'}|${sinTildes(q.enunciado)}`;
      expect(vistos.has(k), `${q.id}: «${q.enunciado}» repetido`).toBe(false);
      vistos.add(k);
    }
  });

  it('cada pregunta tiene cuatro opciones distintas y bien escritas', () => {
    const permitido = /^[a-záéíóúüñ]+$/;
    for (const q of BANCO) {
      const opciones = [q.correcta, ...q.distractores];
      expect(opciones, q.id).toHaveLength(4);
      expect(new Set(opciones.map(sinTildes)).size, `${q.id}: opciones repetidas`).toBe(4);
      for (const o of opciones) {
        expect(permitido.test(o), `${q.id}: «${o}»`).toBe(true);
        expect(o.length, `${q.id}: «${o}» demasiado larga`).toBeLessThanOrEqual(MAX_OPCION);
        expect(o.length, `${q.id}: «${o}» demasiado corta`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('los enunciados caben en la tarjeta y tienen la forma de su tipo', () => {
    for (const q of BANCO) {
      expect(q.enunciado, q.id).toBe(q.enunciado.trim());
      expect(q.enunciado.includes('  '), `${q.id}: dobles espacios`).toBe(false);
      const huecos = q.enunciado.split(MARCA_HUECO).length - 1;
      if (q.tipo === 'sin' || q.tipo === 'ant') {
        // Una sola palabra, en minúsculas.
        expect(/^[a-záéíóúüñ]+$/.test(q.enunciado), `${q.id}: «${q.enunciado}»`).toBe(true);
        expect(q.enunciado.length, q.id).toBeLessThanOrEqual(MAX_PALABRA_SUELTA);
        expect(huecos, q.id).toBe(0);
        // La propia palabra no está entre las opciones.
        for (const o of [q.correcta, ...q.distractores]) expect(sinTildes(o), q.id).not.toBe(sinTildes(q.enunciado));
      } else {
        expect(q.enunciado.length, `${q.id}: enunciado largo`).toBeLessThanOrEqual(MAX_ENUNCIADO);
        expect(q.enunciado.length, `${q.id}: enunciado corto`).toBeGreaterThanOrEqual(12);
        expect(/^[A-ZÁÉÍÓÚÑ¿¡]/.test(q.enunciado), `${q.id}: empieza en minúscula`).toBe(true);
        expect(/[.?!]$/.test(q.enunciado), `${q.id}: sin punto final`).toBe(true);
        expect(huecos, `${q.id}: huecos`).toBe(q.tipo === 'hueco' ? 1 : 0);
        expect(q.enunciado.includes('_'), q.id).toBe(q.tipo === 'hueco');
        // La respuesta no aparece escrita en el enunciado.
        const palabras = sinTildes(q.enunciado).split(/[^a-zñü]+/);
        expect(palabras.includes(sinTildes(q.correcta)), `${q.id}: la respuesta está en el enunciado`).toBe(false);
      }
    }
  });

  it('las notas de matiz son de una línea', () => {
    const conNota = BANCO.filter((q) => q.nota !== null);
    expect(conNota.length).toBeGreaterThanOrEqual(40);
    for (const q of conNota) {
      const nota = q.nota!;
      expect(nota, q.id).toBe(nota.trim());
      expect(nota.length, `${q.id}: nota larga`).toBeLessThanOrEqual(MAX_NOTA);
      expect(nota.length, q.id).toBeGreaterThanOrEqual(15);
      expect(/[.!]$/.test(nota), `${q.id}: nota sin punto`).toBe(true);
    }
  });

  it('enseña el hueco y lo rellena con la palabra exacta', () => {
    const q = preguntasDe(4, 'hueco')[0]!;
    expect(fraseConHueco(q.enunciado)).toBe('El médico le ______ reposo absoluto durante un mes.');
    expect(completarFrase(q.enunciado, q.correcta)).toBe('El médico le PRESCRIBIÓ reposo absoluto durante un mes.');
    for (const p of BANCO.filter((x) => x.tipo === 'hueco')) {
      expect(fraseConHueco(p.enunciado).includes(MARCA_HUECO + '___'), p.id).toBe(true);
      expect(completarFrase(p.enunciado, p.correcta).includes('_'), p.id).toBe(false);
    }
  });
});

describe('Palabra exacta · baraja', () => {
  it('la misma semilla reparte exactamente la misma partida', () => {
    for (const nivel of [1, 12, 30, 50]) {
      const p = nivelesPalabra(nivel);
      const a = new Baraja(new Azar(2024));
      const b = new Baraja(new Azar(2024));
      const c = new Baraja(new Azar(2025));
      const serieA: string[] = [];
      const serieB: string[] = [];
      const serieC: string[] = [];
      for (let i = 0; i < 30; i++) {
        serieA.push(clave(a.siguiente(p)));
        serieB.push(clave(b.siguiente(p)));
        serieC.push(clave(c.siguiente(p)));
      }
      expect(serieA).toEqual(serieB);
      expect(serieA).not.toEqual(serieC);
    }
  });

  it('cada ronda trae las cuatro opciones de su pregunta y señala la exacta', () => {
    const baraja = new Baraja(new Azar(7));
    for (let i = 0; i < 200; i++) {
      const r = baraja.siguiente(nivelesPalabra(1 + (i % 50)));
      expect(r.opciones).toHaveLength(4);
      expect(r.opciones.slice().sort()).toEqual([r.pregunta.correcta, ...r.pregunta.distractores].sort());
      expect(r.opciones[r.correcta]).toBe(r.pregunta.correcta);
    }
  });

  it('no repite pregunta dentro de una partida, ni en una muy larga', () => {
    for (const nivel of [1, 25, 50]) {
      const baraja = new Baraja(new Azar(nivel * 31));
      const p = nivelesPalabra(nivel);
      const vistas = new Set<string>();
      for (let i = 0; i < 150; i++) vistas.add(baraja.siguiente(p).pregunta.id);
      expect(vistas.size).toBe(150);
      expect(baraja.repartidas).toBe(150);
    }
    // Aunque se agote un cubo entero (aquí, los antónimos cotidianos), sigue sin repetir y
    // mantiene el tipo pedido tirando de los tramos vecinos.
    const baraja = new Baraja(new Azar(3));
    const vistas = new Set<string>();
    const total = BANCO.filter((q) => q.tipo === 'ant').length;
    for (let i = 0; i < total; i++) {
      const r = baraja.siguiente(nivelesPalabra(1), { tramo: 1, tipo: 'ant' });
      expect(r.pregunta.tipo).toBe('ant');
      vistas.add(r.pregunta.id);
    }
    expect(vistas.size).toBe(total);
    // Y si se agota el tipo entero, da otra pregunta sin usar en vez de repetir.
    const otra = baraja.siguiente(nivelesPalabra(1), { tramo: 1, tipo: 'ant' });
    expect(vistas.has(otra.pregunta.id)).toBe(false);
  });

  it('reparte la palabra exacta por las cuatro posiciones, sin rachas largas', () => {
    const cuenta = [0, 0, 0, 0];
    let total = 0;
    for (let semilla = 1; semilla <= 60; semilla++) {
      const baraja = new Baraja(new Azar(semilla));
      const p = nivelesPalabra(1 + (semilla % 50));
      let previa = -1;
      let seguidas = 0;
      for (let i = 0; i < 40; i++) {
        const r = baraja.siguiente(p);
        cuenta[r.correcta]!++;
        total++;
        seguidas = r.correcta === previa ? seguidas + 1 : 1;
        previa = r.correcta;
        expect(seguidas).toBeLessThanOrEqual(2);
      }
    }
    for (const n of cuenta) {
      expect(n / total).toBeGreaterThan(0.21);
      expect(n / total).toBeLessThan(0.29);
    }
  });

  it('respeta las proporciones de tipos del nivel', () => {
    const p50 = nivelesPalabra(50);
    expect(tipoSegun(p50, 0)).toBe('ant');
    expect(tipoSegun(p50, 0.19)).toBe('ant');
    expect(tipoSegun(p50, 0.21)).toBe('sin');
    expect(tipoSegun(p50, 0.41)).toBe('hueco');
    expect(tipoSegun(p50, 0.76)).toBe('def');
    expect(tipoSegun(nivelesPalabra(1), 0)).toBe('hueco');
    expect(tipoSegun(nivelesPalabra(1), 0.31)).toBe('def');

    const contar = (nivel: number): Record<TipoPregunta, number> => {
      const cuenta: Record<TipoPregunta, number> = { def: 0, hueco: 0, sin: 0, ant: 0 };
      for (let semilla = 1; semilla <= 100; semilla++) {
        const baraja = new Baraja(new Azar(semilla * 7 + nivel));
        for (let i = 0; i < 20; i++) cuenta[baraja.siguiente(nivelesPalabra(nivel)).pregunta.tipo]++;
      }
      return cuenta;
    };
    const bajo = contar(1);
    expect(bajo.sin).toBe(0);
    expect(bajo.ant).toBe(0);
    expect(bajo.hueco / 2000).toBeGreaterThan(0.25);
    expect(bajo.hueco / 2000).toBeLessThan(0.35);
    const alto = contar(50);
    expect(alto.ant / 2000).toBeGreaterThan(0.16);
    expect(alto.ant / 2000).toBeLessThan(0.24);
    expect(alto.sin / 2000).toBeGreaterThan(0.16);
    expect(alto.sin / 2000).toBeLessThan(0.24);
    expect(alto.def / 2000).toBeGreaterThan(0.2);
  });

  it('el vocabulario sube de tramo con el nivel', () => {
    const tramos = (nivel: number): number[] => {
      const cuenta = [0, 0, 0, 0, 0];
      for (let semilla = 1; semilla <= 100; semilla++) {
        const baraja = new Baraja(new Azar(semilla * 13 + nivel));
        for (let i = 0; i < 12; i++) cuenta[baraja.siguiente(nivelesPalabra(nivel)).pregunta.tramo - 1]!++;
      }
      return cuenta.map((n) => n / 1200);
    };
    const n1 = tramos(1);
    expect(n1[0]).toBeGreaterThan(0.65);
    expect(n1[2]! + n1[3]! + n1[4]!).toBe(0);
    const n25 = tramos(25);
    expect(n25[2]).toBeGreaterThan(0.5);
    expect(n25[0]! + n25[4]!).toBe(0);
    const n50 = tramos(50);
    expect(n50[4]).toBeGreaterThan(0.65);
    expect(n50[0]! + n50[1]! + n50[2]!).toBe(0);
    // La dificultad media crece de forma sostenida.
    const media = (v: number[]): number => v.reduce((s, x, i) => s + x * (i + 1), 0);
    expect(media(tramos(13))).toBeGreaterThan(media(n1));
    expect(media(n25)).toBeGreaterThan(media(tramos(13)));
    expect(media(tramos(38))).toBeGreaterThan(media(n25));
    expect(media(n50)).toBeGreaterThan(media(tramos(38)));
  });

  it('puede forzar tipo y tramo (la práctica del tutorial)', () => {
    const baraja = new Baraja(new Azar(11));
    const p = nivelesPalabra(40);
    const a = baraja.siguiente(p, { tramo: 1, tipo: 'def' });
    const b = baraja.siguiente(p, { tramo: 1, tipo: 'hueco' });
    expect([a.pregunta.tramo, a.pregunta.tipo]).toEqual([1, 'def']);
    expect([b.pregunta.tramo, b.pregunta.tipo]).toEqual([1, 'hueco']);
  });

  it('con memoria, la partida siguiente no trae preguntas de la anterior', () => {
    const memoria = new MemoriaRecientes();
    const p = nivelesPalabra(20);
    const primera = new Baraja(new Azar(100), memoria);
    const vistas = new Set<string>();
    for (let i = 0; i < 15; i++) vistas.add(primera.siguiente(p).pregunta.id);
    // Misma semilla: sin memoria saldría la misma partida; con ella, ninguna repetida.
    const segunda = new Baraja(new Azar(100), memoria);
    for (let i = 0; i < 15; i++) expect(vistas.has(segunda.siguiente(p).pregunta.id)).toBe(false);
    const sinMemoria = new Baraja(new Azar(100));
    const repetidas = Array.from({ length: 15 }, () => sinMemoria.siguiente(p).pregunta.id).filter((id) => vistas.has(id));
    expect(repetidas).toHaveLength(15);
  });

  it('cuando todo un cubo se ha visto hace poco, sale la que lleva más tiempo sin salir', () => {
    const memoria = new MemoriaRecientes();
    const cubo = preguntasDe(2, 'ant');
    // Se ven todas, en orden; la primera es la más antigua.
    for (const q of cubo) memoria.anotar(q.indice);
    const baraja = new Baraja(new Azar(5), memoria);
    const r = baraja.siguiente(nivelesPalabra(10), { tramo: 2, tipo: 'ant' });
    expect(r.pregunta.id).toBe(cubo[0]!.id);
    // Al salir vuelve a ser la más reciente, y la siguiente es la segunda más antigua.
    const s = new Baraja(new Azar(6), memoria).siguiente(nivelesPalabra(10), { tramo: 2, tipo: 'ant' });
    expect(s.pregunta.id).toBe(cubo[1]!.id);
  });

  it('la memoria olvida lo más antiguo al llenarse', () => {
    const memoria = new MemoriaRecientes(3);
    memoria.anotar(1);
    memoria.anotar(2);
    memoria.anotar(3);
    memoria.anotar(1); // se refresca: ya no es la más antigua
    memoria.anotar(4);
    expect(memoria.tiene(2)).toBe(false);
    expect(memoria.tiene(1)).toBe(true);
    expect(memoria.tiene(3)).toBe(true);
    expect(memoria.tiene(4)).toBe(true);
    expect(memoria.vistaEn(4)).toBeGreaterThan(memoria.vistaEn(1));
    expect(memoria.vistaEn(2)).toBe(-1);
    memoria.olvidar();
    expect(memoria.tiene(1)).toBe(false);
  });
});
