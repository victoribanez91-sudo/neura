/**
 * Contrato común entre el motor y los 24 juegos.
 *
 * Cada juego es un módulo independiente con dos archivos:
 *  - `definicion.ts`: la `GameDefinition` (metadatos, área, tabla de 50 niveles, sonido por
 *    defecto…). Es código puro, sin PixiJS: se puede probar en Node y se carga al arrancar.
 *  - `juego.ts`: la clase que implementa `Juego` (`init`, `update`, `render`, `onInput`,
 *    `getResult`). Se descarga solo al jugar (`definicion.cargar()`).
 *
 * El motor (src/motor/partida.ts) se ocupa de todo lo demás: bucle, reloj, entrada con marca
 * de tiempo, escalera adaptativa, puntuación, sonido, efectos, tutorial, pausa y resultado.
 */
import type { Container } from 'pixi.js';
import type { SonidoPorDefecto } from '../audio/catalogo';
import type { NombreEfecto, OpcionesEfecto, Tonalidad } from '../audio/efectos';
import type { NotaProgramada } from '../audio/tipos';
import type { RegistroPartida } from '../datos/esquema';
import type { Azar } from '../nucleo/azar';
import type { AreaId, CategoriaId, Dificultad, ModoJuego, TipoEntrada, Variante } from '../nucleo/tipos';
import type { Animador } from './animacion';
import type { Efectos } from './efectos';
import type { Texturas } from './escenario';
import type { Kit } from './kit';
import type { Marcador } from './marcador';

// ───────────────────────────── Entrada ─────────────────────────────

export type TipoEvento = 'abajo' | 'mueve' | 'arriba' | 'tecla' | 'suelta';

/**
 * Un evento de entrada ya normalizado. Los objetos se reutilizan: no los guardes, copia lo
 * que necesites.
 */
export interface Entrada {
  tipo: TipoEvento;
  /** Instante del evento (ms, reloj de `performance.now()`): viene del propio evento del sistema. */
  t: number;
  /** Posición en unidades del tablero (solo eventos de puntero). */
  x: number;
  y: number;
  /** Identificador del puntero (para multitáctil). */
  puntero: number;
  entrada: TipoEntrada;
  /** `event.code` (tecla física): 'ArrowLeft', 'Space', 'KeyA'… Vacío en eventos de puntero. */
  codigo: string;
  /** Carácter en mayúsculas ('A', 'Ñ', '7'…) o vacío. */
  caracter: string;
  /** Botón del kit que hay bajo el puntero o que tiene asignada la tecla (su `id`). */
  zona: string | null;
  /** Repetición automática por mantener la tecla pulsada. */
  repetida: boolean;
}

// ───────────────────────────── Definición ─────────────────────────────

/** Una columna de la tabla de niveles (para el selector y para docs/dificultad.md). */
export interface ColumnaNivel<P> {
  titulo: string;
  valor(p: P): string;
}

export interface ReglasContrarreloj {
  /** Segundos con los que se empieza. */
  inicio: number;
  /** Segundos que suma cada acierto. */
  premio: number;
  /** Segundos que resta cada fallo. */
  castigo: number;
}

/** Cómo se enseña una métrica propia del juego (las de `ResultadoJuego.extra`). */
export interface MetricaJuego {
  /** Clave dentro de `extra`. */
  clave: string;
  titulo: string;
  formato(valor: number): string;
  /** Qué significa, en una línea. */
  ayuda?: string;
  /** Verdadero si un valor más bajo es mejor (tiempos, errores). */
  menorEsMejor?: boolean;
}

/** Resultado propio de un juego (lo común lo calcula el motor). */
export interface ResultadoJuego {
  /** Métricas propias: amplitud máxima, error medio en ms, coste de cambio… */
  extra?: Record<string, number>;
  /** 0..1; solo si el juego no mide la velocidad con «tiempo de respuesta / límite». */
  velocidad?: number;
}

/** Lo que implementa cada juego. */
export interface Juego {
  /** Construye la escena. No debe mostrar estímulos todavía: programa el primero con `despues`. */
  init(): void;
  /** Lógica de cada fotograma (`dt` en segundos, ya limitado). */
  update(dt: number): void;
  /** Sincroniza lo que se ve con el estado (una vez por fotograma, después de `update`). */
  render(): void;
  /** Respuesta del jugador. */
  onInput(e: Entrada): void;
  /** Métricas propias al terminar. */
  getResult(): ResultadoJuego;
  /** El tablero ha cambiado de tamaño o de orientación. */
  resize?(): void;
  /** Libera lo que no cuelgue de `ctx.raiz` (que el motor ya destruye). */
  destroy?(): void;
}

