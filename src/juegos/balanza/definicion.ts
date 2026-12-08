/**
 * Juego 19 · Balanza (razonamiento deductivo).
 *
 * Inferencia transitiva: varias balanzas comparan figuras entre sí y hay que deducir cuál
 * pesa más (o menos) de todas. Ninguna balanza lo dice por sí sola: la respuesta sale de
 * encadenar lo que dicen entre todas («si el círculo pesa más que el cuadrado y el cuadrado
 * más que el triángulo…»).
 *
 * Curva de dificultad (50 niveles):
 *  - 1-8: tres figuras y dos balanzas, comparaciones de una figura contra otra;
 *  - 9-38: cuatro figuras y tres balanzas; desde el 13 también se pregunta por la que MENOS
 *    pesa; desde el 17 hay platillos con dos figuras (hay que razonar con sumas) y desde el 21
 *    aparecen balanzas equilibradas (●● = ■);
 *  - 39-50: cinco figuras y cuatro balanzas;
 *  - el plazo por puzle baja de 20 s a 10 s.
 *
 * Cada puzle se construye de modo que la respuesta sea deducible y única: de cada figura que
 * no es la respuesta hay una balanza que demuestra que no puede serlo. Además se comprueba
 * por fuerza bruta (todas las asignaciones de pesos compatibles con lo que se ve) y se
 * descartan los puzles que una sola balanza ya resolvería.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { segundos } from '../../nucleo/formato';

export interface ParamsBalanza {
  /** Figuras distintas en juego. */
  figuras: number;
  /** Balanzas que se muestran. */
  balanzas: number;
  /** Probabilidad de que una balanza lleve dos figuras en un platillo. */
  compuestas: number;
  /** Probabilidad de que una balanza con dos figuras esté equilibrada. */
  igualdades: number;
  /** Probabilidad de que se pregunte por la figura que menos pesa. */
  menos: number;
  /** Plazo para responder (ms). */
  limite: number;
}

export function nivelesBalanza(n: number): ParamsBalanza {
  return {
    figuras: n < 9 ? 3 : n < 39 ? 4 : 5,
    balanzas: n < 9 ? 2 : n < 39 ? 3 : 4,
    compuestas: n < 17 ? 0 : Math.round(escalar(n, 17, 50, 0.35, 0.75) * 100) / 100,
    igualdades: n < 21 ? 0 : Math.round(escalar(n, 21, 50, 0.2, 0.5) * 100) / 100,
    menos: n < 13 ? 0 : Math.round(escalar(n, 13, 50, 0.25, 0.5) * 100) / 100,
    limite: Math.round(escalar(n, 1, 50, 20000, 10000) / 100) * 100,
  };
}

// ───────────────────────────── Puzles ─────────────────────────────

export type Pregunta = 'mas' | 'menos';

/** Una balanza: qué figuras hay en cada platillo y hacia dónde se inclina. */
export interface Pesada {
  /** Figuras (índices) del platillo izquierdo y del derecho: una o dos en cada uno. */
  izquierda: number[];
  derecha: number[];
  /** 1: pesa más el platillo izquierdo; −1: pesa más el derecho; 0: equilibrada. */
  relacion: -1 | 0 | 1;
}

export interface PuzleBalanza {
  figuras: number;
  /** Pesos ocultos con los que se ha construido (solo para comprobar). */
  pesos: number[];
  pesadas: Pesada[];
  pregunta: Pregunta;
  /** Índice de la figura correcta. */
  respuesta: number;
}

/** Peso máximo que prueba el comprobador (los pesos ocultos nunca lo superan). */
function topeDe(figuras: number): number {
  return figuras >= 5 ? 8 : 10;
}

function suma(pesos: readonly number[], figuras: readonly number[]): number {
  let s = 0;
  for (const f of figuras) s += pesos[f]!;
  return s;
}

function comparar(a: number, b: number): -1 | 0 | 1 {
  return a > b ? 1 : a < b ? -1 : 0;
}

/**
 * Comprobador por fuerza bruta: prueba TODAS las asignaciones de pesos enteros (de 1 a
 * `tope`) y se queda con las compatibles con las balanzas. Devuelve la figura que es la más
 * pesada (o la más ligera) en todas ellas, sin empates; null si no hay una respuesta única.
 */
