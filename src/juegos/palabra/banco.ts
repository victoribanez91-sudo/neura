/**
 * Palabra exacta · Banco de preguntas y baraja.
 *
 * El banco es contenido original de Neura, publicado como CC0 (ver README). Está repartido
 * en cinco archivos, uno por tramo de vocabulario (`tramo1.ts` … `tramo5.ts`), y aquí se
 * reúne en una sola lista con su tramo y su tipo.
 *
 * La `Baraja` reparte las preguntas de una partida: sortea tipo y tramo según el nivel, no
 * repite pregunta dentro de la partida, evita las vistas hace poco en esta sesión de uso y
 * baraja las cuatro opciones. Todo el azar sale del generador con semilla de la partida.
 *
 * Código puro (sin PixiJS ni DOM): se prueba en Node.
 */
import type { Azar } from '../../nucleo/azar';
import { TIPOS, TRAMOS, pesosDeTramo, type ParamsPalabra, type TipoPregunta } from './definicion';
import * as tramo1 from './tramo1';
import * as tramo2 from './tramo2';
import * as tramo3 from './tramo3';
import * as tramo4 from './tramo4';
import * as tramo5 from './tramo5';

/** Fila tal como se escribe en los archivos de tramo. */
export type Fila = readonly [
  enunciado: string,
  correcta: string,
  distractor1: string,
  distractor2: string,
  distractor3: string,
  nota?: string,
];

/** Marca del hueco en las frases. */
export const MARCA_HUECO = '___';

export interface Pregunta {
  /** Posición en `BANCO`. */
  indice: number;
  /** Identificador legible y estable mientras no se reordene el banco: «3h12». */
  id: string;
  /** Tramo de vocabulario (1 = cotidiano … 5 = erudito). */
  tramo: number;
  tipo: TipoPregunta;
  /** Definición, frase con hueco (`___`) o, en sinónimos y antónimos, la palabra. */
  enunciado: string;
  correcta: string;
  distractores: readonly [string, string, string];
  /** Matiz de una línea que se enseña al fallar. */
  nota: string | null;
}

interface ArchivoTramo {
  DEFINICIONES: readonly Fila[];
  HUECOS: readonly Fila[];
  SINONIMOS: readonly Fila[];
  ANTONIMOS: readonly Fila[];
}

const ARCHIVOS: readonly ArchivoTramo[] = [tramo1, tramo2, tramo3, tramo4, tramo5];

const LISTA_DE_TIPO: Record<TipoPregunta, keyof ArchivoTramo> = {
  def: 'DEFINICIONES',
  hueco: 'HUECOS',
  sin: 'SINONIMOS',
  ant: 'ANTONIMOS',
};

const LETRA_DE_TIPO: Record<TipoPregunta, string> = { def: 'd', hueco: 'h', sin: 's', ant: 'a' };

function reunir(): Pregunta[] {
  const banco: Pregunta[] = [];
  ARCHIVOS.forEach((archivo, t) => {
    for (const tipo of TIPOS) {
      archivo[LISTA_DE_TIPO[tipo]].forEach((fila, i) => {
        banco.push({
          indice: banco.length,
          id: `${t + 1}${LETRA_DE_TIPO[tipo]}${i + 1}`,
          tramo: t + 1,
          tipo,
          enunciado: fila[0],
          correcta: fila[1],
          distractores: [fila[2], fila[3], fila[4]],
          nota: fila[5] ?? null,
        });
      });
    }
  });
  return banco;
}

/** Todas las preguntas. */
export const BANCO: readonly Pregunta[] = reunir();

/** Índices de `BANCO` por tramo y tipo: `CUBOS[tramo - 1][TIPOS.indexOf(tipo)]`. */
const CUBOS: number[][][] = [];
for (let t = 0; t < TRAMOS; t++) CUBOS.push(TIPOS.map(() => []));
for (const p of BANCO) CUBOS[p.tramo - 1]![TIPOS.indexOf(p.tipo)]!.push(p.indice);

/** Preguntas de un tramo y un tipo. */
export function preguntasDe(tramo: number, tipo: TipoPregunta): Pregunta[] {
  const cubo = CUBOS[tramo - 1]?.[TIPOS.indexOf(tipo)] ?? [];
  return cubo.map((i) => BANCO[i]!);
}

/** La frase tal como se enseña mientras se piensa: con un hueco bien visible. */
export function fraseConHueco(enunciado: string): string {
  return enunciado.replace(MARCA_HUECO, '______');
}

/** La frase ya completa, con la palabra exacta en mayúsculas para que destaque. */
export function completarFrase(enunciado: string, palabra: string): string {
  return enunciado.replace(MARCA_HUECO, palabra.toLocaleUpperCase('es'));
}

// ───────────────────────────── Memoria de lo visto ─────────────────────────────

/**
 * Recuerda las últimas preguntas vistas (en memoria, mientras la app siga abierta) para que
 * dos partidas seguidas no traigan las mismas.
 */
export class MemoriaRecientes {
  /** Pregunta → número de orden de la última vez que se vio (las más antiguas, primero). */
  private orden = new Map<number, number>();
  private contador = 0;

  constructor(private readonly capacidad = 240) {}

  /** ¿Se ha visto hace poco? */
  tiene(indice: number): boolean {
    return this.orden.has(indice);
  }

  /** Cuándo se vio por última vez (número de orden creciente); −1 si no se recuerda. */
  vistaEn(indice: number): number {
    return this.orden.get(indice) ?? -1;
  }

