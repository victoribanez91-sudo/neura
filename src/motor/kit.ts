/**
 * Kit de interfaz DENTRO del tablero: textos nítidos a cualquier escala y botones de
 * respuesta con atajo de teclado visible, animación de pulsación y marca de acierto/fallo.
 *
 * Los botones no usan el sistema de eventos de PixiJS: el motor resuelve qué botón hay bajo
 * el puntero (o qué botón tiene asignada una tecla) y se lo dice al juego en `Entrada.zona`.
 */
import { Container, Graphics, Text } from 'pixi.js';
import { dibujarMarca } from './figuras';
import { FUENTE } from './fuente';
import { ACIERTO, BORDE, FALLO, PANEL_CLARO, TENUE, TINTA, aclarar, mezclarColor } from './paleta';

export type Peso = '400' | '500' | '600' | '700' | '800';

export interface OpcionesTexto {
  /** Tamaño en unidades del tablero. */
  tam: number;
  peso?: Peso;
  color?: number;
  alinear?: 'left' | 'center' | 'right';
  /** Ancho máximo antes de partir en varias líneas. */
  anchoMax?: number;
  /** Separación entre letras. */
  espaciado?: number;
}

export interface OpcionesBoton {
  id: string;
  texto?: string;
  /**
   * Teclas que lo activan: códigos físicos (`ArrowLeft`, `Space`, `KeyA`, `Digit1`…) o
   * caracteres en mayúscula ('A', 'Ñ', '7').
   */
  teclas?: readonly string[];
  /** Cómo se enseña el atajo en el botón: '←', 'A', 'Espacio'… */
  atajo?: string;
  ancho: number;
  alto: number;
  /** Color de acento. */
  color?: number;
  /** Tamaño del texto (por defecto, proporcional al alto). */
  tam?: number;
  /** 'suave' (panel oscuro, por defecto), 'solido' (relleno con el acento) o 'fantasma' (solo borde). */
  estilo?: 'suave' | 'solido' | 'fantasma';
  radio?: number;
  /** Dibujo propio (icono o figura) centrado en el botón. */
  dibujo?: (g: Graphics, ancho: number, alto: number) => void;
}

export class Boton extends Container {
  readonly id: string;
  /** Si es falso, no responde ni a toques ni a teclas. */
  activo = true;
  ancho: number;
  alto: number;
  readonly teclas: readonly string[];

  private readonly fondo = new Graphics();
  private readonly capaDibujo: Graphics | null;
  private readonly marcaG = new Graphics();
  private etiqueta: Text | null = null;
  private chip: Text | null = null;
  private color: number;
  private readonly estilo: 'suave' | 'solido' | 'fantasma';
  private readonly radio: number | undefined;
  private readonly dibujo: OpcionesBoton['dibujo'];
  private readonly tamTexto: number | undefined;
  private presion = 0;
  private destello = 0;
  private tipoDestello: 'acierto' | 'fallo' | null = null;
  private resaltado = false;
  private fase = 0;
  private encima = false;
  private sucio = true;
  private baseX = 0;

  constructor(
    private readonly kit: Kit,
    o: OpcionesBoton,
  ) {
    super();
    this.id = o.id;
    this.ancho = o.ancho;
    this.alto = o.alto;
    this.teclas = o.teclas ?? [];
    this.color = o.color ?? 0x8fa3ff;
    this.estilo = o.estilo ?? 'suave';
    this.radio = o.radio;
    this.dibujo = o.dibujo;
    this.tamTexto = o.tam;
    this.addChild(this.fondo);
    this.capaDibujo = o.dibujo ? new Graphics() : null;
    if (this.capaDibujo) this.addChild(this.capaDibujo);
    if (o.texto !== undefined) {
      this.etiqueta = kit.texto(o.texto, {
        tam: this.tamEtiqueta(),
        peso: '700',
        color: this.estilo === 'solido' ? 0x0b0d14 : TINTA,
      });
      this.addChild(this.etiqueta);
    }
    if (o.atajo && !kit.tactil) {
      this.chip = kit.texto(o.atajo, { tam: 24, peso: '600', color: this.estilo === 'solido' ? 0x0b0d14 : TENUE });
      this.chip.alpha = 0.85;
      this.addChild(this.chip);
    }
    this.addChild(this.marcaG);
    this.redibujar();
  }

