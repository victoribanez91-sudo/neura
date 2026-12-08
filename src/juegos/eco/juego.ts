/**
 * Eco: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import { Container, Graphics, Sprite, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { dibujarFigura, dibujarMarca } from '../../motor/figuras';
import { COLORES, FALLO, PANEL, TENUE, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { MAX_PULSADORES, generarSecuencia, type ParamsEco } from './definicion';

/** Tecla de cada pulsador (control completo con teclado). */
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8'];
const OSCURO = 0x0b0d14;

interface Pulsador {
  caja: Container;
  halo: Sprite;
  /** Aspecto apagado. */
  base: Graphics;
  /** Aspecto encendido: se superpone y se anima su opacidad. */
  luz: Graphics;
  /** Señal de error (aro y aspa). */
  marca: Graphics;
  etiqueta: Text | null;
  x: number;
  y: number;
  color: number;
}

export default class Eco extends JuegoBase<ParamsEco> {
  private pulsadores: Pulsador[] = [];
  private guia!: Graphics;
  private pista!: Text;

  private fase: 'presentando' | 'respuesta' | 'resuelto' = 'resuelto';
  private cuantos = 4;
  /** Radio de cada pulsador y centro del anillo (unidades del tablero). */
  private radio = 100;
  private centroX = 0;
  private centroY = 0;
  private secuencia: number[] = [];
  private paso = 0;
  private idLimite = 0;
  private tiempoGuia = 0;
  private ensayo = 0;

  private amplitudMax = 0;
  private sumaAmplitud = 0;
  private completadas = 0;

