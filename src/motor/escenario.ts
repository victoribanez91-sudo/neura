/**
 * Escenario: el lienzo de PixiJS, único para toda la app. Se crea la primera vez que se
 * juega y después se reutiliza (crear y destruir contextos WebGL en cada partida es lento y
 * los navegadores limitan cuántos puede haber).
 *
 * Nitidez de 390 px a 4K:
 *  - El lienzo se pinta a la densidad real de la pantalla (`devicePixelRatio`), con el tope
 *    que marque el ajuste «Calidad gráfica».
 *  - Todo lo que dibujan los juegos es vectorial y vive en «unidades del tablero»: el lado
 *    corto del tablero mide siempre 1000 unidades, sea un iPhone o un monitor 4K. El motor
 *    escala el contenedor del juego; los textos se rasterizan a la resolución final.
 *
 * Capas (de atrás adelante): fondo animado (píxeles) → mundo (unidades del tablero).
 */
import { Application, CanvasPool, Container, Sprite, Texture } from 'pixi.js';
import type { Calidad } from '../datos/esquema';
import { FONDO, mezclarColor } from './paleta';

/**
 * Corrección de un defecto de PixiJS 8: los textos se rasterizan en lienzos 2D que se
 * reutilizan, y al devolver uno a la reserva se limpia con la escala del último texto aún
 * puesta. Si esa escala es menor que 1 (ventanas pequeñas o pantallas de densidad 1, donde
 * el tablero se pinta reducido), queda sin limpiar una franja a la derecha y abajo, y el
 * siguiente texto que usa ese lienzo aparece con restos de letras viejas al final.
 * Aquí se quita la transformación antes de limpiar, de modo que se borra el lienzo entero.
 */
let limpiezaCorregida = false;
function corregirLimpiezaDeTextos(): void {
  if (limpiezaCorregida) return;
  limpiezaCorregida = true;
  const original = CanvasPool.returnCanvasAndContext.bind(CanvasPool);
  CanvasPool.returnCanvasAndContext = (lienzoYContexto) => {
    lienzoYContexto.context.resetTransform();
    original(lienzoYContexto);
  };
}

export interface Texturas {
  /** Resplandor suave (degradado radial). */
  brillo: Texture;
  /** Disco de borde suavizado. */
  disco: Texture;
  /** Anillo fino. */
  anillo: Texture;
  /** Destello de cuatro puntas. */
  chispa: Texture;
  /** Píxel blanco (rectángulos de color). */
  blanco: Texture;
}

/** Píxeles máximos del lienzo en calidad automática (un 4K completo). */
const PIXELES_AUTO = 3840 * 2160;

function lienzo(tam: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = tam;
  c.height = tam;
  const g = c.getContext('2d');
  if (!g) throw new Error('Este navegador no permite dibujar en un lienzo 2D.');
  return { c, g };
}

/** Texturas básicas, dibujadas por código (sin imágenes externas). */
function crearTexturas(): Texturas {
  // Resplandor: blanco que se desvanece hacia el borde con una caída suave.
  const a = lienzo(256);
  const grad = a.g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.72)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.3)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  a.g.fillStyle = grad;
  a.g.fillRect(0, 0, 256, 256);

  const b = lienzo(256);
  b.g.fillStyle = '#fff';
  b.g.beginPath();
  b.g.arc(128, 128, 124, 0, Math.PI * 2);
  b.g.fill();

  const c = lienzo(256);
  c.g.strokeStyle = '#fff';
  c.g.lineWidth = 7;
  c.g.beginPath();
  c.g.arc(128, 128, 120, 0, Math.PI * 2);
  c.g.stroke();

  // Destello: dos elipses cruzadas muy finas sobre un núcleo brillante.
  const d = lienzo(128);
  const nucleo = d.g.createRadialGradient(64, 64, 0, 64, 64, 64);
  nucleo.addColorStop(0, 'rgba(255,255,255,1)');
  nucleo.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  nucleo.addColorStop(1, 'rgba(255,255,255,0)');
  d.g.fillStyle = nucleo;
  d.g.fillRect(0, 0, 128, 128);
  d.g.fillStyle = '#fff';
  for (const giro of [0, Math.PI / 2]) {
    d.g.save();
    d.g.translate(64, 64);
    d.g.rotate(giro);
    d.g.beginPath();
    d.g.ellipse(0, 0, 62, 5, 0, 0, Math.PI * 2);
    d.g.fill();
    d.g.restore();
  }

  return {
    brillo: Texture.from(a.c),
    disco: Texture.from(b.c),
    anillo: Texture.from(c.c),
    chispa: Texture.from(d.c),
    blanco: Texture.WHITE,
  };
}