  private tamEtiqueta(): number {
    return this.tamTexto ?? Math.min(this.alto * 0.36, 64);
  }

  /** Centra el botón en (x, y) y, si se dan, cambia su tamaño. */
  colocar(x: number, y: number, ancho?: number, alto?: number): this {
    this.baseX = x;
    this.position.set(x, y);
    if ((ancho !== undefined && ancho !== this.ancho) || (alto !== undefined && alto !== this.alto)) {
      this.ancho = ancho ?? this.ancho;
      this.alto = alto ?? this.alto;
      if (this.etiqueta) this.etiqueta.style.fontSize = this.tamEtiqueta();
      this.sucio = true;
    }
    return this;
  }

  ponerTexto(texto: string): void {
    if (this.etiqueta && this.etiqueta.text !== texto) this.etiqueta.text = texto;
  }

  ponerColor(color: number): void {
    if (color === this.color) return;
    this.color = color;
    this.sucio = true;
  }

  /** Vuelve a llamar a `dibujo` (cuando lo que pinta depende de un estado que ha cambiado). */
  refrescar(): void {
    this.sucio = true;
  }

  /** Animación de pulsación (la lanza el motor al tocar o teclear el botón). */
  pulsar(): void {
    this.presion = 1;
  }

  /** Marca el resultado de la respuesta: color y, además, ✓ o ✗ (nunca solo color). */
  marcar(tipo: 'acierto' | 'fallo'): void {
    this.tipoDestello = tipo;
    this.destello = 1;
    this.sucio = true;
  }

  /** Halo pulsante que señala el botón (pistas del tutorial). */
  resaltar(activo: boolean): void {
    if (this.resaltado === activo) return;
    this.resaltado = activo;
    this.sucio = true;
  }

  contiene(x: number, y: number): boolean {
    const margen = 10;
    return Math.abs(x - this.baseX) <= this.ancho / 2 + margen && Math.abs(y - this.position.y) <= this.alto / 2 + margen;
  }

  /** Avance de las animaciones (lo llama el kit en cada fotograma). */
  paso(dt: number, punteroX: number, punteroY: number): void {
    const encima = this.activo && this.visible && this.contiene(punteroX, punteroY);
    if (encima !== this.encima) {
      this.encima = encima;
      this.sucio = true;
    }
    if (this.presion > 0) {
      this.presion = Math.max(0, this.presion - dt * 7);
      this.sucio = true;
    }
    if (this.destello > 0) {
      this.destello = Math.max(0, this.destello - dt * 2.4);
      if (this.destello === 0) this.tipoDestello = null;
      this.sucio = true;
    }
    if (this.resaltado) {
      this.fase += dt;
      this.sucio = true;
    }
    const escala = 1 - 0.05 * this.presion * this.presion;
    this.scale.set(escala);
    // Un fallo mueve el botón un instante de lado a lado.
    this.position.x =
      this.tipoDestello === 'fallo' && !this.kit.reducido
        ? this.baseX + Math.sin(this.destello * 28) * 7 * this.destello
        : this.baseX;
    this.alpha = this.activo ? 1 : 0.38;
    if (this.sucio) this.redibujar();
  }

