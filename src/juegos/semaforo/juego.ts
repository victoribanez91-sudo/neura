/**
 * Semáforo: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import { Sprite, type Graphics, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { dibujarFigura, dibujarMarca } from '../../motor/figuras';
import { TR_MINIMO } from '../../motor/marcador';
import { ACIERTO, APAGADO, COLORES, FALLO, FONDO, TENUE, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { aspectoAlto, huecoAlto, type ParamsSemaforo } from './definicion';

/** Radio de la señal (unidades del tablero). */
const RADIO = 125;

export default class Semaforo extends JuegoBase<ParamsSemaforo> {
  private halo!: Sprite;
  private gBase!: Graphics;
  private gSenal!: Graphics;
  private gMarca!: Graphics;
  private pista!: Text;
  private verde = 0;
  private rojo = 0;

  private fase: 'hueco' | 'senal' = 'hueco';
  private clase: 'paso' | 'alto' = 'paso';
  /** Señal de alto tardía: empieza como paso y cambia un instante después. */
  private tardia = false;
  private cambiada = false;
  private respondida = false;
  private numero = 0;
  /** Plazo de respuesta de la señal en curso (ms). */
  private ventana = 0;
  private idVentana = 0;
  private idCambio = 0;
  /** Instante (tiempo de juego) en que se fue una señal de paso sin respuesta. */
  private tCierrePaso = -10;
  private avisadoTardias = false;
  private x = 0;
  private y = 0;

  private altos = 0;
  private toquesEnAlto = 0;
  private sumaTrPaso = 0;
  private nTrPaso = 0;

