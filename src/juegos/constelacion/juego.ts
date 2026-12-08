/**
 * Constelación: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import { Container, Graphics, Sprite, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { rebote } from '../../motor/animacion';
import { AVISO, FALLO, TENUE } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import type { ParamsConstelacion } from './definicion';

const MAX_ESTRELLAS = 16;
/** Tecla de cada estrella (control completo con teclado). */
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Q', 'W', 'E', 'R', 'T', 'Y'];
const REPOSO = 0xcfd8ff;
/** Distancia máxima (unidades) entre el toque y la estrella. */
const ALCANCE = 100;

interface Estrella {
  caja: Container;
  halo: Sprite;
  nucleo: Sprite;
  etiqueta: Text | null;
  /** Posición respecto al centro de la constelación. */
  dx: number;
  dy: number;
  elegida: boolean;
}

export default class Constelacion extends JuegoBase<ParamsConstelacion> {
  private grupo!: Container;
  private lineas!: Graphics;
  private guia!: Graphics;
  private estrellas: Estrella[] = [];
  private pista!: Text;

  private fase: 'presentando' | 'girando' | 'respuesta' | 'resuelto' = 'resuelto';
  private cuantas = 0;
  private secuencia: number[] = [];
  private paso = 0;
  private idLimite = 0;
  private tiempoGuia = 0;

  private amplitudMax = 0;
  private sumaAmplitud = 0;
  private completadas = 0;

