/**
 * Animaciones por interpolación («tweens») sin reservar memoria en el bucle de juego: los
 * huecos se reutilizan. Cada hueco anima UNA propiedad de un objeto.
 */

export type Curva = (t: number) => number;

export const lineal: Curva = (t) => t;
/** Empieza despacio. */
export const entrada: Curva = (t) => t * t * t;
/** Frena al llegar (la curva por defecto). */
export const salida: Curva = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
/** Suave en los dos extremos. */
export const suave: Curva = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Se pasa un poco y vuelve: sensación de muelle. */
export const rebote: Curva = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
/** Muelle con varias oscilaciones. */
export const elastica: Curva = (t) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return Math.pow(2, -10 * t) * Math.sin(((t * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;
};
/** Frenada muy marcada. */
export const expo: Curva = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** Lo mínimo que debe tener un objeto para animar posición, escala, giro y opacidad. */
export interface Animable {
  x: number;
  y: number;
  alpha: number;
  rotation: number;
  scale: { x: number; y: number };
}

export interface Destino {
  x?: number;
  y?: number;
  alpha?: number;
  rot?: number;
  /** Escala uniforme. */
  escala?: number;
  escalaX?: number;
  escalaY?: number;
}

export interface OpcionesAnimacion {
  curva?: Curva;
  /** Segundos de espera antes de empezar. */
  retardo?: number;
  alTerminar?: () => void;
}

const P_X = 0;
const P_Y = 1;
const P_ALPHA = 2;
const P_ROT = 3;
const P_ESCALA = 4;
const P_ESCALA_X = 5;
const P_ESCALA_Y = 6;
const P_LIBRE = 7;

interface Hueco {
  activo: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  obj: any;
  prop: number;
  clave: string;
  desde: number;
  hasta: number;
  t: number;
  dur: number;
  empezado: boolean;
  curva: Curva;
  fin: (() => void) | null;
}

function leer(h: Hueco): number {
  switch (h.prop) {
    case P_X:
      return h.obj.x;
    case P_Y:
      return h.obj.y;
    case P_ALPHA:
      return h.obj.alpha;
    case P_ROT:
      return h.obj.rotation;
    case P_ESCALA:
    case P_ESCALA_X:
      return h.obj.scale.x;
    case P_ESCALA_Y:
      return h.obj.scale.y;
    default:
      return h.obj[h.clave];
  }
}

function escribir(h: Hueco, v: number): void {
  switch (h.prop) {
    case P_X:
      h.obj.x = v;
      break;
    case P_Y:
      h.obj.y = v;
      break;
    case P_ALPHA:
      h.obj.alpha = v;
      break;
    case P_ROT:
      h.obj.rotation = v;
      break;
    case P_ESCALA:
      h.obj.scale.x = v;
      h.obj.scale.y = v;
      break;
    case P_ESCALA_X:
      h.obj.scale.x = v;
      break;
    case P_ESCALA_Y:
      h.obj.scale.y = v;
      break;
    default:
      h.obj[h.clave] = v;
  }
}

export class Animador {
  private huecos: Hueco[] = [];
  private activos = 0;

  /** Anima propiedades de un objeto de escena hasta `destino` en `dur` segundos. */
  a(obj: Animable, destino: Destino, dur: number, opciones?: OpcionesAnimacion): void {
    const curva = opciones?.curva ?? salida;
    const retardo = opciones?.retardo ?? 0;
    let fin = opciones?.alTerminar ?? null;
    // `alTerminar` se cuelga de una sola propiedad (la primera) para que se llame una vez.
    const poner = (prop: number, hasta: number | undefined): void => {
      if (hasta === undefined) return;
      this.poner(obj, prop, '', hasta, dur, retardo, curva, fin);
      fin = null;
    };
    poner(P_X, destino.x);
    poner(P_Y, destino.y);
    poner(P_ALPHA, destino.alpha);
    poner(P_ROT, destino.rot);
    poner(P_ESCALA, destino.escala);
    poner(P_ESCALA_X, destino.escalaX);
    poner(P_ESCALA_Y, destino.escalaY);
    if (fin) this.espera(dur + retardo, fin);
  }

  /** Anima una propiedad numérica cualquiera de un objeto. */
  valor<K extends string>(
    obj: Record<K, number>,
    clave: K,
    hasta: number,
    dur: number,
    opciones?: OpcionesAnimacion,
  ): void {
    this.poner(obj, P_LIBRE, clave, hasta, dur, opciones?.retardo ?? 0, opciones?.curva ?? salida, opciones?.alTerminar ?? null);
  }

  /** Llama a `fn` cuando pasen `segundos` (en el mismo reloj que las animaciones). */
  espera(segundos: number, fn: () => void): void {
    this.poner(null, P_LIBRE, '', 0, segundos, 0, lineal, fn);
  }

  /** Detiene las animaciones de un objeto (sin llamar a sus `alTerminar`). */
  parar(obj: object): void {
    for (const h of this.huecos) {
      if (h.activo && h.obj === obj) {
        h.activo = false;
        h.obj = null;
        h.fin = null;
        this.activos--;
      }
    }
  }

  private poner(
    obj: unknown,
    prop: number,
    clave: string,
    hasta: number,
    dur: number,
    retardo: number,
    curva: Curva,
    fin: (() => void) | null,
  ): void {
    let libre: Hueco | null = null;
    for (const h of this.huecos) {
      if (!h.activo) {
        if (!libre) libre = h;
        continue;
      }
      // Una animación nueva sobre la misma propiedad sustituye a la anterior.
      if (obj !== null && h.obj === obj && h.prop === prop && h.clave === clave) {
        h.activo = false;
        h.obj = null;
        h.fin = null;
        this.activos--;
        if (!libre) libre = h;
      }
    }
    if (!libre) {
      libre = {
        activo: false,
        obj: null,
        prop: 0,
        clave: '',
        desde: 0,
        hasta: 0,
        t: 0,
        dur: 0,
        empezado: false,
        curva: lineal,
        fin: null,
      };
      this.huecos.push(libre);
    }
    libre.activo = true;
    libre.obj = obj;
    libre.prop = prop;
    libre.clave = clave;
    libre.hasta = hasta;
    libre.t = -retardo;
    libre.dur = dur;
    libre.empezado = false;
    libre.curva = curva;
    libre.fin = fin;
    this.activos++;
    // Sin duración ni retardo: se aplica ya (y `alTerminar` se llama en el próximo paso).
    if (obj !== null && dur <= 0 && retardo <= 0) escribir(libre, hasta);
  }

  actualizar(dt: number): void {
    if (this.activos === 0) return;
    const n = this.huecos.length;
    for (let i = 0; i < n; i++) {
      const h = this.huecos[i]!;
      if (!h.activo) continue;
      // Objeto de escena destruido con una animación en marcha: se descarta sin más.
      if (h.obj !== null && h.obj.destroyed === true) {
        h.activo = false;
        h.obj = null;
        h.fin = null;
        this.activos--;
        continue;
      }
      h.t += dt;
      if (h.t < 0) continue;
      if (h.obj !== null) {
        if (!h.empezado) {
          h.empezado = true;
          h.desde = leer(h);
        }
        const k = h.dur <= 0 ? 1 : h.t >= h.dur ? 1 : h.t / h.dur;
        escribir(h, h.desde + (h.hasta - h.desde) * h.curva(k));
      }
      if (h.t >= h.dur) {
        const fin = h.fin;
        h.activo = false;
        h.obj = null;
        h.fin = null;
        this.activos--;
        if (fin) fin();
      }
    }
  }

  /** Cancela todo (al destruir la partida). */
  limpiar(): void {
    for (const h of this.huecos) {
      h.activo = false;
      h.obj = null;
      h.fin = null;
    }
    this.activos = 0;
  }
}