  private redibujar(): void {
    this.sucio = false;
    const w = this.ancho;
    const h = this.alto;
    const r = this.radio ?? Math.min(h * 0.3, 34);
    const g = this.fondo;
    g.clear();

    let relleno = this.estilo === 'solido' ? this.color : PANEL_CLARO;
    let alfaRelleno = this.estilo === 'fantasma' ? 0.12 : this.estilo === 'solido' ? 1 : 0.92;
    let borde = this.estilo === 'solido' ? aclarar(this.color, 0.25) : mezclarColor(BORDE, this.color, 0.35);
    let grosor = 2.5;
    if (this.encima || this.presion > 0) {
      relleno = aclarar(relleno, 0.07 + 0.1 * this.presion);
      borde = mezclarColor(borde, this.color, 0.5);
    }
    if (this.tipoDestello) {
      const c = this.tipoDestello === 'acierto' ? ACIERTO : FALLO;
      relleno = mezclarColor(relleno, c, 0.45 * this.destello);
      borde = mezclarColor(borde, c, this.destello);
      grosor = 2.5 + 2.5 * this.destello;
      alfaRelleno = Math.max(alfaRelleno, 0.6 * this.destello);
    }
    if (this.resaltado) {
      const pulso = 0.5 + 0.5 * Math.sin(this.fase * 5);
      g.roundRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20, r + 10).stroke({
        width: 5,
        color: this.color,
        alpha: 0.25 + 0.5 * pulso,
      });
    }
    g.roundRect(-w / 2, -h / 2, w, h, r).fill({ color: relleno, alpha: alfaRelleno });
    g.roundRect(-w / 2, -h / 2, w, h, r).stroke({ width: grosor, color: borde, alpha: 0.95 });
    // Filo de luz en el borde superior: da volumen sin recargar.
    if (this.estilo !== 'fantasma') {
      g.moveTo(-w / 2 + r, -h / 2 + 2)
        .lineTo(w / 2 - r, -h / 2 + 2)
        .stroke({ width: 2, color: 0xffffff, alpha: 0.08 });
    }

    if (this.capaDibujo && this.dibujo) {
      this.capaDibujo.clear();
      this.dibujo(this.capaDibujo, w, h);
    }
    if (this.etiqueta) this.etiqueta.position.set(0, 0);
    if (this.chip) this.chip.position.set(w / 2 - 14 - this.chip.width / 2, h / 2 - 12 - this.chip.height / 2);

    const m = this.marcaG;
    m.clear();
    if (this.tipoDestello && this.destello > 0.05) {
      const tam = Math.min(h * 0.2, 26);
      dibujarMarca(
        m,
        this.tipoDestello === 'acierto' ? 'bien' : 'mal',
        -w / 2 + tam * 1.6,
        -h / 2 + tam * 1.6,
        tam,
        this.tipoDestello === 'acierto' ? ACIERTO : FALLO,
        Math.min(1, this.destello * 2),
      );
    }
  }
}

/**
 * Barra de tiempo de un ensayo (para los juegos con un plazo largo por ensayo). Se actualiza
 * con `poner(fraccion)` sin volver a dibujar nada: solo cambia la escala del relleno.
 */
export class BarraTiempo extends Container {
  private readonly relleno = new Graphics();
  private readonly ancho: number;

  constructor(ancho: number, alto: number, color: number) {
    super();
    this.ancho = ancho;
    const fondo = new Graphics();
    fondo.roundRect(-ancho / 2, -alto / 2, ancho, alto, alto / 2).fill({ color: 0xffffff, alpha: 0.1 });
    this.relleno.roundRect(0, -alto / 2, ancho, alto, alto / 2).fill({ color });
    this.relleno.position.x = -ancho / 2;
    this.addChild(fondo, this.relleno);
  }

  /** Fracción de tiempo que queda (1 = llena, 0 = vacía). */
  poner(fraccion: number): void {
    const f = fraccion < 0 ? 0 : fraccion > 1 ? 1 : fraccion;
    this.relleno.scale.x = f;
    this.relleno.visible = f > 0.002 && this.ancho > 0;
  }
}

