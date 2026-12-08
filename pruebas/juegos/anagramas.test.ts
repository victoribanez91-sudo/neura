/**
 * Anagramas: la curva de niveles, el tratamiento de las letras (tildes y Ñ), el desordenado
 * de la bandeja y, sobre todo, el diccionario: qué palabras salen y qué respuestas valen.
 */
import { describe, expect, it } from 'vitest';
import {
  MAX_LETRAS,
  MIN_LETRAS,
  TRAMOS,
  anagramas,
  claveDe,
  desordenar,
  esLetra,
  nivelesAnagramas,
  normalizar,
  ordenar,
  pesoDePalabra,
  pesosDeTramo,
  pistasMaximas,
} from '../../src/juegos/anagramas/definicion';
import {
  conjugar,
  declinar,
  elegirObjetivo,
  esProhibida,
  esSolucion,
  esVetada,
  formaEscrita,
  listaDeObjetivos,
  objetivos,
  soluciones,
  todasLasFormas,
} from '../../src/juegos/anagramas/diccionario';
import { OTRAS_EXTRA, VERBOS_EXTRA } from '../../src/juegos/anagramas/extras';
import { OBJETIVOS, OTRAS, VETADAS } from '../../src/juegos/anagramas/palabras';
import { IRREGULARES, VERBOS } from '../../src/juegos/anagramas/verbos';
import { resumenNivel } from '../../src/motor/tipos';
import { INFO_CATEGORIA } from '../../src/nucleo/areas';
import { Azar } from '../../src/nucleo/azar';

/** Todas las formas válidas (se calcula una sola vez: son más de cien mil). */
let formas: Set<string> | null = null;
function validas(): Set<string> {
  if (!formas) formas = todasLasFormas();
  return formas;
}

function formasDe(verbo: string): Set<string> {
  const salida = new Set<string>();
  conjugar(verbo, (f) => salida.add(f));
  return salida;
}