export interface ModuloJuego<P> {
  default: new (ctx: Contexto<P>) => Juego;
}

/** Interfaz común de todos los juegos. */
export interface GameDefinition<P> {
  /** Identificador estable (se guarda en las partidas): 'constelacion', 'flechas'… */
  id: string;
  /** Número de catálogo (1-24). */
  numero: number;
  nombre: string;
  categoria: CategoriaId;
  /** Área que mide (cuenta para el índice de esa área). */
  area: AreaId;
  /** Áreas que también ejercita (informativo). */
  otrasAreas?: readonly AreaId[];
  /** Una línea: qué hay que hacer. */
  lema: string;
  /** Cómo se juega, en dos o tres frases. */
  descripcion: string;
  /** Qué ejercita, sin promesas. */
  entrena: string;
  /** Tarea clásica en la que se basa. */
  base: string;
  /** Pasos del tutorial (frases cortas). */
  instrucciones: readonly string[];
  controles: { tactil: string; teclado: string };
  /** Duración en segundos de la variante clásica (60-120). */
  duracion: number;
  /** Juego de oído: por defecto suena sin música ni ambiente. */
  auditivo?: boolean;
  /** Sonido por defecto si no es el de su categoría. */
  sonido?: SonidoPorDefecto;
  /**
   * Cuándo se adapta la dificultad en modo adaptativo: tras cada ensayo (escalera) o de una
   * partida a la siguiente (cuando cambiar el nivel a media partida rompería la tarea).
   */
  adaptacion: 'ensayo' | 'partida';
  /**
   * Niveles que sube la escalera con cada acierto (por defecto 0,4; un fallo baja 4 veces
   * eso). Los juegos con pocos ensayos largos por partida usan un paso mayor para calibrar
   * igual de rápido que los de respuestas breves.
   */
  pasoEscalera?: number;
  /**
   * Nivel del que parte la escalera en la evaluación inicial, cuando el general (6) cae en un
   * mal sitio de la tabla de este juego.
   */
  nivelPrueba?: number;
  /** Qué pasa al agotarse el reloj: cortar en seco o dejar terminar el ensayo en curso. */
  alAgotar: 'cortar' | 'terminar-ensayo';
  contrarreloj: ReglasContrarreloj;
  /** Ensayos de una partida zen (sin reloj). */
  ensayosZen: number;
  /** Aciertos que pide la práctica guiada del tutorial (por defecto 3). */
  aciertosTutorial?: number;
  /** Tabla de niveles: parámetros del nivel 1 al 50. */
  niveles(nivel: number): P;
  /** Columnas con las que se describe un nivel. */
  columnas: readonly ColumnaNivel<P>[];
  /** Aclaración sobre la curva de niveles, cuando la tabla sola no la explica (documentación). */
  notaNiveles?: string;
  /** Métricas propias que se enseñan en el resultado y en las estadísticas. */
  metricas?: readonly MetricaJuego[];
  /** Carga perezosa del código del juego. */
  cargar(): Promise<ModuloJuego<P>>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type JuegoCualquiera = GameDefinition<any>;

/** Texto corto que resume un nivel: «5 estrellas · 0,7 s». */
export function resumenNivel<P>(def: GameDefinition<P>, nivel: number): string {
  const p = def.niveles(nivel);
  return def.columnas.map((c) => c.valor(p)).join(' · ');
}

// ───────────────────────────── Partida ─────────────────────────────

export interface OpcionesPartida {
  modo: ModoJuego;
  variante: Variante;
  /** Solo modo «fijo». */
  dificultad?: Dificultad;
  /** Modo «nivel»: el nivel elegido. En evaluación: nivel de salida. */
  nivel?: number;
  /** Ajuste del nivel de salida por periodización (p. ej. −2 en semana de descarga). */
  ajusteNivel?: number;
  /** Tope de la escalera (semana de descarga: no pasar del nivel habitual). */
  techo?: number;
  /** No tocar el nivel adaptativo guardado con esta partida. */
  conservarNivel?: boolean;
  /** Duración distinta de la del juego (la evaluación usa partidas más cortas). */
  duracion?: number;
  /** Semilla fija (retos semanales); si falta, una nueva. */
  semilla?: number;
  /** Sesión de entrenamiento a la que pertenece. */
  sesion?: string;
  /** Tutorial: 'auto' = solo la primera vez. */
  tutorial?: 'auto' | 'si' | 'no';
  /** Solo ver el tutorial (desde la ficha del juego): no se juega después. */
  soloTutorial?: boolean;
}

export type Fase =
  | 'cargando'
  | 'instrucciones'
  | 'practica'
  | 'cuenta'
  | 'jugando'
  | 'pausa'
  | 'final'
  | 'terminada'
  | 'error';

export interface ResultadoPartida {
  registro: RegistroPartida;
  opciones: OpcionesPartida;
}

// ───────────────────────────── Contexto ─────────────────────────────

/** Sonido al alcance de los juegos (todo pasa por el motor de audio). */
export interface SonidoJuego {
  readonly tonalidad: Tonalidad;
  /** Efecto inmediato. */
  efecto(nombre: NombreEfecto, opciones?: OpcionesEfecto): void;
  /** Posición estéreo (−1…1) de una coordenada x del tablero. */
  pan(x: number): number;
  /** Tono de «tecla» de la escala (secuencias): `indice` recorre la pentatónica. */
  tecla(indice: number, x?: number, volumen?: number): void;
  /** Notas a medida, ya. */
  notas(notas: NotaProgramada[]): void;
  /**
   * Estímulo auditivo con precisión de muestra. Devuelve el instante (ms, reloj de
   * `performance.now()`) en que suena de verdad, o null si el audio no está activo.
   */
  estimulo(notas: NotaProgramada[]): number | null;
  /** Cambio de color tímbrico de la música (cambios de regla). */
  color(): void;
}

/** Todo lo que el motor pone a disposición de un juego. */
export interface Contexto<P> {
  readonly definicion: GameDefinition<P>;
  /** Contenedor del juego. Unidades del tablero: el lado corto mide siempre 1000. */
  readonly raiz: Container;
  /** Generador con semilla: todo el azar del juego debe salir de aquí. */
  readonly azar: Azar;
  readonly modo: ModoJuego;
  readonly variante: Variante;
  /** Práctica guiada del tutorial: no puntúa; conviene dar pistas. */
  readonly practica: boolean;
  /** Modo daltónico: refuerza con formas y marcas todo lo que se distinga por color. */
  readonly daltonico: boolean;
  readonly movimientoReducido: boolean;
  /** El dispositivo es sobre todo táctil (no enseñar atajos de teclado). */
  readonly tactil: boolean;
  /** Color de identidad del área del juego. */
  readonly color: number;
  /** Multiplicador de los tiempos límite: 1 normal; mayor en zen y en la práctica. */
  readonly factorTiempo: number;