  anotar(indice: number): void {
    // Se quita y se vuelve a poner para que quede la última (el mapa conserva el orden).
    this.orden.delete(indice);
    this.orden.set(indice, this.contador++);
    while (this.orden.size > this.capacidad) {
      const masAntigua = this.orden.keys().next();
      if (masAntigua.done) break;
      this.orden.delete(masAntigua.value);
    }
  }

  olvidar(): void {
    this.orden.clear();
  }

  /** Lo recordado, de lo más antiguo a lo más reciente (para conservarlo entre un día y otro). */
  exportar(): number[] {
    return Array.from(this.orden.keys());
  }

  /** Recupera una lista guardada con `exportar` (se ignora lo que ya no exista en el banco). */
  importar(indices: readonly unknown[], total: number): void {
    for (const i of indices) {
      if (typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < total) this.anotar(i);
    }
  }
}

/** Memoria compartida por todas las partidas de esta sesión de uso. */
export const MEMORIA_SESION = new MemoriaRecientes();

// ───────────────────────────── Baraja ─────────────────────────────

/** Una pregunta lista para enseñar: con sus cuatro opciones ya barajadas. */
export interface Ronda {
  pregunta: Pregunta;
  opciones: string[];
  /** Posición (0-3) de la palabra exacta. */
  correcta: number;
}

export interface Forzado {
  tipo?: TipoPregunta;
  tramo?: number;
}

/** Tipo de pregunta según las proporciones del nivel (`r` entre 0 y 1). */
export function tipoSegun(p: ParamsPalabra, r: number): TipoPregunta {
  if (r < p.antonimos) return 'ant';
  if (r < p.antonimos + p.sinonimos) return 'sin';
  if (r < p.antonimos + p.sinonimos + p.huecos) return 'hueco';
  return 'def';
}

export class Baraja {
  private readonly usadas = new Set<number>();
  private ultimaPosicion = -1;
  private seguidas = 0;

  /**
   * @param azar     Generador con semilla de la partida.
   * @param memoria  Preguntas vistas hace poco, que se procura no repetir (null en los retos
   *                 con semilla fija, donde la partida debe ser idéntica para todo el mundo).
   */
  constructor(
    private readonly azar: Azar,
    private readonly memoria: MemoriaRecientes | null = null,
  ) {}

  /** Preguntas repartidas hasta ahora en esta partida. */
  get repartidas(): number {
    return this.usadas.size;
  }

  /** Siguiente pregunta para un nivel dado (o del tipo y tramo que se fuercen). */
  siguiente(p: ParamsPalabra, forzado: Forzado = {}): Ronda {
    const tipo = forzado.tipo ?? tipoSegun(p, this.azar.siguiente());
    const tramo = forzado.tramo ?? this.azar.ponderado(pesosDeTramo(p.tramo)) + 1;
    const pregunta = this.elegir(tramo, tipo);
    this.usadas.add(pregunta.indice);
    this.memoria?.anotar(pregunta.indice);

    const opciones = this.azar.barajar([pregunta.correcta, ...pregunta.distractores]);
    let correcta = opciones.indexOf(pregunta.correcta);
    // La palabra exacta no cae más de dos veces seguidas en el mismo sitio.
    if (correcta === this.ultimaPosicion && this.seguidas >= 2) {
      const otra = (correcta + this.azar.entero(1, opciones.length - 1)) % opciones.length;
      opciones[correcta] = opciones[otra]!;
      opciones[otra] = pregunta.correcta;
      correcta = otra;
    }
    this.seguidas = correcta === this.ultimaPosicion ? this.seguidas + 1 : 1;
    this.ultimaPosicion = correcta;
    return { pregunta, opciones, correcta };
  }

  /**
   * Elige una pregunta del tramo y tipo pedidos que no haya salido en esta partida,
   * prefiriendo las que no se han visto hace poco. Si el cubo se agota, busca en los tramos
   * vecinos y, en último extremo, en otros tipos.
   */
  private elegir(tramo: number, tipo: TipoPregunta): Pregunta {
    const t = TIPOS.indexOf(tipo);
    // Tramos por cercanía al pedido: el propio, luego ±1, ±2…
    for (let d = 0; d < TRAMOS; d++) {
      for (const candidato of d === 0 ? [tramo] : [tramo - d, tramo + d]) {
        const cubo = CUBOS[candidato - 1]?.[t];
        if (!cubo) continue;
        const elegida = this.elegirEn(cubo);
        if (elegida !== null) return BANCO[elegida]!;
      }
    }
    // El tipo entero está agotado (partidas larguísimas): cualquier otra sin usar.
    const libres: number[] = [];
    for (const q of BANCO) if (!this.usadas.has(q.indice)) libres.push(q.indice);
    if (libres.length > 0) return BANCO[this.azar.elegir(libres)]!;
    // Se ha visto el banco entero en una sola partida: se empieza de nuevo.
    this.usadas.clear();
    return BANCO[this.azar.entero(0, BANCO.length - 1)]!;
  }

  private elegirEn(cubo: readonly number[]): number | null {
    const frescas: number[] = [];
    const vistas: number[] = [];
    for (const i of cubo) {
      if (this.usadas.has(i)) continue;
      if (this.memoria && this.memoria.tiene(i)) vistas.push(i);
      else frescas.push(i);
    }
    if (frescas.length > 0) return this.azar.elegir(frescas);
    if (vistas.length === 0) return null;
    // Todas se han visto hace poco: la que lleva más tiempo sin salir.
    const memoria = this.memoria!;
    let mejor = vistas[0]!;
    for (const i of vistas) if (memoria.vistaEn(i) < memoria.vistaEn(mejor)) mejor = i;
    return mejor;
  }
}