describe('Anagramas · definición', () => {
  it('cumple lo que el catálogo exige a todos los juegos', () => {
    const j = anagramas;
    expect(j.id).toBe('anagramas');
    expect(j.numero).toBe(23);
    expect(INFO_CATEGORIA[j.categoria].areas).toContain(j.area);
    for (const texto of [j.lema, j.descripcion, j.entrena, j.base, j.controles.tactil, j.controles.teclado]) {
      expect(texto.trim().length).toBeGreaterThan(3);
    }
    expect(j.instrucciones.length).toBeGreaterThanOrEqual(2);
    expect(j.instrucciones.length).toBeLessThanOrEqual(4);
    expect(j.duracion).toBeGreaterThanOrEqual(60);
    expect(j.duracion).toBeLessThanOrEqual(120);
    expect(j.ensayosZen).toBeGreaterThan(0);
    expect(j.contrarreloj.inicio).toBeGreaterThanOrEqual(20);
    const textos = [j.lema, j.descripcion, j.entrena, j.base, ...j.instrucciones].join(' ').toLowerCase();
    for (const prohibida of ['coeficiente', ' ci ', 'cura', 'previene', 'demencia', 'alzheimer', 'más inteligente', 'garantiza']) {
      expect(textos.includes(prohibida)).toBe(false);
    }
    let iguales = 0;
    for (let n = 1; n <= 50; n++) {
      for (const valor of Object.values(j.niveles(n))) {
        if (typeof valor === 'number') {
          expect(Number.isFinite(valor)).toBe(true);
          expect(valor).toBeGreaterThanOrEqual(0);
        }
      }
      expect(resumenNivel(j, n).length).toBeGreaterThan(0);
      if (n > 1) {
        iguales = JSON.stringify(j.niveles(n)) === JSON.stringify(j.niveles(n - 1)) ? iguales + 1 : 0;
        expect(iguales).toBeLessThan(3);
      }
    }
  });

  it('la curva alarga las palabras y, dentro de cada longitud, solo se endurece', () => {
    expect(nivelesAnagramas(1)).toEqual({ letras: 4, rareza: 0, plazo: 18000, inicial: true });
    expect(nivelesAnagramas(50)).toEqual({ letras: 10, rareza: 1, plazo: 36000, inicial: false });
    let previo = nivelesAnagramas(1);
    for (let n = 2; n <= 50; n++) {
      const p = nivelesAnagramas(n);
      expect(p.letras).toBeGreaterThanOrEqual(previo.letras);
      expect(p.letras - previo.letras).toBeLessThanOrEqual(1);
      expect(p.rareza).toBeGreaterThanOrEqual(0);
      expect(p.rareza).toBeLessThanOrEqual(1);
      expect(p.plazo).toBeGreaterThanOrEqual(10000);
      if (p.letras === previo.letras) {
        expect(p.rareza).toBeGreaterThan(previo.rareza);
        expect(p.plazo).toBeLessThanOrEqual(previo.plazo);
        // La letra de apoyo solo está al principio de cada banda: una vez quitada, no vuelve.
        if (!previo.inicial) expect(p.inicial).toBe(false);
      } else {
        // Banda nueva: palabras más largas, vocabulario cotidiano otra vez y letra de apoyo.
        expect(p.rareza).toBe(0);
        expect(p.inicial).toBe(true);
        expect(p.plazo).toBeGreaterThan(previo.plazo);
      }
      previo = p;
    }
    expect(nivelesAnagramas(6).letras).toBe(4);
    expect(nivelesAnagramas(7).letras).toBe(5);
    expect(nivelesAnagramas(15).letras).toBe(6);
    expect(nivelesAnagramas(23).letras).toBe(7);
    expect(nivelesAnagramas(31).letras).toBe(8);
    expect(nivelesAnagramas(38).letras).toBe(9);
    expect(nivelesAnagramas(45).letras).toBe(10);
  });

  it('normaliza tildes y diéresis, y respeta la Ñ', () => {
    expect(normalizar('Canción')).toBe('cancion');
    expect(normalizar('PINGÜINO')).toBe('pinguino');
    expect(normalizar('Ñandú')).toBe('ñandu');
    expect(normalizar('áéíóúü')).toBe('aeiouu');
    // La Ñ no es una N: «año» y «ano» son letras distintas.
    expect(claveDe(normalizar('año'))).not.toBe(claveDe('ano'));
    expect(claveDe('roma')).toBe(claveDe('amor'));
    expect(claveDe('ramo')).toBe('amor');
    expect(esLetra('ñ')).toBe(true);
    expect(esLetra('a')).toBe(true);
    expect(esLetra('á')).toBe(false);
    expect(esLetra('7')).toBe(false);
    expect(esLetra('ab')).toBe(false);
  });

  it('reparte los tramos de vocabulario según la rareza', () => {
    expect(pesosDeTramo(0)).toEqual([1, 0, 0]);
    expect(pesosDeTramo(0.5)).toEqual([0, 1, 0]);
    expect(pesosDeTramo(1)).toEqual([0, 0, 1]);
    const medio = pesosDeTramo(0.25);
    expect(medio[0]).toBeCloseTo(0.5, 6);
    expect(medio[1]).toBeCloseTo(0.5, 6);
    expect(medio[2]).toBe(0);
    expect(pesosDeTramo(-3)).toEqual([1, 0, 0]);
    expect(pesosDeTramo(9)).toEqual([0, 0, 1]);
  });

  it('las palabras largas puntúan más y las pistas dejan siempre letras por colocar', () => {
    expect(pesoDePalabra(5)).toBe(1);
    expect(pesoDePalabra(10)).toBeGreaterThan(pesoDePalabra(4));
    for (let letras = MIN_LETRAS; letras <= MAX_LETRAS; letras++) {
      for (const conInicial of [false, true]) {
        const pistas = pistasMaximas(letras, conInicial);
        expect(pistas).toBeGreaterThanOrEqual(1);
        // Quedan al menos dos letras que hay que poner a mano.
        expect(letras - pistas - (conInicial ? 1 : 0)).toBeGreaterThanOrEqual(2);
      }
    }
    expect(pistasMaximas(4, true)).toBe(1);
    expect(pistasMaximas(6, false)).toBe(2);
    expect(pistasMaximas(10, false)).toBe(4);
  });
});

