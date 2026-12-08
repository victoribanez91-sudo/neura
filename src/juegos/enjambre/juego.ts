/**
 * Enjambre: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import { Container, Graphics, Sprite, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { dibujarMarca } from '../../motor/figuras';
import { ACIERTO, FALLO, TENUE } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { MAX_PUNTOS, type ParamsEnjambre } from './definicion';

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Q', 'W', 'E', 'R'];
const RADIO = 38;
const ALCANCE = 95;
const NEUTRO = 0xe6eaf7;

interface Punto {
  caja: Container;
  halo: Sprite;
  disco: Sprite;
  aro: Graphics;
  marca: Graphics;
  etiqueta: Text | null;
  x: number;
  y: number;
  /** Rumbo (radianes) y giro en curso (radianes por segundo). */
  rumbo: number;
  giro: number;
  proximoGiro: number;
  objetivo: boolean;
  elegido: boolean;
}

export default class Enjambre extends JuegoBase<ParamsEnjambre> {
  private puntos: Punto[] = [];
  private pista!: Text;
  private cuantos = 0;
  private objetivos = 0;
  private velocidad = 0;
  private fase: 'marcando' | 'moviendo' | 'eligiendo' | 'resuelto' = 'resuelto';
  private reloj = 0;
  private elegidos = 0;
  private idLimite = 0;
  private limites = { x0: 0, y0: 0, x1: 0, y1: 0 };

  private sumaCorrectos = 0;
  private sumaObjetivos = 0;
  private objetivosMax = 0;

