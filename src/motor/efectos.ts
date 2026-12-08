/**
 * Efectos visuales del tablero: partículas, anillos, textos flotantes, destello y sacudida.
 * Todo sale de reservas creadas al principio (nada de reservar memoria en el bucle).
 *
 * Con «reducir movimiento» no hay sacudida ni destello y las partículas se quedan en un
 * anillo discreto: la información se conserva, el movimiento no.
 */
import { Container, Sprite, Text } from 'pixi.js';
import type { Texturas } from './escenario';
import { FUENTE } from './fuente';
import { TINTA } from './paleta';

interface Particula {
  s: Sprite;
  vx: number;
  vy: number;
  vida: number;
  total: number;
  tam: number;
  gravedad: number;
}

interface Anillo {
  s: Sprite;
  vida: number;
  total: number;
  radio: number;
}

interface Flotante {
  s: Text;
  vida: number;
  total: number;
  y0: number;
}

export interface OpcionesEfectos {
  /** Multiplicador de cantidad de partículas (calidad gráfica). */
  factor: number;
  reducido: boolean;
  /** Resolución con la que rasterizar los textos. */
  resolucionTexto: number;
}

export class Efectos {
  /** Capa que el motor pone por encima del juego. */
  readonly capa = new Container();
  /** Desplazamiento de la sacudida (unidades del tablero); lo aplica el motor. */
  dx = 0;
  dy = 0;

  private particulasLibres: Particula[] = [];
  private particulasVivas: Particula[] = [];
  private anillosLibres: Anillo[] = [];
  private anillosVivos: Anillo[] = [];
  private flotantesLibres: Flotante[] = [];
  private flotantesVivos: Flotante[] = [];
  private velo: Sprite;
  private veloVida = 0;
  private veloTotal = 1;
  private veloAlfa = 0;
  private sacudida = 0;
  private tiempo = 0;
  private factor: number;
  private reducido: boolean;
  private resolucionTexto: number;

  constructor(
    private readonly texturas: Texturas,
    o: OpcionesEfectos,
  ) {
    this.factor = o.factor;
    this.reducido = o.reducido;
    this.resolucionTexto = o.resolucionTexto;
    this.capa.eventMode = 'none';

    this.velo = new Sprite(texturas.blanco);
    this.velo.visible = false;
    this.capa.addChild(this.velo);

    const nParticulas = Math.round(140 * Math.max(0.4, o.factor));
    for (let i = 0; i < nParticulas; i++) {
      const s = new Sprite(texturas.brillo);
      s.anchor.set(0.5);
      s.blendMode = 'add';
      s.visible = false;
      this.capa.addChild(s);
      this.particulasLibres.push({ s, vx: 0, vy: 0, vida: 0, total: 1, tam: 1, gravedad: 0 });
    }
    for (let i = 0; i < 12; i++) {
      const s = new Sprite(texturas.anillo);
      s.anchor.set(0.5);
      s.visible = false;
      this.capa.addChild(s);
      this.anillosLibres.push({ s, vida: 0, total: 1, radio: 1 });
    }
  }

  /** Tamaño del tablero (para el destello a pantalla completa). */
  redimensionar(ancho: number, alto: number, resolucionTexto: number): void {
    // Margen generoso: el destello cubre también lo que queda fuera del tablero.
    this.velo.position.set(-ancho, -alto);
    this.velo.width = ancho * 3;
    this.velo.height = alto * 3;
    this.resolucionTexto = resolucionTexto;
    for (const f of this.flotantesLibres) f.s.resolution = resolucionTexto;
    for (const f of this.flotantesVivos) f.s.resolution = resolucionTexto;
  }