describe('Anagramas · bandeja desordenada', () => {
  it('devuelve una permutación y nunca deja la palabra tal cual', () => {
    const azar = new Azar(11);
    for (const letras of ['gato', 'cancion', 'murcielago', 'papa', 'casa', 'ñoño']) {
      for (let i = 0; i < 60; i++) {
        const orden = desordenar(azar, letras, () => false);
        expect(orden.slice().sort((a, b) => a - b)).toEqual(letras.split('').map((_, k) => k));
        const texto = ordenar(letras, orden);
        expect(texto).not.toBe(letras);
        expect(claveDe(texto)).toBe(claveDe(letras));
      }
    }
  });

  it('respeta lo prohibido y es reproducible con la misma semilla', () => {
    const prohibidas = new Set(['roma', 'mora', 'ramo', 'armo', 'maro', 'omar']);
    const azar = new Azar(5);
    for (let i = 0; i < 200; i++) {
      const texto = ordenar('amor', desordenar(azar, 'amor', (t) => prohibidas.has(t)));
      expect(texto).not.toBe('amor');
      expect(prohibidas.has(texto)).toBe(false);
    }
    const a = new Azar(77);
    const b = new Azar(77);
    for (let i = 0; i < 20; i++) {
      expect(desordenar(a, 'biblioteca', () => false)).toEqual(desordenar(b, 'biblioteca', () => false));
    }
  });

  it('prefiere los desórdenes que no dejan letras en su sitio', () => {
    const azar = new Azar(3);
    let enSuSitio = 0;
    for (let i = 0; i < 100; i++) {
      const texto = ordenar('planeta', desordenar(azar, 'planeta', () => false));
      for (let k = 0; k < texto.length; k++) if (texto.charAt(k) === 'planeta'.charAt(k)) enSuSitio++;
    }
    // Al azar quedaría una letra en su sitio por palabra, más o menos: aquí, casi ninguna.
    expect(enSuSitio).toBeLessThan(20);
  });
});