  // Geometría del tablero (cambia en `resize`).
  readonly ancho: number;
  readonly alto: number;
  readonly cx: number;
  readonly cy: number;
  /** Tablero más alto que ancho (iPhone en vertical). */
  readonly vertical: boolean;

  // Estado.
  /** Parámetros del nivel en vigor (se actualizan solos cuando la escalera cambia de nivel). */
  readonly params: P;
  /** Nivel entero en vigor (1-50). */
  readonly nivel: number;
  /** Segundos de juego transcurridos (sin pausas). */
  readonly t: number;
  /** Marca de tiempo del fotograma actual (ms, reloj de `performance.now()`). */
  readonly ahora: number;
  /** Segundos que quedan (Infinity en zen). */
  readonly restante: number;
  /**
   * El reloj (o el cupo de ensayos) se ha agotado: los juegos con `alAgotar:
   * 'terminar-ensayo'` deben acabar el ensayo en curso y llamar a `terminar()`.
   */
  readonly agotado: boolean;

  // Servicios.
  readonly marcador: Marcador;
  readonly sonido: SonidoJuego;
  readonly fx: Efectos;
  readonly ui: Kit;
  readonly anim: Animador;
  /** Texturas básicas (resplandor, disco, anillo, destello) para `Sprite`. */
  readonly texturas: Texturas;

  /** Ejecuta `fn` dentro de `segundos` de tiempo de juego. Devuelve un identificador. */
  despues(segundos: number, fn: () => void): number;
  cancelar(id: number): void;
  /**
   * Avisa de que el estímulo se pinta en el próximo fotograma: ese será el instante de
   * referencia de `tr()`.
   */
  marcarEstimulo(): void;
  /** Fija el instante de referencia a mano (estímulos sonoros: lo devuelve `sonido.estimulo`). */
  marcarEstimuloEn(ms: number): void;
  /** Milisegundos entre el estímulo y el evento. Negativo si aún no se había pintado. */
  tr(e: Entrada): number;
  /** Cartel breve sobre el tablero («Regla: COLOR»); null lo quita. */
  indicacion(texto: string | null): void;
  /**
   * Fin de ensayo: si la partida debe acabar, la termina; si no, ejecuta `fn` tras `retardo`
   * segundos. Es la forma recomendada de encadenar ensayos.
   */
  seguir(retardo: number, fn: () => void): void;
  /** Termina la partida ya (se llama sola al agotarse el reloj en los juegos «cortar»). */
  terminar(): void;
}