  init(): void {
    for (let i = 0; i < MAX_PUNTOS; i++) {
      const caja = new Container();
      const halo = new Sprite(this.ctx.texturas.brillo);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      halo.scale.set((RADIO * 5.5) / 256);
      halo.tint = this.ctx.color;
      halo.alpha = 0;
      const disco = new Sprite(this.ctx.texturas.disco);
      disco.anchor.set(0.5);
      disco.scale.set((RADIO * 2) / 248);
      const aro = new Graphics();
      const marca = new Graphics();
      caja.addChild(halo, disco, aro, marca);
      let etiqueta: Text | null = null;
      if (!this.ctx.tactil) {
        etiqueta = this.ctx.ui.texto(TECLAS[i]!, { tam: 30, peso: '700', color: 0x0b0d14 });
        etiqueta.visible = false;
        caja.addChild(etiqueta);
      }
      caja.visible = false;
      this.raiz.addChild(caja);
      this.puntos.push({ caja, halo, disco, aro, marca, etiqueta, x: 0, y: 0, rumbo: 0, giro: 0, proximoGiro: 0, objetivo: false, elegido: false });
    }
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE });
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto } = this.ctx;
    const m = RADIO + 24;
    this.limites = { x0: m, y0: m, x1: ancho - m, y1: alto - 120 - m };
    this.pista.position.set(ancho / 2, alto - 62);
    // Si el tablero encoge, los puntos se quedan dentro.
    for (let i = 0; i < this.cuantos; i++) {
      const p = this.puntos[i]!;
      p.x = Math.min(Math.max(p.x, this.limites.x0), this.limites.x1);
      p.y = Math.min(Math.max(p.y, this.limites.y0), this.limites.y1);
    }
  }

  override resize(): void {
    this.disponer();
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    this.cuantos = Math.min(MAX_PUNTOS, p.total);
    this.objetivos = Math.min(p.objetivos, this.cuantos - 1);
    this.velocidad = p.velocidad * (this.ctx.practica ? 0.8 : 1);
    this.elegidos = 0;
    const L = this.limites;

    // Los puntos a seguir se sortean (no pueden deducirse de su tecla ni de su orden).
    const sorteados = new Set(this.azar.indices(this.cuantos, this.objetivos));
    // Posiciones iniciales separadas entre sí.
    let minimo = RADIO * 4.2;
    let intentos = 0;
    for (let i = 0; i < MAX_PUNTOS; i++) {
      const pt = this.puntos[i]!;
      pt.elegido = false;
      pt.objetivo = sorteados.has(i);
      pt.aro.clear();
      pt.marca.clear();
      pt.disco.tint = NEUTRO;
      pt.halo.alpha = 0;
      if (pt.etiqueta) pt.etiqueta.visible = false;
      if (i >= this.cuantos) {
        pt.caja.visible = false;
        continue;
      }
      for (;;) {
        pt.x = this.azar.rango(L.x0, L.x1);
        pt.y = this.azar.rango(L.y0, L.y1);
        let libre = true;
        for (let j = 0; j < i; j++) {
          const o = this.puntos[j]!;
          if (Math.hypot(o.x - pt.x, o.y - pt.y) < minimo) {
            libre = false;
            break;
          }
        }
        if (libre) break;
        if (++intentos > 200) {
          intentos = 0;
          minimo *= 0.9;
        }
      }
      pt.rumbo = this.azar.rango(0, Math.PI * 2);
      pt.giro = 0;
      pt.proximoGiro = 0;
      pt.caja.visible = true;
      pt.caja.alpha = 0;
      pt.caja.position.set(pt.x, pt.y);
      this.animar(pt.caja, { alpha: 1 }, 0.3);
    }

    // Fase 1: los objetivos se iluminan.
    this.fase = 'marcando';
    this.pista.text = this.objetivos === 1 ? 'Fíjate en el punto iluminado' : `Fíjate en los ${this.objetivos} puntos iluminados`;
    this.despues(0.35, () => {
      for (let i = 0; i < this.cuantos; i++) {
        const pt = this.puntos[i]!;
        if (!pt.objetivo) continue;
        pt.disco.tint = this.ctx.color;
        this.animar(pt.halo, { alpha: 0.85 }, 0.2);
        this.ctx.fx.anillo(pt.x, pt.y, this.ctx.color, RADIO * 2.6, 0.5);
      }
      this.ctx.sonido.efecto('aparece');
    });
    this.despues(this.ctx.practica ? 2.6 : 2.1, () => {
      for (let i = 0; i < this.cuantos; i++) {
        const pt = this.puntos[i]!;
        if (!pt.objetivo) continue;
        pt.disco.tint = NEUTRO;
        this.animar(pt.halo, { alpha: 0 }, 0.25);
      }
    });
    this.despues(this.ctx.practica ? 3 : 2.5, () => {
      this.fase = 'moviendo';
      this.reloj = (this.p.duracion / 1000) * (this.ctx.practica ? 0.7 : 1);
      this.pista.text = 'Síguelos…';
    });
  }

  override update(dt: number): void {
    if (this.fase !== 'moviendo') return;
    const L = this.limites;
    const v = this.velocidad;
    for (let i = 0; i < this.cuantos; i++) {
      const p = this.puntos[i]!;
      // Cada poco, el punto elige un nuevo giro suave: trayectorias curvas e imprevisibles.
      p.proximoGiro -= dt;
      if (p.proximoGiro <= 0) {
        p.giro = this.azar.rango(-1.6, 1.6);
        p.proximoGiro = this.azar.rango(0.4, 1.3);
      }
      p.rumbo += p.giro * dt;
      p.x += Math.cos(p.rumbo) * v * dt;
      p.y += Math.sin(p.rumbo) * v * dt;
      // Rebote en los bordes.
      if (p.x < L.x0) {
        p.x = L.x0;
        p.rumbo = Math.PI - p.rumbo;
      } else if (p.x > L.x1) {
        p.x = L.x1;
        p.rumbo = Math.PI - p.rumbo;
      }
      if (p.y < L.y0) {
        p.y = L.y0;
        p.rumbo = -p.rumbo;
      } else if (p.y > L.y1) {
        p.y = L.y1;
        p.rumbo = -p.rumbo;
      }
    }
    // Los puntos no se atraviesan: si dos se tocan, se separan e intercambian el rumbo.
    const minimo = RADIO * 2.15;
    for (let i = 0; i < this.cuantos; i++) {
      const a = this.puntos[i]!;
      for (let j = i + 1; j < this.cuantos; j++) {
        const b = this.puntos[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= minimo || d < 0.001) continue;
        const empuje = (minimo - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * empuje;
        a.y -= uy * empuje;
        b.x += ux * empuje;
        b.y += uy * empuje;
        const rumbo = a.rumbo;
        a.rumbo = b.rumbo;
        b.rumbo = rumbo;
      }
    }
    this.reloj -= dt;
    if (this.reloj <= 0) this.parar();
  }

  override render(): void {
    if (this.fase !== 'moviendo') return;
    for (let i = 0; i < this.cuantos; i++) {
      const p = this.puntos[i]!;
      p.caja.position.set(p.x, p.y);
    }
  }

  private parar(): void {
    this.fase = 'eligiendo';
    for (let i = 0; i < this.cuantos; i++) {
      const p = this.puntos[i]!;
      p.caja.position.set(p.x, p.y);
      if (p.etiqueta) p.etiqueta.visible = true;
    }
    this.pista.text =
      this.objetivos === 1 ? '¿Cuál era? Tócalo' : `¿Cuáles eran? Toca los ${this.objetivos} puntos`;
    this.ctx.marcarEstimulo();
    if (!this.ctx.practica) this.idLimite = this.despues(12 * this.ctx.factorTiempo, () => this.evaluar());
  }

  private pintarAro(p: Punto, color: number | null): void {
    p.aro.clear();
    if (color !== null) p.aro.circle(0, 0, RADIO + 13).stroke({ width: 6, color });
  }

  onInput(e: Entrada): void {
    if (this.fase !== 'eligiendo') return;
    let indice = -1;
    if (e.tipo === 'abajo') {
      let distancia = ALCANCE;
      for (let i = 0; i < this.cuantos; i++) {
        const p = this.puntos[i]!;
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < distancia) {
          distancia = d;
          indice = i;
        }
      }
    } else if (e.tipo === 'tecla' && e.caracter !== '') {
      const k = TECLAS.indexOf(e.caracter);
      if (k >= 0 && k < this.cuantos) indice = k;
    }
    if (indice < 0) return;
    const p = this.puntos[indice]!;
    // Tocar un punto ya elegido lo suelta (por si te has equivocado de dedo).
    p.elegido = !p.elegido;
    this.elegidos += p.elegido ? 1 : -1;
    this.pintarAro(p, p.elegido ? this.ctx.color : null);
    this.ctx.sonido.tecla(Math.min(this.elegidos, 6), p.x, 0.8);
    if (this.elegidos >= this.objetivos) {
      this.fase = 'resuelto';
      this.ctx.cancelar(this.idLimite);
      this.despues(0.3, () => this.evaluar());
    }
  }

  private evaluar(): void {
    if (this.fase !== 'eligiendo' && this.fase !== 'resuelto') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    let correctos = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < this.cuantos; i++) {
      const p = this.puntos[i]!;
      if (p.etiqueta) p.etiqueta.visible = false;
      if (p.objetivo) {
        cx += p.x;
        cy += p.y;
        if (p.elegido) correctos++;
        // Los que había que seguir se descubren: bien elegidos, con ✓; olvidados, solo el aro.
        p.disco.tint = this.ctx.color;
        this.pintarAro(p, p.elegido ? ACIERTO : this.ctx.color);
        if (p.elegido) dibujarMarca(p.marca, 'bien', 0, 0, RADIO * 0.5, 0x0b0d14);
      } else if (p.elegido) {
        this.pintarAro(p, FALLO);
        dibujarMarca(p.marca, 'mal', 0, 0, RADIO * 0.45, FALLO);
      }
    }
    cx /= this.objetivos;
    cy /= this.objetivos;
    this.sumaCorrectos += correctos;
    this.sumaObjetivos += this.objetivos;
    if (correctos === this.objetivos) {
      this.objetivosMax = Math.max(this.objetivosMax, this.objetivos);
      this.pista.text = '';
      this.marcador.acierto({ peso: this.objetivos / 2, x: cx, y: cy });
    } else {
      this.pista.text = `${correctos} de ${this.objetivos}`;
      this.marcador.fallo({ tipo: this.elegidos === 0 ? 'omision' : 'error', x: cx, y: cy });
    }
    this.despues(1.5, () => {
      for (let i = 0; i < this.cuantos; i++) this.animar(this.puntos[i]!.caja, { alpha: 0 }, 0.25);
      this.ctx.seguir(0.3, () => this.nuevoEnsayo());
    });
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.sumaObjetivos > 0) extra.aciertoParcial = this.sumaCorrectos / this.sumaObjetivos;
    if (this.objetivosMax > 0) extra.objetivosMax = this.objetivosMax;
    return { extra };
  }
}