describe('Anagramas · verbos', () => {
  it('conjuga los regulares de las tres conjugaciones (sin tildes)', () => {
    const cantar = formasDe('cantar');
    for (const f of ['canto', 'cantas', 'cantamos', 'cante', 'cantaba', 'cantare', 'cantaria', 'cantando', 'cantado', 'cantad', 'cantaron']) {
      expect(cantar.has(f)).toBe(true);
    }
    const comer = formasDe('comer');
    for (const f of ['como', 'comes', 'comemos', 'comi', 'comio', 'comieron', 'comia', 'coma', 'comiendo', 'comido', 'comed', 'comeria']) {
      expect(comer.has(f)).toBe(true);
    }
    const vivir = formasDe('vivir');
    for (const f of ['vivo', 'vives', 'vivimos', 'vivis', 'vivi', 'vivio', 'vivieron', 'viva', 'viviendo', 'vivido', 'vivid', 'vivire']) {
      expect(vivir.has(f)).toBe(true);
    }
  });

  it('aplica los cambios de ortografía y de raíz', () => {
    expect(formasDe('sacar').has('saque')).toBe(true);
    expect(formasDe('pagar').has('pague')).toBe(true);
    expect(formasDe('cazar').has('cace')).toBe(true);
    expect(formasDe('vencer').has('venzo')).toBe(true);
    expect(formasDe('conocer').has('conozco')).toBe(true);
    expect(formasDe('coger').has('cojo')).toBe(true);
    expect(formasDe('dirigir').has('dirija')).toBe(true);
    expect(formasDe('seguir:i').has('sigo')).toBe(true);
    expect(formasDe('seguir:i').has('siguio')).toBe(true);
    expect(formasDe('leer').has('leyo')).toBe(true);
    expect(formasDe('leer').has('leyendo')).toBe(true);
    expect(formasDe('construir').has('construyo')).toBe(true);
    expect(formasDe('construir').has('construyeron')).toBe(true);
    expect(formasDe('conducir').has('conduzco')).toBe(true);
    expect(formasDe('conducir').has('condujo')).toBe(true);
    expect(formasDe('pensar:ie').has('pienso')).toBe(true);
    expect(formasDe('empezar:ie').has('empiece')).toBe(true);
    expect(formasDe('contar:ue').has('cuentan')).toBe(true);
    expect(formasDe('jugar:ue').has('juegue')).toBe(true);
    expect(formasDe('volver:ue').has('vuelvo')).toBe(true);
    expect(formasDe('dormir:ue').has('durmiendo')).toBe(true);
    expect(formasDe('sentir:ie').has('sintio')).toBe(true);
    expect(formasDe('pedir:i').has('pidieron')).toBe(true);
    expect(formasDe('reír:i').has('rieron')).toBe(true);
    expect(formasDe('reñir:i').has('riñendo')).toBe(true);
  });

  it('admite el infinitivo y el imperativo con pronombre', () => {
    expect(formasDe('mirar').has('mirarte')).toBe(true);
    expect(formasDe('mirar').has('mirame')).toBe(true);
    expect(formasDe('comer').has('comelo')).toBe(true);
    expect(formasDe('contar:ue').has('cuentame')).toBe(true);
    expect(validas().has('darte')).toBe(true);
    expect(validas().has('verlo')).toBe(true);
  });

  it('incluye los irregulares y sus compuestos', () => {
    const v = validas();
    for (const f of ['tuve', 'hizo', 'dijo', 'puso', 'supo', 'quiso', 'vino', 'cupo', 'trajo', 'cayo', 'oyeron', 'fueron', 'estuvo', 'anduvo', 'huele']) {
      expect(v.has(f)).toBe(true);
    }
    for (const f of ['compuso', 'obtuvo', 'deshizo', 'satisfecho', 'preveo', 'distrajo', 'predijo', 'sobresale', 'recayo', 'equivale']) {
      expect(v.has(f)).toBe(true);
    }
  });

  it('no repite verbos ni mezcla irregulares con los que se conjugan por código', () => {
    const vistos = new Set<string>();
    for (const grupo of VERBOS) {
      for (const entrada of grupo.split(/\s+/)) {
        if (!entrada) continue;
        const infinitivo = normalizar(entrada.split(':')[0]!);
        expect(infinitivo).toMatch(/(ar|er|ir)$/);
        expect(vistos.has(infinitivo)).toBe(false);
        vistos.add(infinitivo);
        const cambio = entrada.split(':')[1];
        if (cambio !== undefined) expect(['ie', 'ue', 'i']).toContain(cambio);
      }
    }
    for (const [tramo, formasIrregular] of IRREGULARES) {
      const infinitivo = formasIrregular.trim().split(/\s+/)[0]!;
      expect(vistos.has(infinitivo)).toBe(false);
      expect(tramo).toBeGreaterThanOrEqual(0);
      expect(tramo).toBeLessThanOrEqual(TRAMOS);
    }
  });
});