  init(): void {
    for (let i = 0; i < MAX_PULSADORES; i++) {
      const caja = new Container();
      const halo = new Sprite(this.ctx.texturas.brillo);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      halo.alpha = 0;
      const base = new Graphics();
      const luz = new Graphics();
      luz.alpha = 0;
      const marca = new Graphics();
      caja.addChild(halo, base, luz, marca);
      let etiqueta: Text | null = null;
      if (!this.ctx.tactil) {
        etiqueta = this.ctx.ui.texto(TECLAS[i]!, { tam: 26, peso: '700', color: TENUE });
        caja.addChild(etiqueta);
      }
      caja.visible = false;
      this.raiz.addChild(caja);
      const color = colorDe(COLORES[i]!, this.ctx.daltonico);
      halo.tint = color;
      this.pulsadores.push({ caja, halo, base, luz, marca, etiqueta, x: 0, y: 0, color });
    }
    this.guia = this.grafico();
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE });
    this.cuantos = Math.min(MAX_PULSADORES, Math.max(2, this.p.pulsadores));
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  /** Coloca los pulsadores en anillo (el primero arriba, en el sentido de las agujas del reloj). */
  private disponer(): void {
    const { ancho, alto } = this.ctx;
    const altoUtil = alto - 120;
    this.centroX = ancho / 2;
    this.centroY = altoUtil / 2 + 10;
    const n = this.cuantos;
    const exterior = Math.min(ancho / 2, altoUtil / 2) - 24;
    const s = Math.sin(Math.PI / n);
    this.radio = Math.min(150, ((exterior * s) / (1 + s)) * 0.88);
    const anillo = exterior - this.radio;
    for (let i = 0; i < MAX_PULSADORES; i++) {
      const p = this.pulsadores[i]!;
      if (i >= n) {
        p.caja.visible = false;
        continue;
      }
      const angulo = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      p.x = this.centroX + Math.cos(angulo) * anillo;
      p.y = this.centroY + Math.sin(angulo) * anillo;
      p.caja.position.set(p.x, p.y);
      p.caja.visible = true;
      this.pintar(p, i);
    }
    this.pista.position.set(ancho / 2, alto - 62);
  }

  /** Dibuja un pulsador (apagado y encendido) para el radio actual. */
  private pintar(p: Pulsador, indice: number): void {
    const r = this.radio;
    const marca = COLORES[indice]!.marca;
    p.base.clear().circle(0, 0, r).fill({ color: PANEL, alpha: 0.92 });
    p.base.circle(0, 0, r).stroke({ width: Math.max(4, r * 0.05), color: p.color, alpha: 0.85 });
    // La marca de forma de su color: cada pulsador se reconoce también sin distinguir colores.
    dibujarFigura(p.base, marca, 0, -r * 0.06, r * 0.36, p.color, 'hueco');
    p.luz.clear().circle(0, 0, r).fill({ color: p.color });
    p.luz.circle(0, 0, r).stroke({ width: Math.max(4, r * 0.05), color: 0xffffff, alpha: 0.6 });
    dibujarFigura(p.luz, marca, 0, -r * 0.06, r * 0.36, OSCURO, 'solido');
    p.halo.scale.set((r * 4.2) / 256);
    if (p.etiqueta) p.etiqueta.position.set(0, r * 0.66);
  }

  override resize(): void {
    this.disponer();
  }

  private encender(p: Pulsador, intensidad: number): void {
    if (intensidad <= 0) return;
    this.animar(p.luz, { alpha: intensidad }, 0.05);
    this.animar(p.halo, { alpha: 0.8 * intensidad }, 0.05);
    if (!this.ctx.movimientoReducido) this.animar(p.caja, { escala: 1 + 0.06 * intensidad }, 0.08);
  }

  private apagar(p: Pulsador): void {
    this.animar(p.luz, { alpha: 0 }, 0.16);
    this.animar(p.halo, { alpha: 0 }, 0.2);
    this.animar(p.caja, { escala: 1 }, 0.16);
  }

  /** Hace sonar un pulsador (y lo ilumina con la intensidad indicada). */
  private sonar(indice: number, luz: number, volumen = 1): void {
    const p = this.pulsadores[indice]!;
    this.ctx.sonido.tecla(indice, p.x, volumen);
    this.encender(p, luz);
    // Un pulso en el centro marca el compás aunque los pulsadores no se iluminen.
    this.ctx.fx.anillo(this.centroX, this.centroY, TENUE, this.radio * 0.5, 0.35);
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    this.ensayo++;
    const cuantos = Math.min(MAX_PULSADORES, Math.max(2, p.pulsadores));
    if (cuantos !== this.cuantos) {
      this.cuantos = cuantos;
      this.disponer();
    }
    for (let i = 0; i < this.cuantos; i++) {
      const pulsador = this.pulsadores[i]!;
      pulsador.marca.clear();
      pulsador.luz.alpha = 0;
      pulsador.halo.alpha = 0;
      pulsador.caja.scale.set(1);
    }
    // En la práctica: series cortas, despacio y siempre con luz.
    const longitud = this.ctx.practica ? (this.ensayo === 1 ? 2 : 3) : p.longitud;
    this.secuencia = generarSecuencia(this.azar, longitud, this.cuantos);
    this.paso = 0;
    this.guia.clear();
    this.fase = 'presentando';
    this.pista.text = 'Escucha';

    const intervalo = (p.ritmo / 1000) * (this.ctx.practica ? 1.25 : 1);
    const luz = this.ctx.practica ? 1 : p.luz;
    let t = 0.7;
    for (const indice of this.secuencia) {
      this.despues(t, () => this.sonar(indice, luz));
      this.despues(t + intervalo * 0.72, () => this.apagar(this.pulsadores[indice]!));
      t += intervalo;
    }
    this.despues(t + 0.2, () => this.turno());
  }

  private turno(): void {
    this.fase = 'respuesta';
    this.pista.text = this.ctx.practica ? 'Tu turno: repite la serie' : 'Tu turno';
    this.tiempoGuia = 0;
    this.ctx.marcarEstimulo();
    const limite = (this.secuencia.length * 2.5 + 3) * this.ctx.factorTiempo;
    if (!this.ctx.practica) this.idLimite = this.despues(limite, () => this.fallar(null));
  }

  /** Pulsador bajo un punto del tablero (o -1). */
  private pulsadorEn(x: number, y: number): number {
    let mejor = -1;
    let distancia = this.radio + 26;
    for (let i = 0; i < this.cuantos; i++) {
      const p = this.pulsadores[i]!;
      const d = Math.hypot(p.x - x, p.y - y);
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
    if (e.tipo === 'abajo') indice = this.pulsadorEn(e.x, e.y);
    else if (e.tipo === 'tecla' && e.caracter !== '') {
      const k = TECLAS.indexOf(e.caracter);
      if (k >= 0 && k < this.cuantos) indice = k;
    }
    if (indice >= 0) this.pulsar(indice);
  }

  private pulsar(indice: number): void {
    const p = this.pulsadores[indice]!;
    if (indice !== this.secuencia[this.paso]) {
      this.fallar(p);
      return;
    }
    // Acierto parcial: el pulsador suena y se ilumina (al responder siempre hay luz).
    this.ctx.sonido.tecla(indice, p.x);
    this.encender(p, 1);
    this.despues(0.22, () => this.apagar(p));
    this.ctx.fx.anillo(p.x, p.y, p.color, this.radio * 1.5, 0.35);
    this.paso++;
    this.tiempoGuia = 0;
    this.guia.clear();
    if (this.paso >= this.secuencia.length) this.completar(p);
  }

  private completar(ultimo: Pulsador): void {
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    const n = this.secuencia.length;
    this.amplitudMax = Math.max(this.amplitudMax, n);
    this.sumaAmplitud += n;
    this.completadas++;
    this.pista.text = '';
    // El aviso de acierto espera a que termine de sonar el último tono.
    this.despues(0.3, () => {
      this.marcador.acierto({ peso: n / 3, x: ultimo.x, y: ultimo.y });
      // La serie entera recorre el anillo en un destello (sin sonido).
      this.secuencia.forEach((indice, k) => {
        this.despues(k * 0.05, () => this.encender(this.pulsadores[indice]!, 1));
        this.despues(k * 0.05 + 0.2, () => this.apagar(this.pulsadores[indice]!));
      });
    });
    this.cerrar(1.15);
  }

  /** Fallo: `tocado` es el pulsador equivocado (null si se agotó el tiempo). */
  private fallar(tocado: Pulsador | null): void {
    if (this.fase !== 'respuesta') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.guia.clear();
    if (tocado) {
      const r = this.radio;
      tocado.marca.clear().circle(0, 0, r + 9).stroke({ width: 7, color: FALLO });
      dibujarMarca(tocado.marca, 'mal', 0, 0, r * 0.42, FALLO);
      this.marcador.fallo({ x: tocado.x, y: tocado.y });
    } else {
      this.marcador.fallo({ tipo: 'omision' });
    }
    this.pista.text = 'Así sonaba';
    // Se repite la serie correcta, deprisa y con luz.
    let t = 0.8;
    for (const indice of this.secuencia) {
      this.despues(t, () => this.sonar(indice, 1, 0.8));
      this.despues(t + 0.2, () => this.apagar(this.pulsadores[indice]!));
      t += 0.3;
    }
    this.cerrar(t + 0.45);
  }

  private cerrar(espera: number): void {
    this.despues(espera, () => {
      for (let i = 0; i < this.cuantos; i++) this.pulsadores[i]!.marca.clear();
      this.pista.text = '';
      this.ctx.seguir(0.35, () => this.nuevoEnsayo());
    });
  }

  override update(dt: number): void {
    // En la práctica, un halo señala el pulsador que toca (se enseña la mecánica, no la memoria).
    if (this.fase === 'respuesta' && this.ctx.practica) {
      this.tiempoGuia += dt;
      const p = this.pulsadores[this.secuencia[this.paso]!];
      if (p) {
        const pulso = 0.5 + 0.5 * Math.sin(this.tiempoGuia * 5);
        this.guia
          .clear()
          .circle(p.x, p.y, this.radio + 14 + 6 * pulso)
          .stroke({ width: 5, color: p.color, alpha: 0.35 + 0.5 * pulso });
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