  /** Estallido de partículas de luz. */
  particulas(x: number, y: number, color: number, cantidad = 12, fuerza = 1): void {
    if (this.reducido) {
      this.anillo(x, y, color, 70 * fuerza, 0.35);
      return;
    }
    const n = Math.max(1, Math.round(cantidad * this.factor));
    for (let i = 0; i < n; i++) {
      const p = this.particulasLibres.pop();
      if (!p) return;
      const angulo = Math.random() * Math.PI * 2;
      const v = (180 + Math.random() * 420) * fuerza;
      p.vx = Math.cos(angulo) * v;
      p.vy = Math.sin(angulo) * v - 90 * fuerza;
      p.total = 0.35 + Math.random() * 0.4;
      p.vida = p.total;
      p.tam = (14 + Math.random() * 26) * fuerza;
      p.gravedad = 620;
      p.s.tint = color;
      p.s.position.set(x, y);
      p.s.scale.set(p.tam / 128);
      p.s.alpha = 1;
      p.s.visible = true;
      this.particulasVivas.push(p);
    }
  }

  /** Lluvia de partículas hacia arriba (récords y celebraciones). */
  celebrar(x: number, y: number, colores: readonly number[], cantidad = 60): void {
    if (this.reducido) {
      this.anillo(x, y, colores[0] ?? TINTA, 160, 0.6);
      return;
    }
    const n = Math.round(cantidad * this.factor);
    for (let i = 0; i < n; i++) {
      const p = this.particulasLibres.pop();
      if (!p) return;
      const angulo = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const v = 500 + Math.random() * 900;
      p.vx = Math.cos(angulo) * v;
      p.vy = Math.sin(angulo) * v;
      p.total = 0.8 + Math.random() * 0.9;
      p.vida = p.total;
      p.tam = 16 + Math.random() * 30;
      p.gravedad = 1100;
      p.s.tint = colores[i % colores.length]!;
      p.s.position.set(x, y);
      p.s.scale.set(p.tam / 128);
      p.s.alpha = 1;
      p.s.visible = true;
      this.particulasVivas.push(p);
    }
  }

  /** Anillo que se abre y se desvanece. */
  anillo(x: number, y: number, color: number, radio = 90, dur = 0.45): void {
    const a = this.anillosLibres.pop();
    if (!a) return;
    a.total = dur;
    a.vida = dur;
    a.radio = radio;
    a.s.tint = color;
    a.s.position.set(x, y);
    a.s.visible = true;
    a.s.alpha = 0.9;
    a.s.scale.set((radio * 0.35) / 120);
    this.anillosVivos.push(a);
  }

  /** Texto que sube y se desvanece («+120»). */
  texto(x: number, y: number, cadena: string, color = TINTA, tam = 46): void {
    // En juegos muy rápidos, un texto recién salido en el mismo sitio se sustituye en vez de apilarse.
    for (const vivo of this.flotantesVivos) {
      if (vivo.total - vivo.vida < 0.3 && Math.abs(vivo.s.x - x) < 90 && Math.abs(vivo.y0 - y) < 90) {
        vivo.s.text = cadena;
        vivo.s.tint = color;
        vivo.vida = vivo.total;
        return;
      }
    }
    let f = this.flotantesLibres.pop();
    if (!f) {
      if (this.flotantesVivos.length >= 8) return;
      const s = new Text({
        text: '',
        style: { fontFamily: FUENTE, fontSize: tam, fontWeight: '700', fill: 0xffffff },
        resolution: this.resolucionTexto,
      });
      s.anchor.set(0.5);
      this.capa.addChild(s);
      f = { s, vida: 0, total: 1, y0: 0 };
    }
    f.s.text = cadena;
    f.s.style.fontSize = tam;
    f.s.tint = color;
    f.s.position.set(x, y);
    f.s.alpha = 1;
    f.s.visible = true;
    f.total = 0.8;
    f.vida = f.total;
    f.y0 = y;
    this.flotantesVivos.push(f);
  }

  /** Sacudida breve del tablero (fallos). `fuerza` 1 ≈ 10 unidades. */
  sacudir(fuerza = 1): void {
    if (this.reducido) return;
    this.sacudida = Math.max(this.sacudida, fuerza);
  }