describe('Anagramas · palabras objetivo', () => {
  it('están bien formadas y no se repiten (ni entre tramos)', () => {
    const vistas = new Set<string>();
    for (const { escrita, tramo } of listaDeObjetivos()) {
      expect(escrita).toMatch(/^[a-zñáéíóúü]+$/);
      expect(tramo).toBeGreaterThanOrEqual(1);
      expect(tramo).toBeLessThanOrEqual(TRAMOS);
      const n = normalizar(escrita);
      expect(n).toMatch(/^[a-zñ]+$/);
      expect(vistas.has(n)).toBe(false);
      vistas.add(n);
    }
    // Suficientes para no repetirse en semanas.
    expect(vistas.size).toBeGreaterThan(5000);
  });

  it('no llevan más de una tilde ni tildes en las acabadas en -ion sin ella', () => {
    for (const { escrita } of listaDeObjetivos()) {
      const tildes = escrita.split('').filter((c) => 'áéíóú'.includes(c)).length;
      expect(tildes).toBeLessThanOrEqual(1);
      // «cancion», «region», «mision»… siempre llevan tilde.
      if (/[csxgn]ion$/.test(escrita)) throw new Error(`Falta la tilde en «${escrita}»`);
    }
  });

  it('hay bastantes de cada longitud y de cada tramo', () => {
    let total = 0;
    for (let letras = MIN_LETRAS; letras <= MAX_LETRAS; letras++) {
      for (let tramo = 1; tramo <= TRAMOS; tramo++) {
        const lista = objetivos(letras, tramo);
        expect(lista.length).toBeGreaterThanOrEqual(80);
        for (const palabra of lista) expect(normalizar(palabra).length).toBe(letras);
        total += lista.length;
      }
    }
    expect(total).toBeGreaterThan(5000);
    expect(objetivos(3, 1)).toHaveLength(0);
    expect(objetivos(11, 1)).toHaveLength(0);
  });

  it('ninguna es malsonante', () => {
    const vetadas = new Set(VETADAS.split(/\s+/).filter(Boolean).map(normalizar));
    for (const { escrita } of listaDeObjetivos()) expect(vetadas.has(normalizar(escrita))).toBe(false);
    expect(esVetada('cabron')).toBe(true);
    expect(esVetada('carbon')).toBe(false);
  });

  it('las listas de palabras no tienen repetidos internos', () => {
    const objetivosVistos = new Set<string>();
    for (const tramo of OBJETIVOS) {
      for (const palabra of tramo.split(/\s+/)) {
        if (!palabra) continue;
        expect(objetivosVistos.has(palabra)).toBe(false);
        objetivosVistos.add(palabra);
      }
    }
    const otras = new Set<string>();
    for (const palabra of OTRAS.split(/\s+/)) {
      if (!palabra) continue;
      expect(palabra).toMatch(/^[a-zñáéíóúü]+$/);
      expect(otras.has(palabra)).toBe(false);
      otras.add(palabra);
    }
  });
});

describe('Anagramas · respuestas válidas', () => {
  it('toda palabra objetivo es solución de sí misma', () => {
    for (const { escrita } of listaDeObjetivos()) {
      const n = normalizar(escrita);
      if (n.length < MIN_LETRAS || n.length > MAX_LETRAS) continue;
      expect(esSolucion(escrita, n)).toBe(true);
      expect(soluciones(escrita)).toContain(n);
    }
  });

  it('acepta los anagramas que también son palabras', () => {
    for (const otra of ['roma', 'mora', 'ramo', 'armo']) expect(esSolucion('amor', otra)).toBe(true);
    for (const otra of ['caso', 'cosa', 'asco', 'caos', 'ocas', 'saco']) expect(esSolucion('saco', otra)).toBe(true);
    for (const otra of ['toga', 'gota']) expect(esSolucion('gato', otra)).toBe(true);
    for (const otra of ['parto', 'tropa', 'optar', 'topar', 'potra']) expect(esSolucion('trapo', otra)).toBe(true);
    expect(esSolucion('carne', 'nacer')).toBe(true);
    expect(esSolucion('tarde', 'darte')).toBe(true);
    expect(esSolucion('loro', 'olor')).toBe(true);
    expect(esSolucion('color', 'cloro')).toBe(true);
    expect(esSolucion('penal', 'panel')).toBe(true);
    expect(esSolucion('prima', 'impar')).toBe(true);
    // Con tilde en el objetivo: se compara sin ella.
    expect(esSolucion('canción', 'cancion')).toBe(true);
    expect(esSolucion('ratón', 'notar')).toBe(true);
  });

  it('rechaza lo que no es una palabra o no usa las mismas letras', () => {
    expect(esSolucion('amor', 'omra')).toBe(false);
    expect(esSolucion('amor', 'amo')).toBe(false);
    expect(esSolucion('amor', 'amar')).toBe(false);
    expect(esSolucion('gato', 'tgoa')).toBe(false);
    expect(esSolucion('canción', 'noiccan')).toBe(false);
    // «año» no vale por «ano»: la Ñ es otra letra.
    expect(esSolucion('moño', 'mono')).toBe(false);
  });

  it('genera plurales y femeninos', () => {
    const v = validas();
    for (const f of ['casas', 'canciones', 'lapices', 'paises', 'meses', 'relojes', 'reyes', 'rubies', 'altas', 'altos', 'francesa', 'campeona', 'trabajadora']) {
      expect(v.has(f)).toBe(true);
    }
    // «lunes» y «crisis» no cambian en plural.
    expect(v.has('luneses')).toBe(false);
    expect(v.has('crisises')).toBe(false);
  });

  it('sabe cómo se escribe una palabra y no enseña las malsonantes', () => {
    expect(formaEscrita('cancion')).toBe('canción');
    expect(formaEscrita('arbol')).toBe('árbol');
    expect(formaEscrita('xyzzy')).toBeNull();
    // Se aceptan si alguien las escribe, pero la bandeja no las forma.
    expect(esSolucion('carbón', 'cabron')).toBe(true);
    expect(esProhibida('carbón', 'cabron')).toBe(true);
    expect(esProhibida('carbón', 'carbon')).toBe(true);
    expect(esProhibida('carbón', 'nobrac')).toBe(false);
  });

  it('la bandeja de salida nunca muestra una palabra válida', () => {
    const azar = new Azar(2026);
    let probadas = 0;
    for (const { escrita } of listaDeObjetivos()) {
      const n = normalizar(escrita);
      if (n.length < MIN_LETRAS || n.length > MAX_LETRAS) continue;
      const texto = ordenar(n, desordenar(azar, n, (t) => esProhibida(escrita, t)));
      expect(esProhibida(escrita, texto)).toBe(false);
      expect(claveDe(texto)).toBe(claveDe(n));
      // Y también cuando la primera letra sale ya colocada.
      const resto = n.slice(1);
      const restoDesordenado = ordenar(resto, desordenar(azar, resto, (t) => esProhibida(escrita, n.charAt(0) + t)));
      if (new Set(resto.split('')).size > 1) expect(n.charAt(0) + restoDesordenado).not.toBe(n);
      probadas++;
    }
    expect(probadas).toBeGreaterThan(5000);
  });
});