  init(): void {
    this.verde = colorDe(COLORES[2]!, this.ctx.daltonico);
    this.rojo = colorDe(COLORES[0]!, this.ctx.daltonico);
    this.gBase = this.grafico();
    this.halo = new Sprite(this.ctx.texturas.brillo);
    this.halo.anchor.set(0.5);
    this.halo.blendMode = 'add';
    this.halo.scale.set((RADIO * 4.4) / 256);
    this.halo.alpha = 0;
    this.raiz.addChild(this.halo);
    this.gSenal = this.grafico();
    this.gSenal.visible = false;
    this.gMarca = this.grafico();
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE, anchoMax: 900 });
    this.disponer();
    this.despues(0.8, () => this.senal());
  }

  private disponer(): void {
    const { cx, cy, ancho, alto } = this.ctx;
    this.gBase.position.set(cx, cy - alto * 0.03);
    this.gBase.clear().circle(0, 0, RADIO * 0.92).stroke({ width: 4, color: APAGADO, alpha: 0.55 });
    this.gBase.circle(0, 0, 7).fill({ color: APAGADO });
    this.pista.position.set(cx, alto - 66);
    this.pista.style.wordWrapWidth = Math.min(900, ancho - 80);
    if (this.fase === 'senal') {
      // Si el tablero encoge con una señal a la vista, se queda dentro.
      const m = RADIO + 40;
      this.x = Math.min(Math.max(this.x, m), ancho - m);
      this.y = Math.min(Math.max(this.y, m), alto - m - 110);
    } else {
      this.x = cx;
      this.y = cy - alto * 0.03;
    }
    this.colocar();
  }

  private colocar(): void {
    this.halo.position.set(this.x, this.y);
    this.gSenal.position.set(this.x, this.y);
    this.gMarca.position.set(this.x, this.y);
  }

  override resize(): void {
    this.disponer();
  }

  /** Dibuja la señal: de paso (círculo verde) o de alto (otra forma, según el parecido del nivel). */
  private dibujar(tipo: 'paso' | 'alto'): void {
    const g = this.gSenal;
    const r = RADIO;
    g.clear();
    if (tipo === 'paso') {
      g.circle(0, 0, r).fill({ color: this.verde });
      this.halo.tint = this.verde;
      return;
    }
    const parecido = this.ctx.practica ? 0 : this.p.parecido;
    const aspecto = aspectoAlto(parecido);
    if (aspecto === 'hexagono-rojo') {
      // Alto clásico: otra forma, otro color y una barra, como una señal de prohibido.
      dibujarFigura(g, 'hexagono', 0, 0, r * 1.04, this.rojo);
      g.roundRect(-r * 0.5, -r * 0.11, r, r * 0.22, r * 0.11).fill({ color: 0xffffff, alpha: 0.92 });
      this.halo.tint = this.rojo;
    } else if (aspecto === 'hexagono-verde') {
      // Mismo color que la de paso: solo la forma la delata.
      dibujarFigura(g, 'hexagono', 0, 0, r * 1.04, this.verde);
      this.halo.tint = this.verde;
    } else {
      // Círculo verde con un hueco en el centro que se cierra con el nivel.
      g.circle(0, 0, r).fill({ color: this.verde });
      g.circle(0, 0, r * huecoAlto(parecido)).fill({ color: FONDO });
      this.halo.tint = this.verde;
    }
  }

  /** Presenta la señal siguiente. */
  private senal(): void {
    if (this.ctx.agotado) return;
    if (this.fase === 'senal') this.cerrar();
    const p = this.p;
    const practica = this.ctx.practica;
    this.numero++;

    // En la práctica: dos de paso y una de alto, y después al azar.
    let esPaso: boolean;
    if (practica && this.numero <= 3) esPaso = this.numero !== 3;
    else esPaso = this.azar.probabilidad(practica ? 0.65 : p.paso);
    this.clase = esPaso ? 'paso' : 'alto';
    this.tardia = !esPaso && !practica && this.azar.probabilidad(p.tardias);
    this.cambiada = false;
    this.respondida = false;
    if (!esPaso && !this.tardia) this.altos++;

    const disperso = p.disperso && !practica;
    if (disperso) {
      const m = RADIO + 40;
      this.x = this.azar.rango(m, this.ctx.ancho - m);
      this.y = this.azar.rango(m, this.ctx.alto - m - 110);
    } else {
      this.x = this.ctx.cx;
      this.y = this.ctx.cy - this.ctx.alto * 0.03;
    }
    this.colocar();
    this.gBase.visible = !disperso;

    this.dibujar(this.tardia ? 'paso' : this.clase);
    this.ctx.anim.parar(this.gSenal);
    this.ctx.anim.parar(this.halo);
    this.ctx.anim.parar(this.gMarca);
    this.gSenal.alpha = 1;
    this.gSenal.scale.set(1);
    this.gSenal.visible = true;
    this.halo.alpha = 0.45;
    this.gMarca.clear();
    this.ctx.marcarEstimulo();
    this.fase = 'senal';
    this.ventana = p.ventana * this.ctx.factorTiempo;

    if (practica) {
      // Sin prisa: la de paso espera al toque; la de alto se retira sola al cabo de un momento.
      this.pista.text = esPaso ? 'Círculo verde: ¡toca!' : 'Señal de alto: no toques';
      if (!esPaso) this.idVentana = this.despues(1.7, () => this.cerrar());
      return;
    }
    if (p.tardias > 0 && !this.avisadoTardias) {
      this.avisadoTardias = true;
      this.ctx.indicacion('Algunas señales cambian a ALTO: frena a tiempo');
    }
    this.idVentana = this.despues(this.ventana / 1000, () => this.cerrar());
    if (this.tardia) this.idCambio = this.despues(p.retardo / 1000, () => this.cambiar());
    // El ritmo varía un poco para que no se pueda responder «de memoria».
    const intervalo = Math.max(p.intervalo * this.ctx.factorTiempo * this.azar.rango(0.85, 1.2), this.ventana + 280);
    this.ctx.seguir(intervalo / 1000, () => this.senal());
  }

  /** Una señal tardía deja de ser de paso y se convierte en alto. */
  private cambiar(): void {
    if (this.fase !== 'senal' || this.respondida) return;
    this.cambiada = true;
    this.altos++;
    this.dibujar('alto');
  }

  /** ¿La señal en curso pide frenar ahora mismo? */
  private esAlto(): boolean {
    return this.clase === 'alto' && (!this.tardia || this.cambiada);
  }

  /** Retira la señal de la vista con un fundido. */
  private retirar(segundos: number): void {
    this.animar(this.gSenal, { alpha: 0 }, segundos);
    this.animar(this.halo, { alpha: 0 }, segundos);
  }

  /** Se acaba el plazo de la señal sin respuesta (o se cierra una ya respondida). */
  private cerrar(): void {
    if (this.fase !== 'senal') return;
    this.fase = 'hueco';
    this.ctx.cancelar(this.idVentana);
    this.ctx.cancelar(this.idCambio);
    if (!this.respondida) {
      if (this.esAlto()) {
        // Inhibición correcta: cuenta como acierto, sin sonido y con una marca discreta.
        this.marcador.acierto({ callado: true });
        dibujarMarca(this.gMarca, 'bien', 0, 0, RADIO * 0.3, ACIERTO, 0.9);
        this.gMarca.alpha = 1;
        this.animar(this.gMarca, { alpha: 0 }, 0.3, { retardo: 0.25 });
        this.gSenal.alpha = 0.3;
      } else {
        this.tCierrePaso = this.ctx.t;
        this.marcador.fallo({ tipo: 'omision', x: this.x, y: this.y });
        this.gSenal.alpha = 0.35;
      }
    }
    this.retirar(0.2);
    if (this.ctx.practica) {
      this.pista.text = '';
      this.ctx.seguir(0.9, () => this.senal());
    }
  }

  onInput(e: Entrada): void {
    const responde = e.tipo === 'abajo' || (e.tipo === 'tecla' && (e.codigo === 'Space' || e.codigo === 'Enter'));
    if (!responde) return;

    if (this.fase !== 'senal') {
      // Toque sin señal a la vista. Si acaba de irse una de paso es una respuesta tardía, que
      // ya ha contado como omisión; si no, es un toque a destiempo.
      if (this.ctx.t - this.tCierrePaso > 0.35) this.marcador.anticipada();
      return;
    }
    if (this.respondida) return;

    const tr = this.ctx.tr(e);
    if (tr < TR_MINIMO) {
      // Demasiado pronto para ser una reacción a ESTA señal: no cuenta ni a favor ni en contra.
      this.marcador.anticipada();
      if (!this.ctx.practica) {
        this.respondida = true;
        this.gSenal.alpha = 0.4;
      }
      return;
    }
    this.respondida = true;
    this.ctx.cancelar(this.idCambio);

    if (this.esAlto()) {
      this.toquesEnAlto++;
      this.marcador.fallo({ tipo: 'comision', x: this.x, y: this.y });
      // Además del color, una aspa: el fallo nunca se indica solo con rojo.
      dibujarMarca(this.gMarca, 'mal', 0, 0, RADIO * 0.5, FALLO);
      this.gMarca.alpha = 1;
      this.animar(this.gMarca, { alpha: 0 }, 0.3, { retardo: 0.3 });
      this.cerrar();
      return;
    }

    // Señal de paso (o tardía respondida antes de cambiar, que a todos los efectos era de paso).
    if (!this.marcador.trInvalido) {
      this.sumaTrPaso += tr;
      this.nTrPaso++;
    }
    this.marcador.acierto({ tr, limite: this.ventana, x: this.x, y: this.y });
    this.fase = 'hueco';
    this.ctx.cancelar(this.idVentana);
    this.animar(this.gSenal, { escala: 1.22, alpha: 0 }, 0.18);
    this.animar(this.halo, { alpha: 0 }, 0.25);
    if (this.ctx.practica) {
      this.pista.text = '';
      this.ctx.seguir(0.9, () => this.senal());
    }
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.altos > 0) extra.falsasAlarmas = this.toquesEnAlto / this.altos;
    if (this.nTrPaso >= 3) extra.trPaso = this.sumaTrPaso / this.nTrPaso;
    return { extra };
  }
}