interface Mancha {
  s: Sprite;
  /** Fases y velocidades del vaivén. */
  fx: number;
  fy: number;
  vx: number;
  vy: number;
  /** Centro y amplitud, en fracción de la pantalla. */
  cx: number;
  cy: number;
  ax: number;
  ay: number;
  tam: number;
  alfa: number;
}

export class Escenario {
  private static instancia: Promise<Escenario> | null = null;
  private static suavizado = true;

  /** Devuelve el escenario (lo crea la primera vez o si cambia el suavizado de bordes). */
  static obtener(calidad: Calidad): Promise<Escenario> {
    const suavizado = calidad !== 'ahorro';
    if (Escenario.instancia && Escenario.suavizado !== suavizado) {
      const vieja = Escenario.instancia;
      Escenario.instancia = null;
      void vieja.then((e) => e.destruir()).catch(() => undefined);
    }
    if (!Escenario.instancia) {
      Escenario.suavizado = suavizado;
      Escenario.instancia = Escenario.crear(suavizado).catch((e) => {
        Escenario.instancia = null;
        throw e;
      });
    }
    return Escenario.instancia.then((e) => {
      e.ponerCalidad(calidad);
      return e;
    });
  }

  private static async crear(suavizado: boolean): Promise<Escenario> {
    // Los textos del tablero necesitan la fuente ya cargada para no rasterizarse con otra.
    try {
      await Promise.all(['400', '600', '700', '800'].map((p) => document.fonts.load(`${p} 32px "Inter Variable"`)));
    } catch {
      // Sin la fuente se usa la del sistema: el juego sigue funcionando.
    }
    corregirLimpiezaDeTextos();
    const app = new Application();
    await app.init({
      width: 16,
      height: 16,
      resolution: 1,
      autoDensity: true,
      antialias: suavizado,
      background: FONDO,
      preference: 'webgl',
      powerPreference: 'high-performance',
      autoStart: false,
      sharedTicker: false,
      hello: false,
      eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
    });
    return new Escenario(app);
  }

  readonly lienzo: HTMLCanvasElement;
  readonly fondo = new Container();
  readonly mundo = new Container();
  readonly texturas: Texturas;

  /** Tamaño del lienzo en píxeles CSS. */
  anchoPx = 1;
  altoPx = 1;
  /** Píxeles CSS por unidad del tablero. */
  escala = 1;
  /** Tamaño del tablero en unidades (el lado corto mide 1000). */
  ancho = 1000;
  alto = 1000;
  /** Densidad a la que se pinta el lienzo. */
  resolucion = 1;
  calidad: Calidad = 'auto';
  /** Multiplicador de partículas y adornos según la calidad. */
  factorEfectos = 1;
  /** Fondo en movimiento (se detiene con «reducir movimiento» y en ahorro). */
  fondoAnimado = true;

  /** Se llama cuando cambia el tamaño del tablero. */
  alRedimensionar: (() => void) | null = null;

  private origenX = 0;
  private origenY = 0;
  private contenedor: HTMLElement | null = null;
  private tablero: HTMLElement | null = null;
  private observador: ResizeObserver | null = null;
  private medirPendiente = false;
  private recorte = 1;
  private manchas: Mancha[] = [];
  private colorFondo = 0x4d8dff;
  private tiempoFondo = 0;
  private destruido = false;

  private constructor(private readonly app: Application) {
    this.lienzo = app.canvas;
    this.lienzo.className = 'lienzo-juego';
    this.texturas = crearTexturas();
    app.stage.eventMode = 'none';
    app.stage.addChild(this.fondo, this.mundo);
    this.crearFondo();
    window.addEventListener('resize', this.pedirMedida);
  }