  /** Velo de color que se desvanece. Siempre tenue: nunca un fogonazo. */
  destello(color: number, alfa = 0.1, dur = 0.35): void {
    if (this.reducido) return;
    this.velo.tint = color;
    this.veloAlfa = Math.min(alfa, 0.22);
    this.veloTotal = dur;
    this.veloVida = dur;
    this.velo.visible = true;
  }

  actualizar(dt: number): void {
    this.tiempo += dt;

    for (let i = this.particulasVivas.length - 1; i >= 0; i--) {
      const p = this.particulasVivas[i]!;
      p.vida -= dt;
      if (p.vida <= 0) {
        p.s.visible = false;
        this.particulasVivas[i] = this.particulasVivas[this.particulasVivas.length - 1]!;
        this.particulasVivas.pop();
        this.particulasLibres.push(p);
        continue;
      }
      const freno = Math.exp(-2.6 * dt);
      p.vx *= freno;
      p.vy = p.vy * freno + p.gravedad * dt;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      const k = p.vida / p.total;
      p.s.alpha = k;
      p.s.scale.set((p.tam * (0.4 + 0.6 * k)) / 128);
    }

    for (let i = this.anillosVivos.length - 1; i >= 0; i--) {
      const a = this.anillosVivos[i]!;
      a.vida -= dt;
      if (a.vida <= 0) {
        a.s.visible = false;
        this.anillosVivos[i] = this.anillosVivos[this.anillosVivos.length - 1]!;
        this.anillosVivos.pop();
        this.anillosLibres.push(a);
        continue;
      }
      const k = 1 - a.vida / a.total;
      const suave = 1 - (1 - k) * (1 - k) * (1 - k);
      a.s.scale.set((a.radio * (0.35 + 0.65 * suave)) / 120);
      a.s.alpha = 0.9 * (1 - k);
    }

    for (let i = this.flotantesVivos.length - 1; i >= 0; i--) {
      const f = this.flotantesVivos[i]!;
      f.vida -= dt;
      if (f.vida <= 0) {
        f.s.visible = false;
        this.flotantesVivos[i] = this.flotantesVivos[this.flotantesVivos.length - 1]!;
        this.flotantesVivos.pop();
        this.flotantesLibres.push(f);
        continue;
      }
      const k = 1 - f.vida / f.total;
      const suave = 1 - (1 - k) * (1 - k);
      f.s.y = f.y0 - (this.reducido ? 20 : 70) * suave;
      f.s.alpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      f.s.scale.set(this.reducido ? 1 : 0.8 + 0.2 * Math.min(1, k * 6));
    }

    if (this.veloVida > 0) {
      this.veloVida -= dt;
      if (this.veloVida <= 0) this.velo.visible = false;
      else this.velo.alpha = this.veloAlfa * (this.veloVida / this.veloTotal);
    }

    if (this.sacudida > 0.01) {
      const amplitud = this.sacudida * 10;
      this.dx = Math.sin(this.tiempo * 90) * amplitud;
      this.dy = Math.cos(this.tiempo * 73) * amplitud * 0.6;
      this.sacudida *= Math.exp(-11 * dt);
    } else if (this.dx !== 0 || this.dy !== 0) {
      this.sacudida = 0;
      this.dx = 0;
      this.dy = 0;
    }
  }

  /** Apaga todo lo que esté en marcha (al cambiar de fase o reiniciar). */
  limpiar(): void {
    while (this.particulasVivas.length > 0) {
      const p = this.particulasVivas.pop()!;
      p.s.visible = false;
      this.particulasLibres.push(p);
    }
    while (this.anillosVivos.length > 0) {
      const a = this.anillosVivos.pop()!;
      a.s.visible = false;
      this.anillosLibres.push(a);
    }
    while (this.flotantesVivos.length > 0) {
      const f = this.flotantesVivos.pop()!;
      f.s.visible = false;
      this.flotantesLibres.push(f);
    }
    this.velo.visible = false;
    this.veloVida = 0;
    this.sacudida = 0;
    this.dx = 0;
    this.dy = 0;
  }

  destruir(): void {
    this.capa.destroy({ children: true });
  }
}