describe('Anagramas · ampliación del diccionario', () => {
  const trozos = (texto: string): string[] => texto.split(/\s+/).filter(Boolean);
  const extras = trozos(OTRAS_EXTRA);
  const verbosExtra = trozos(VERBOS_EXTRA);

  it('da por buenas respuestas que no salen como objetivo', () => {
    expect(esSolucion('granito', 'ingrato')).toBe(true);
    expect(esSolucion('enfriar', 'refinar')).toBe(true);
    expect(esSolucion('relato', 'alerto')).toBe(true);
    expect(esSolucion('reptil', 'triple')).toBe(true);
    expect(esSolucion('locura', 'ocular')).toBe(true);
    expect(esSolucion('nómada', 'monada')).toBe(true);
    expect(esSolucion('interés', 'inertes')).toBe(true);
    expect(esSolucion('armonía', 'aminora')).toBe(true);
    // Y sabe escribirlas con su tilde al enseñarlas.
    expect(formaEscrita('romani')).toBe('romaní');
    // Lo que no es una palabra sigue sin valer.
    expect(esSolucion('cartel', 'clarte')).toBe(false);
    expect(esSolucion('resta', 'aster')).toBe(false);
  });

  it('está bien formada y no repite lo que ya había', () => {
    const propias = new Set([...OBJETIVOS.flatMap(trozos), ...trozos(OTRAS), ...trozos(VETADAS)].map(normalizar));
    const vistas = new Set<string>();
    for (const palabra of extras) {
      expect(palabra).toMatch(/^[a-zñáéíóúü]{3,10}$/);
      const n = normalizar(palabra);
      expect(propias.has(n)).toBe(false);
      expect(vistas.has(n)).toBe(false);
      vistas.add(n);
    }
    const verbosPropios = new Set(VERBOS.flatMap(trozos).map((v) => normalizar(v.split(':')[0]!)));
    for (const [, formasIrregular] of IRREGULARES) verbosPropios.add(formasIrregular.trim().split(/\s+/)[0]!);
    const infinitivos = new Set<string>();
    for (const entrada of verbosExtra) {
      expect(entrada).toMatch(/^[a-zñáéíóúü]+(ar|er|ir|ír)(:(ie|ue|i))?$/);
      const infinitivo = normalizar(entrada.split(':')[0]!);
      expect(verbosPropios.has(infinitivo)).toBe(false);
      expect(infinitivos.has(infinitivo)).toBe(false);
      infinitivos.add(infinitivo);
    }
    expect(extras.length).toBeGreaterThan(300);
    expect(verbosExtra.length).toBeGreaterThan(500);
  });

  it('solo guarda lo que sirve: cada entrada comparte letras con alguna palabra objetivo', () => {
    const claves = new Set<string>();
    for (const { escrita } of listaDeObjetivos()) claves.add(claveDe(normalizar(escrita)));
    const sirve = (generar: (emitir: (forma: string) => void) => void): boolean => {
      let util = false;
      generar((forma) => {
        if (!util && forma.length >= MIN_LETRAS && forma.length <= MAX_LETRAS && claves.has(claveDe(forma))) util = true;
      });
      return util;
    };
    for (const palabra of extras) {
      if (!sirve((emitir) => declinar(palabra, emitir))) throw new Error(`«${palabra}» no aporta ninguna respuesta`);
    }
    for (const verbo of verbosExtra) {
      if (!sirve((emitir) => conjugar(verbo, emitir))) throw new Error(`«${verbo}» no aporta ninguna respuesta`);
    }
  });

  it('casi la mitad de las palabras objetivo admiten otra respuesta', () => {
    let conAlternativa = 0;
    let total = 0;
    for (const { escrita } of listaDeObjetivos()) {
      total++;
      if (soluciones(escrita).length > 1) conAlternativa++;
    }
    expect(conAlternativa / total).toBeGreaterThan(0.4);
    // La ampliación añade formas, no las quita.
    expect(validas().size).toBeGreaterThan(todasLasFormas(false).size + 20000);
  });
});