  // ───────────────────────────── Montaje ─────────────────────────────

  /**
   * Coloca el lienzo dentro de `contenedor` (lo ocupa entero) y usa `tablero` como
   * rectángulo de juego: el motor nunca dibuja estímulos fuera de él, así quedan a salvo la
   * muesca, la barra superior y el indicador de inicio del iPhone.
   */
  montar(contenedor: HTMLElement, tablero: HTMLElement): void {
    this.desmontar();
    this.contenedor = contenedor;
    this.tablero = tablero;
    contenedor.prepend(this.lienzo);
    this.observador = new ResizeObserver(this.pedirMedida);
    this.observador.observe(contenedor);
    this.observador.observe(tablero);
    this.recorte = 1;
    this.medir();
  }

  desmontar(): void {
    this.observador?.disconnect();
    this.observador = null;
    this.lienzo.remove();
    this.contenedor = null;
    this.tablero = null;
    this.alRedimensionar = null;
    this.mundo.position.set(0, 0);
  }

  private pedirMedida = (): void => {
    this.medirPendiente = true;
  };

  /** Si ha cambiado el tamaño, lo aplica (se llama al principio de cada fotograma). */
  comprobarMedida(): void {
    if (!this.medirPendiente) return;
    this.medirPendiente = false;
    if (this.medir()) this.alRedimensionar?.();
  }

  /** Mide contenedor y tablero y ajusta lienzo, escala y resolución. Devuelve si algo cambió. */
  medir(): boolean {
    if (!this.contenedor || !this.tablero) return false;
    const rc = this.contenedor.getBoundingClientRect();
    const rt = this.tablero.getBoundingClientRect();
    const anchoPx = Math.max(1, Math.round(rc.width));
    const altoPx = Math.max(1, Math.round(rc.height));
    const wT = Math.max(1, rt.width);
    const hT = Math.max(1, rt.height);
    const escala = Math.min(wT, hT) / 1000;
    const resolucion = this.calcularResolucion(anchoPx, altoPx);
    const origenX = rt.left - rc.left;
    const origenY = rt.top - rc.top;
    const cambia =
      anchoPx !== this.anchoPx ||
      altoPx !== this.altoPx ||
      Math.abs(escala - this.escala) > 1e-6 ||
      Math.abs(resolucion - this.resolucion) > 1e-3 ||
      Math.abs(origenX - this.origenX) > 0.01 ||
      Math.abs(origenY - this.origenY) > 0.01 ||
      Math.abs(wT / escala - this.ancho) > 0.01 ||
      Math.abs(hT / escala - this.alto) > 0.01;
    if (!cambia) return false;
    this.anchoPx = anchoPx;
    this.altoPx = altoPx;
    this.escala = escala;
    this.resolucion = resolucion;
    this.origenX = origenX;
    this.origenY = origenY;
    this.ancho = wT / escala;
    this.alto = hT / escala;
    this.app.renderer.resize(anchoPx, altoPx, resolucion);
    this.mundo.scale.set(escala);
    this.mundo.position.set(origenX, origenY);
    this.colocarFondo();
    return true;
  }

  /** Resolución a la que deben rasterizarse los textos del tablero para verse nítidos. */
  get resolucionTexto(): number {
    return Math.max(0.5, this.escala * this.resolucion);
  }

  /** Coordenadas de pantalla (cliente) → unidades del tablero. */
  aUnidades = (clienteX: number, clienteY: number, salida: { x: number; y: number }): void => {
    const r = this.lienzo.getBoundingClientRect();
    salida.x = (clienteX - r.left - this.origenX) / this.escala;
    salida.y = (clienteY - r.top - this.origenY) / this.escala;
  };

  /** Desplaza el mundo (sacudida), en unidades del tablero. */
  desplazar(dx: number, dy: number): void {
    this.mundo.position.set(this.origenX + dx * this.escala, this.origenY + dy * this.escala);
  }

  // ───────────────────────────── Calidad ─────────────────────────────

  ponerCalidad(calidad: Calidad): void {
    this.calidad = calidad;
    this.factorEfectos = calidad === 'ahorro' ? 0.4 : calidad === 'ultra' ? 1.5 : 1;
    this.recorte = 1;
    this.medirPendiente = true;
  }