  init(): void {
    this.grupo = this.contenedor();
    this.lineas = new Graphics();
    this.guia = new Graphics();
    this.grupo.addChild(this.lineas, this.guia);
    for (let i = 0; i < MAX_ESTRELLAS; i++) {
      const caja = new Container();
      const halo = new Sprite(this.ctx.texturas.brillo);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      const nucleo = new Sprite(this.ctx.texturas.chispa);
      nucleo.anchor.set(0.5);
      caja.addChild(halo, nucleo);
      let etiqueta: Text | null = null;
      if (!this.ctx.tactil) {
        etiqueta = this.ctx.ui.texto(TECLAS[i]!, { tam: 24, peso: '600', color: TENUE });
        etiqueta.position.set(0, 50);
        etiqueta.alpha = 0.7;
        caja.addChild(etiqueta);
      }
      caja.visible = false;
      this.grupo.addChild(caja);
      this.estrellas.push({ caja, halo, nucleo, etiqueta, dx: 0, dy: 0, elegida: false });
    }
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE });
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { cx, alto } = this.ctx;
    this.grupo.position.set(cx, (alto - 110) / 2 + 10);
    this.pista.position.set(cx, alto - 62);
  }

  override resize(): void {
    this.disponer();
  }

  /** Aspecto de una estrella: en reposo, encendida (presentación) o elegida por el jugador. */
  private vestir(e: Estrella, estado: 'reposo' | 'encendida' | 'elegida' | 'error'): void {
    const color = estado === 'reposo' ? REPOSO : estado === 'error' ? FALLO : this.ctx.color;
    const brillo = estado === 'reposo' ? 0.3 : estado === 'elegida' ? 0.75 : 1;
    const tam = estado === 'encendida' || estado === 'error' ? 250 : estado === 'elegida' ? 170 : 120;
    e.halo.tint = color;
    e.nucleo.tint = estado === 'reposo' ? REPOSO : 0xffffff;
    this.animar(e.halo, { alpha: brillo, escala: tam / 256 }, 0.14);
    this.animar(e.nucleo, { escala: (estado === 'reposo' ? 60 : 96) / 128, alpha: estado === 'reposo' ? 0.8 : 1 }, 0.14, {
      curva: rebote,
    });
  }

  /** Reparte las estrellas sin que queden pegadas (con giro, dentro de un círculo). */
  private repartir(n: number, conGiro: boolean): void {
    const hw = this.ctx.ancho / 2 - 80;
    const hh = (this.ctx.alto - 110) / 2 - 80;
    const radio = Math.min(hw, hh);
    let minimo = Math.min(260, Math.sqrt((4 * hw * hh) / n) * 0.8);
    const puestas: Array<{ x: number; y: number }> = [];
    let intentos = 0;
    while (puestas.length < n) {
      let x: number;
      let y: number;
      if (conGiro) {
        const a = this.azar.rango(0, Math.PI * 2);
        const r = radio * Math.sqrt(this.azar.siguiente());
        x = Math.cos(a) * r;
        y = Math.sin(a) * r;
      } else {
        x = this.azar.rango(-hw, hw);
        y = this.azar.rango(-hh, hh);
      }
      let libre = true;
      for (const p of puestas) {
        if (Math.hypot(p.x - x, p.y - y) < minimo) {
          libre = false;
          break;
        }
      }
      if (libre) puestas.push({ x, y });
      else if (++intentos > 300) {
        intentos = 0;
        minimo *= 0.9;
      }
    }
    for (let i = 0; i < MAX_ESTRELLAS; i++) {
      const e = this.estrellas[i]!;
      const p = puestas[i];
      e.elegida = false;
      this.ctx.anim.parar(e.halo);
      this.ctx.anim.parar(e.nucleo);
      if (!p) {
        e.caja.visible = false;
        continue;
      }
      e.dx = p.x;
      e.dy = p.y;
      e.caja.position.set(p.x, p.y);
      e.caja.visible = true;
      e.halo.tint = REPOSO;
      e.halo.alpha = 0.3;
      e.halo.scale.set(120 / 256);
      e.nucleo.tint = REPOSO;
      e.nucleo.alpha = 0.8;
      e.nucleo.scale.set(60 / 128);
      if (e.etiqueta) e.etiqueta.rotation = 0;
    }
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    this.cuantas = Math.min(MAX_ESTRELLAS, p.estrellas);
    this.repartir(this.cuantas, p.giro > 0);
    this.secuencia = this.azar.indices(this.cuantas, Math.min(p.longitud, this.cuantas));
    this.paso = 0;
    this.lineas.clear();
    this.guia.clear();
    this.grupo.rotation = 0;
    this.grupo.alpha = 0;
    this.animar(this.grupo, { alpha: 1 }, 0.35);
    this.fase = 'presentando';
    this.pista.text = 'Observa';

    const ritmo = (p.ritmo / 1000) * (this.ctx.practica ? 1.3 : 1);
    const hueco = 0.16;
    let t = 0.7;
    this.secuencia.forEach((indice, k) => {
      this.despues(t, () => {
        const e = this.estrellas[indice]!;
        this.vestir(e, 'encendida');
        this.ctx.sonido.tecla(k, this.mundoX(e));
      });
      this.despues(t + ritmo, () => this.vestir(this.estrellas[indice]!, 'reposo'));
      t += ritmo + hueco;
    });
    this.despues(t + 0.2, () => this.trasPresentar());
  }

  private trasPresentar(): void {
    const giro = this.p.giro;
    if (giro === 0 || this.ctx.practica) {
      this.turno();
      return;
    }
    this.fase = 'girando';
    this.pista.text = 'La constelación gira…';
    const destino = (this.azar.signo() * giro * Math.PI) / 180;
    this.ctx.sonido.efecto('girar');
    this.animar(this.grupo, { rot: destino }, this.ctx.movimientoReducido ? 0.01 : 0.5 + giro / 220, {
      alTerminar: () => this.turno(),
    });
  }

  private turno(): void {
    this.fase = 'respuesta';
    this.pista.text = this.ctx.practica ? 'Tu turno: tócalas en el mismo orden' : 'Tu turno';
    this.tiempoGuia = 0;
    this.ctx.marcarEstimulo();
    const limite = (this.secuencia.length * 2.5 + 3) * this.ctx.factorTiempo;
    if (!this.ctx.practica) this.idLimite = this.despues(limite, () => this.fallar(null));
  }

  private mundoX(e: Estrella): number {
    const a = this.grupo.rotation;
    return this.grupo.position.x + e.dx * Math.cos(a) - e.dy * Math.sin(a);
  }

  private mundoY(e: Estrella): number {
    const a = this.grupo.rotation;
    return this.grupo.position.y + e.dx * Math.sin(a) + e.dy * Math.cos(a);
  }

  /** Estrella más cercana a un punto del tablero (o -1 si ninguna está al alcance). */
  private estrellaEn(x: number, y: number): number {
    let mejor = -1;
    let distancia = ALCANCE;
    for (let i = 0; i < this.cuantas; i++) {
      const e = this.estrellas[i]!;
      const d = Math.hypot(this.mundoX(e) - x, this.mundoY(e) - y);
      if (d < distancia) {
        distancia = d;
        mejor = i;
      }
    }
    return mejor;
  }

  onInput(e: Entrada): void {
    if (this.fase !== 'respuesta') return;
    let indice = -1;
    if (e.tipo === 'abajo') indice = this.estrellaEn(e.x, e.y);
    else if (e.tipo === 'tecla' && e.caracter !== '') {
      const k = TECLAS.indexOf(e.caracter);
      if (k >= 0 && k < this.cuantas) indice = k;
    }
    if (indice < 0) return;
    const estrella = this.estrellas[indice]!;
    if (estrella.elegida) return;

    if (indice !== this.secuencia[this.paso]) {
      this.fallar(estrella);
      return;
    }
    // Acierto parcial: la estrella se queda encendida y se une con la anterior.
    estrella.elegida = true;
    this.vestir(estrella, 'elegida');
    const x = this.mundoX(estrella);
    const y = this.mundoY(estrella);
    this.ctx.sonido.tecla(this.paso, x);
    this.ctx.fx.anillo(x, y, this.ctx.color, 70, 0.35);
    if (this.paso > 0) {
      const previa = this.estrellas[this.secuencia[this.paso - 1]!]!;
      this.lineas
        .moveTo(previa.dx, previa.dy)
        .lineTo(estrella.dx, estrella.dy)
        .stroke({ width: 5, color: this.ctx.color, alpha: 0.75, cap: 'round' });
    }
    this.paso++;
    this.tiempoGuia = 0;
    this.guia.clear();
    if (this.paso >= this.secuencia.length) this.completar(x, y);
  }

  private completar(x: number, y: number): void {
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    const n = this.secuencia.length;
    this.amplitudMax = Math.max(this.amplitudMax, n);
    this.sumaAmplitud += n;
    this.completadas++;
    this.pista.text = '';
    this.marcador.acierto({ peso: n / 3, x, y });
    // La constelación entera brilla un instante.
    this.secuencia.forEach((indice, k) => {
      this.despues(k * 0.05, () => {
        const e = this.estrellas[indice]!;
        this.vestir(e, 'encendida');
      });
    });
    this.cerrar(0.9);
  }

  /** Fallo: `tocada` es la estrella equivocada (null si se agotó el tiempo). */
  private fallar(tocada: Estrella | null): void {
    if (this.fase !== 'respuesta') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.guia.clear();
    if (tocada) {
      this.vestir(tocada, 'error');
      this.marcador.fallo({ x: this.mundoX(tocada), y: this.mundoY(tocada) });
    } else {
      this.marcador.fallo({ tipo: 'omision' });
    }
    this.pista.text = 'Este era el orden';
    // Se enseña la secuencia correcta, rápido, con su trazo.
    let t = 0.45;
    this.lineas.clear();
    this.secuencia.forEach((indice, k) => {
      this.despues(t, () => {
        const e = this.estrellas[indice]!;
        this.vestir(e, 'elegida');
        e.halo.tint = AVISO;
        if (k > 0) {
          const previa = this.estrellas[this.secuencia[k - 1]!]!;
          this.lineas.moveTo(previa.dx, previa.dy).lineTo(e.dx, e.dy).stroke({ width: 4, color: AVISO, alpha: 0.7, cap: 'round' });
        }
      });
      t += 0.17;
    });
    this.cerrar(t + 0.7);
  }

  private cerrar(espera: number): void {
    this.despues(espera, () => {
      this.animar(this.grupo, { alpha: 0 }, 0.25);
      this.ctx.seguir(0.3, () => this.nuevoEnsayo());
    });
  }

  override update(dt: number): void {
    // En la práctica, un aro señala la estrella que toca (se enseña la mecánica, no la memoria).
    if (this.fase === 'respuesta' && this.ctx.practica) {
      this.tiempoGuia += dt;
      const e = this.estrellas[this.secuencia[this.paso]!];
      if (e) {
        const pulso = 0.5 + 0.5 * Math.sin(this.tiempoGuia * 5);
        this.guia.clear().circle(e.dx, e.dy, 70 + 8 * pulso).stroke({ width: 4, color: this.ctx.color, alpha: 0.35 + 0.45 * pulso });
      }
    }
  }

  override render(): void {
    // Las etiquetas de tecla se mantienen derechas aunque la constelación gire.
    if (this.fase === 'girando' || this.grupo.rotation !== 0) {
      const giro = -this.grupo.rotation;
      for (let i = 0; i < this.cuantas; i++) {
        const etiqueta = this.estrellas[i]!.etiqueta;
        if (etiqueta) etiqueta.rotation = giro;
      }
    }
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.completadas > 0) {
      extra.amplitudMax = this.amplitudMax;
      extra.amplitudMedia = this.sumaAmplitud / this.completadas;
    }
    return { extra };
  }
}