export interface OpcionesKit {
  /** Dispositivo sobre todo táctil: no se enseñan atajos de teclado. */
  tactil: boolean;
  reducido: boolean;
  /** Resolución con la que rasterizar los textos. */
  resolucion: number;
}

export class Kit {
  readonly botones: Boton[] = [];
  readonly tactil: boolean;
  readonly reducido: boolean;
  private resolucion: number;

  constructor(
    private readonly raiz: Container,
    o: OpcionesKit,
  ) {
    this.tactil = o.tactil;
    this.reducido = o.reducido;
    this.resolucion = o.resolucion;
  }

  /** Crea un texto centrado en su posición (ancla 0,5). No lo añade a la escena. */
  texto(cadena: string, o: OpcionesTexto): Text {
    const t = new Text({
      text: cadena,
      style: {
        fontFamily: FUENTE,
        fontSize: o.tam,
        fontWeight: o.peso ?? '600',
        fill: o.color ?? TINTA,
        align: o.alinear ?? 'center',
        letterSpacing: o.espaciado ?? 0,
        wordWrap: o.anchoMax !== undefined,
        wordWrapWidth: o.anchoMax ?? 100,
        lineHeight: Math.round(o.tam * 1.25),
        // Sin `padding`: PixiJS 8 desplaza los textos con relleno (−2 · relleno · ancla), de
        // modo que uno centrado quedaba corrido hacia arriba y a la izquierda. Con esta fuente
        // no hace falta: las tildes de las mayúsculas y los rabos de g, j, p, q, y no se cortan.
      },
      resolution: this.resolucion,
    });
    t.anchor.set(0.5);
    return t;
  }

  /** Crea un botón, lo añade al tablero y lo registra para la entrada. */
  boton(o: OpcionesBoton): Boton {
    const b = new Boton(this, o);
    this.raiz.addChild(b);
    this.botones.push(b);
    return b;
  }

  quitar(b: Boton): void {
    const i = this.botones.indexOf(b);
    if (i >= 0) this.botones.splice(i, 1);
    b.destroy({ children: true });
  }

  /** Crea una barra de tiempo de ensayo y la añade al tablero (centrada en su posición). */
  barraTiempo(ancho: number, color: number, alto = 10): BarraTiempo {
    const b = new BarraTiempo(ancho, alto, color);
    this.raiz.addChild(b);
    return b;
  }

  /** Botón activo y visible bajo el punto (el último añadido gana). */
  zonaEn(x: number, y: number): Boton | null {
    for (let i = this.botones.length - 1; i >= 0; i--) {
      const b = this.botones[i]!;
      if (b.activo && b.visible && b.contiene(x, y)) return b;
    }
    return null;
  }

  /** Botón activo y visible que tiene asignada la tecla. */
  zonaDeTecla(codigo: string, caracter: string): Boton | null {
    for (let i = this.botones.length - 1; i >= 0; i--) {
      const b = this.botones[i]!;
      if (!b.activo || !b.visible) continue;
      for (const t of b.teclas) {
        if (t === codigo || (caracter !== '' && t === caracter)) return b;
      }
    }
    return null;
  }

  /** ¿Hay algún botón bajo el punto? (para el cursor de mano en PC). */
  actualizar(dt: number, punteroX: number, punteroY: number): void {
    for (const b of this.botones) b.paso(dt, punteroX, punteroY);
  }

  /** Cambia la resolución de todos los textos del tablero (al redimensionar). */
  ponerResolucion(resolucion: number): void {
    if (Math.abs(resolucion - this.resolucion) < 0.01) return;
    this.resolucion = resolucion;
    const recorrer = (c: Container): void => {
      for (const hijo of c.children) {
        if (hijo instanceof Text) hijo.resolution = resolucion;
        if (hijo.children.length > 0) recorrer(hijo);
      }
    };
    recorrer(this.raiz);
  }

  limpiar(): void {
    this.botones.length = 0;
  }
}