export function resolverBalanza(
  figuras: number,
  pesadas: readonly Pesada[],
  pregunta: Pregunta,
  tope: number = topeDe(figuras),
): number | null {
  const w = new Array<number>(figuras).fill(1);
  let respuesta = -1;
  for (;;) {
    let compatible = true;
    for (const p of pesadas) {
      if (comparar(suma(w, p.izquierda), suma(w, p.derecha)) !== p.relacion) {
        compatible = false;
        break;
      }
    }
    if (compatible) {
      let extremo = w[0]!;
      let quien = 0;
      let cuantos = 1;
      for (let i = 1; i < figuras; i++) {
        const v = w[i]!;
        if (pregunta === 'mas' ? v > extremo : v < extremo) {
          extremo = v;
          quien = i;
          cuantos = 1;
        } else if (v === extremo) {
          cuantos++;
        }
      }
      if (cuantos > 1) return null;
      if (respuesta === -1) respuesta = quien;
      else if (respuesta !== quien) return null;
    }
    // Siguiente asignación (como un cuentakilómetros).
    let k = 0;
    while (k < figuras) {
      if (w[k]! < tope) {
        w[k] = w[k]! + 1;
        break;
      }
      w[k] = 1;
      k++;
    }
    if (k === figuras) break;
  }
  return respuesta >= 0 ? respuesta : null;
}

/**
 * Figuras de las que una balanza demuestra, por sí sola, que no pueden ser la respuesta:
 * para «más», las que quedan por debajo de otra; para «menos», las que quedan por encima.
 */
export function descartadas(p: Pesada, pregunta: Pregunta): number[] {
  const ligero = p.relacion === 1 ? p.derecha : p.izquierda;
  const pesado = p.relacion === 1 ? p.izquierda : p.derecha;
  if (ligero.length === 1 && pesado.length === 1) {
    if (p.relacion === 0) return [];
    return pregunta === 'mas' ? [ligero[0]!] : [pesado[0]!];
  }
  // Dos figuras que juntas pesan lo mismo o menos que una sola: cada una pesa menos que ella.
  for (const [par, sola, parNoPesaMas] of [
    [p.izquierda, p.derecha, p.relacion <= 0],
    [p.derecha, p.izquierda, p.relacion >= 0],
  ] as const) {
    if (par.length === 2 && sola.length === 1 && parNoPesaMas) {
      return pregunta === 'mas' ? Array.from(new Set(par)) : [sola[0]!];
    }
  }
  return [];
}