  private calcularResolucion(anchoPx: number, altoPx: number): number {
    const dpr = Math.min(4, Math.max(1, window.devicePixelRatio || 1));
    let r: number;
    switch (this.calidad) {
      case 'ahorro':
        r = Math.min(dpr, 1.5);
        break;
      case 'alta':
        r = Math.min(dpr, 2);
        break;
      case 'ultra':
        r = dpr;
        break;
      default: {
        r = Math.min(dpr, 3);
        const pixeles = anchoPx * altoPx * r * r;
        if (pixeles > PIXELES_AUTO) r = Math.sqrt(PIXELES_AUTO / (anchoPx * altoPx));
        r *= this.recorte;
      }
    }
    return Math.max(0.75, Math.round(r * 100) / 100);
  }

  /**
   * Calidad automática: si el equipo no llega a un ritmo fluido, baja un escalón la densidad
   * del lienzo. Devuelve si ha podido bajar.
   */
  bajarResolucion(): boolean {
    if (this.calidad !== 'auto' || this.recorte <= 0.55) return false;
    this.recorte *= 0.8;
    this.medirPendiente = true;
    return true;
  }

  // ───────────────────────────── Fondo ─────────────────────────────

  private crearFondo(): void {
    // Cuatro manchas de luz muy tenues que se mueven despacio: profundidad sin distraer.
    const semillas = [
      { cx: 0.22, cy: 0.2, ax: 0.14, ay: 0.1, tam: 1.25, alfa: 0.2 },
      { cx: 0.82, cy: 0.3, ax: 0.12, ay: 0.14, tam: 1.05, alfa: 0.13 },
      { cx: 0.3, cy: 0.88, ax: 0.16, ay: 0.08, tam: 1.15, alfa: 0.12 },
      { cx: 0.75, cy: 0.8, ax: 0.1, ay: 0.12, tam: 0.95, alfa: 0.16 },
    ];
    semillas.forEach((d, i) => {
      const s = new Sprite(this.texturas.brillo);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      this.fondo.addChild(s);
      this.manchas.push({
        s,
        fx: i * 1.7,
        fy: i * 2.3 + 1,
        vx: 0.05 + i * 0.013,
        vy: 0.043 + i * 0.011,
        ...d,
      });
    });
    this.tintarFondo();
  }

  /** Tiñe el fondo con el color del área del juego. */
  ponerColorFondo(color: number): void {
    this.colorFondo = color;
    this.tintarFondo();
  }

  private tintarFondo(): void {
    const c = this.colorFondo;
    const tonos = [c, mezclarColor(c, 0x3b5bdb, 0.65), mezclarColor(c, 0x7048e8, 0.6), mezclarColor(c, 0x0b7285, 0.5)];
    this.manchas.forEach((m, i) => {
      m.s.tint = tonos[i % tonos.length]!;
    });
  }

  private colocarFondo(): void {
    this.actualizarFondo(0, 0);
  }

  /** Mueve el fondo. `energia` (0..1) es el nivel del sonido: las manchas respiran con él. */
  actualizarFondo(dt: number, energia: number): void {
    if (this.fondoAnimado) this.tiempoFondo += dt;
    const t = this.tiempoFondo;
    const w = this.anchoPx;
    const h = this.altoPx;
    const base = Math.max(w, h);
    for (const m of this.manchas) {
      const x = (m.cx + Math.sin(t * m.vx + m.fx) * m.ax) * w;
      const y = (m.cy + Math.cos(t * m.vy + m.fy) * m.ay) * h;
      m.s.position.set(x, y);
      const tam = (base * m.tam * (1 + energia * 0.18)) / 256;
      m.s.scale.set(tam);
      m.s.alpha = m.alfa * (1 + energia * 0.6);
    }
  }

  // ───────────────────────────── Pintado ─────────────────────────────

  dibujar(): void {
    this.app.renderer.render(this.app.stage);
  }

  private destruir(): void {
    if (this.destruido) return;
    this.destruido = true;
    window.removeEventListener('resize', this.pedirMedida);
    this.desmontar();
    this.app.destroy({ removeView: true }, { children: true });
  }
}