describe('Anagramas · elección de palabras', () => {
  it('respeta la longitud y el tramo que pide el nivel', () => {
    const azar = new Azar(9);
    for (let letras = MIN_LETRAS; letras <= MAX_LETRAS; letras++) {
      const cotidianas = new Set(objetivos(letras, 1));
      const raras = new Set(objetivos(letras, 3));
      for (let i = 0; i < 25; i++) {
        const facil = elegirObjetivo(azar, letras, 0, new Set());
        expect(normalizar(facil).length).toBe(letras);
        expect(cotidianas.has(facil)).toBe(true);
        const dificil = elegirObjetivo(azar, letras, 1, new Set());
        expect(raras.has(dificil)).toBe(true);
      }
    }
  });

  it('es reproducible con la misma semilla', () => {
    const a = new Azar(123);
    const b = new Azar(123);
    const usadasA = new Set<string>();
    const usadasB = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const pa = elegirObjetivo(a, 6, 0.4, usadasA);
      const pb = elegirObjetivo(b, 6, 0.4, usadasB);
      expect(pa).toBe(pb);
      usadasA.add(claveDe(normalizar(pa)));
      usadasB.add(claveDe(normalizar(pb)));
    }
  });

  it('no repite palabra (ni letras) dentro de una partida', () => {
    const azar = new Azar(31);
    const usadas = new Set<string>();
    for (let i = 0; i < 80; i++) {
      const palabra = elegirObjetivo(azar, 4, 0.2, usadas);
      const clave = claveDe(normalizar(palabra));
      expect(usadas.has(clave)).toBe(false);
      usadas.add(clave);
    }
    // Tras AMOR no sale ROMA: comparten letras.
    const tras = new Set([claveDe('amor')]);
    for (let i = 0; i < 300; i++) expect(claveDe(normalizar(elegirObjetivo(azar, 4, 0, tras)))).not.toBe(claveDe('amor'));
  });

  it('sigue dando palabras aunque se agote un tramo', () => {
    const azar = new Azar(4);
    const usadas = new Set<string>();
    for (const palabra of objetivos(10, 1)) usadas.add(claveDe(normalizar(palabra)));
    const palabra = elegirObjetivo(azar, 10, 0, usadas);
    expect(normalizar(palabra).length).toBe(10);
    expect(usadas.has(claveDe(normalizar(palabra)))).toBe(false);
  });
});