function clavePesada(p: Pesada): string {
  const a = p.izquierda.slice().sort().join(',');
  const b = p.derecha.slice().sort().join(',');
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function pesada(pesos: readonly number[], izquierda: number[], derecha: number[]): Pesada {
  return { izquierda, derecha, relacion: comparar(suma(pesos, izquierda), suma(pesos, derecha)) };
}

/** Una figura contra otra: demuestra que `x` no es la respuesta. */
function pruebaSimple(azar: Azar, pesos: readonly number[], x: number, pregunta: Pregunta): Pesada {
  const rivales: number[] = [];
  for (let i = 0; i < pesos.length; i++) {
    if (pregunta === 'mas' ? pesos[i]! > pesos[x]! : pesos[i]! < pesos[x]!) rivales.push(i);
  }
  // Lo habitual es compararla con la inmediatamente superior (o inferior): así sale una cadena.
  rivales.sort((a, b) => Math.abs(pesos[a]! - pesos[x]!) - Math.abs(pesos[b]! - pesos[x]!));
  const rival = azar.probabilidad(0.65) ? rivales[0]! : azar.elegir(rivales);
  return pesada(pesos, [x], [rival]);
}

/** Dos figuras contra una: demuestra que `x` no es la respuesta (o null si no hay forma). */
function pruebaCompuesta(
  azar: Azar,
  pesos: readonly number[],
  x: number,
  pregunta: Pregunta,
  pIgual: number,
): Pesada | null {
  const iguales: Pesada[] = [];
  const desiguales: Pesada[] = [];
  const n = pesos.length;
  const anotar = (par: number[], sola: number): void => {
    const total = pesos[par[0]!]! + pesos[par[1]!]!;
    if (total > pesos[sola]!) return;
    (total === pesos[sola]! ? iguales : desiguales).push(pesada(pesos, par, [sola]));
  };
  if (pregunta === 'mas') {
    // x + y ≤ z  ⇒  x pesa menos que z.
    for (let y = 0; y < n; y++) {
      for (let z = 0; z < n; z++) {
        if (z !== x && z !== y) anotar([x, y], z);
      }
    }
  } else {
    // y + v ≤ x  ⇒  x pesa más que y (y que v).
    for (let y = 0; y < n; y++) {
      for (let v = y; v < n; v++) {
        if (y !== x && v !== x) anotar([y, v], x);
      }
    }
  }
  if (iguales.length > 0 && (desiguales.length === 0 || azar.probabilidad(pIgual))) return azar.elegir(iguales);
  if (desiguales.length > 0) return azar.elegir(desiguales);
  return null;
}

/** Una balanza cierta que añade información sin decidir nada por sí sola. */
function pistaExtra(azar: Azar, pesos: readonly number[], compuestas: number): Pesada {
  const n = pesos.length;
  const [a, b, c] = azar.indices(n, 3) as [number, number, number];
  if (azar.probabilidad(compuestas)) {
    // Dos contra una o dos contra dos, según haya figuras.
    if (n >= 4 && azar.probabilidad(0.4)) {
      const [p, q, r, s] = azar.indices(n, 4) as [number, number, number, number];
      return pesada(pesos, [p, q], [r, s]);
    }
    return pesada(pesos, [a, azar.probabilidad(0.3) ? a : b], [c]);
  }
  return pesada(pesos, [a], [b]);
}

function intentar(azar: Azar, p: ParamsBalanza): PuzleBalanza | null {
  const k = p.figuras;
  const pregunta: Pregunta = azar.probabilidad(p.menos) ? 'menos' : 'mas';
  // Pesos ocultos distintos, dentro de lo que explora el comprobador.
  const disponibles: number[] = [];
  for (let v = 1; v <= topeDe(k) - (k >= 5 ? 0 : 1); v++) disponibles.push(v);
  const pesos = azar.muestra(disponibles, k);
  let respuesta = 0;
  for (let i = 1; i < k; i++) {
    if (pregunta === 'mas' ? pesos[i]! > pesos[respuesta]! : pesos[i]! < pesos[respuesta]!) respuesta = i;
  }

  // 1) De cada figura que no es la respuesta, una balanza que la descarte.
  const pendientes = new Set<number>();
  for (let i = 0; i < k; i++) if (i !== respuesta) pendientes.add(i);
  const pesadas: Pesada[] = [];
  const claves = new Set<string>();
  const orden = azar.barajar(Array.from(pendientes));
  for (const x of orden) {
    if (!pendientes.has(x)) continue;
    let nueva: Pesada | null = null;
    if (azar.probabilidad(p.compuestas)) nueva = pruebaCompuesta(azar, pesos, x, pregunta, p.igualdades);
    if (!nueva) nueva = pruebaSimple(azar, pesos, x, pregunta);
    const clave = clavePesada(nueva);
    if (claves.has(clave)) return null;
    claves.add(clave);
    pesadas.push(nueva);
    for (const d of descartadas(nueva, pregunta)) pendientes.delete(d);
    if (pesadas.length > p.balanzas) return null;
  }
  if (pendientes.size > 0) return null;

  // 2) Hasta completar el número de balanzas, pistas adicionales (ciertas, no repetidas).
  let vueltas = 0;
  while (pesadas.length < p.balanzas) {
    if (++vueltas > 30) return null;
    const extra = pistaExtra(azar, pesos, p.compuestas);
    const clave = clavePesada(extra);
    // Una figura no se compara consigo misma ni se repite una balanza.
    if (claves.has(clave) || extra.izquierda.join() === extra.derecha.join()) continue;
    claves.add(clave);
    pesadas.push(extra);
  }

  // 3) Comprobaciones: respuesta única, y que ninguna balanza la dé ella sola.
  if (resolverBalanza(k, pesadas, pregunta) !== respuesta) return null;
  if (pesadas.length > 1) {
    for (const una of pesadas) {
      if (resolverBalanza(k, [una], pregunta) === respuesta) return null;
    }
  }

  // Orden y lado de cada balanza, al azar.
  azar.barajar(pesadas);
  for (const una of pesadas) {
    if (azar.probabilidad(0.5)) {
      const izquierda = una.izquierda;
      una.izquierda = una.derecha;
      una.derecha = izquierda;
      una.relacion = (una.relacion === 0 ? 0 : -una.relacion) as -1 | 0 | 1;
    }
  }
  return { figuras: k, pesos, pesadas, pregunta, respuesta };
}

/** Puzle de reserva, siempre válido: una cadena de comparaciones simples. */
function cadena(azar: Azar, p: ParamsBalanza): PuzleBalanza {
  const k = p.figuras;
  const pesos = azar.barajar(Array.from({ length: k }, (_, i) => i + 1));
  const pregunta: Pregunta = azar.probabilidad(p.menos) ? 'menos' : 'mas';
  const orden = Array.from({ length: k }, (_, i) => i).sort((a, b) => pesos[a]! - pesos[b]!);
  const pesadas: Pesada[] = [];
  for (let i = 0; i + 1 < k; i++) {
    const ligera = orden[i]!;
    const pesadaFigura = orden[i + 1]!;
    pesadas.push(
      azar.probabilidad(0.5)
        ? { izquierda: [ligera], derecha: [pesadaFigura], relacion: -1 }
        : { izquierda: [pesadaFigura], derecha: [ligera], relacion: 1 },
    );
  }
  azar.barajar(pesadas);
  return { figuras: k, pesos, pesadas, pregunta, respuesta: pregunta === 'mas' ? orden[k - 1]! : orden[0]! };
}

/** Genera un puzle con respuesta única para los parámetros de un nivel. */
export function generarBalanza(azar: Azar, p: ParamsBalanza): PuzleBalanza {
  for (let intento = 0; intento < 40; intento++) {
    const puzle = intentar(azar, p);
    if (puzle) return puzle;
  }
  return cadena(azar, p);
}

// ───────────────────────────── Definición ─────────────────────────────

export const balanza: GameDefinition<ParamsBalanza> = {
  id: 'balanza',
  numero: 19,
  nombre: 'Balanza',
  categoria: 'razonamiento',
  area: 'razonamiento',
  lema: 'Deduce qué figura pesa más a partir de las balanzas.',
  descripcion:
    'Varias balanzas comparan unas figuras con otras. Míralas todas y deduce cuál es la figura que más pesa (o la que menos, si es lo que se pregunta).',
  entrena:
    'Razonamiento deductivo: encadenar varias comparaciones para llegar a una conclusión que ninguna da por sí sola.',
  base: 'Problemas de inferencia transitiva (series de tres términos) con balanzas.',
  instrucciones: [
    'El platillo que baja es el que más pesa.',
    'Combina lo que dicen todas las balanzas.',
    'Elige la figura por la que se pregunta: la que más pesa o la que menos.',
  ],
  controles: { tactil: 'Toca la figura', teclado: 'Teclas 1 a 5' },
  duracion: 90,
  adaptacion: 'ensayo',
  pasoEscalera: 1.2,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 45, premio: 7, castigo: 6 },
  ensayosZen: 10,
  aciertosTutorial: 2,
  niveles: nivelesBalanza,
  columnas: [
    { titulo: 'Figuras', valor: (p) => `${p.figuras} figuras` },
    { titulo: 'Balanzas', valor: (p) => `${p.balanzas} balanzas` },
    {
      titulo: 'Tipo',
      valor: (p) => (p.compuestas === 0 ? 'Una contra una' : p.igualdades === 0 ? 'Con sumas' : 'Sumas e igualdades'),
    },
    { titulo: 'Pregunta', valor: (p) => (p.menos === 0 ? 'La que más pesa' : 'Más o menos') },
    { titulo: 'Plazo', valor: (p) => segundos(p.limite, 0) },
  ],
  metricas: [
    {
      clave: 'trMedio',
      titulo: 'Tiempo por balanza resuelta',
      formato: (v) => segundos(v, 1),
      ayuda: 'Lo que tardas, de media, en dar con la respuesta correcta.',
      menorEsMejor: true,
    },
  ],
  cargar: () => import('./juego'),
};
