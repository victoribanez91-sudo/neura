/**
 * Rotación: lógica y escena. Ver `definicion.ts` para la tarea, las figuras y la curva.
 */
import { Container, Graphics, type Text } from 'pixi.js';
import { suave } from '../../motor/animacion';
import { JuegoBase } from '../../motor/base';
import { repartir } from '../../motor/disposicion';
import type { BarraTiempo, Boton } from '../../motor/kit';
import { ACIERTO, BORDE, FALLO, PANEL, TENUE, aclarar } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { regresionLineal } from '../../nucleo/estadistica';
import { generarFiguraQuiral, girosPosibles, medidas, type Celda, type ParamsRotacion } from './definicion';

const ANCHO_BARRA = 600;
const OSCURO = 0x0b0d14;

/** Un recuadro con una figura que puede girar sobre su centro. */
interface Panel {
  caja: Container;
  marco: Graphics;
  giro: Container;
  g: Graphics;
}

function radianes(grados: number): number {
  return (grados * Math.PI) / 180;
}

export default class Rotacion extends JuegoBase<ParamsRotacion> {
  private referencia!: Panel;
  private comparada!: Panel;
  private botonEspejo!: Boton;
  private botonIgual!: Boton;
  private barra!: BarraTiempo;
  private ayuda!: Text;
  private lado = 400;

  private fase: 'espera' | 'respuesta' | 'pausa' = 'espera';
  private ensayo = 0;
  private figura: Celda[] = [];
  private medida = { ancho: 1, alto: 1, radio: 1 };
  /** La segunda figura es el reflejo de la primera (si no, es la misma). */
  private esEspejo = false;
  /** Giro de la referencia y giro añadido a la segunda figura (grados, con signo). */
  private anguloRef = 0;
  private delta = 0;
  private limite = 0;
  private idLimite = 0;
  private tEnsayo = 0;

  // Para la pendiente tiempo/ángulo: ensayos «igual» acertados.
  private angulos: number[] = [];
  private tiempos: number[] = [];
  private ensayosEspejo = 0;
  private aciertosEspejo = 0;

  init(): void {
    this.referencia = this.crearPanel();
    this.comparada = this.crearPanel();
    this.barra = this.ctx.ui.barraTiempo(ANCHO_BARRA, this.ctx.color);
    this.barra.visible = false;
    this.ayuda = this.texto('', { tam: 38, peso: '500', color: TENUE, anchoMax: 900 });
    this.botonEspejo = this.boton({
      id: 'espejo',
      texto: 'Espejo',
      teclas: ['ArrowLeft', 'KeyA'],
      atajo: '←',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
    });
    this.botonIgual = this.boton({
      id: 'igual',
      texto: 'Igual',
      teclas: ['ArrowRight', 'KeyD'],
      atajo: '→',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
    });
    this.disponer();
    this.activar(false);
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private crearPanel(): Panel {
    const caja = this.contenedor();
    const marco = new Graphics();
    const giro = new Container();
    const g = new Graphics();
    giro.addChild(g);
    caja.addChild(marco, giro);
    caja.visible = false;
    return { caja, marco, giro, g };
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const { estimulo, botones } = repartir(ancho, alto, vertical ? 200 : 160, { anchoMaxBotones: 1000 });
    const hueco = 28;
    const w = (botones.w - hueco) / 2;
    this.botonEspejo.colocar(botones.x + w / 2, botones.y + botones.h / 2, w, botones.h);
    this.botonIgual.colocar(botones.x + w + hueco + w / 2, botones.y + botones.h / 2, w, botones.h);

    // Las dos figuras, lado a lado si el tablero es apaisado y una sobre otra si es vertical.
    const zx = estimulo.x;
    const zy = estimulo.y + 40;
    const zw = estimulo.w;
    const zh = estimulo.h - 120;
    const apaisado = zw >= zh;
    const separacion = 50;
    this.lado = Math.max(
      160,
      Math.min(apaisado ? (zw - separacion) / 2 : zw, apaisado ? zh : (zh - separacion) / 2, apaisado ? 520 : 640),
    );
    const cx = zx + zw / 2;
    const cy = zy + zh / 2;
    const d = (this.lado + separacion) / 2;
    this.referencia.caja.position.set(apaisado ? cx - d : cx, apaisado ? cy : cy - d);
    this.comparada.caja.position.set(apaisado ? cx + d : cx, apaisado ? cy : cy + d);
    this.barra.position.set(cx, zy + zh + 30);
    this.barra.scale.x = Math.min(ANCHO_BARRA, zw * 0.7) / ANCHO_BARRA;
    this.ayuda.position.set(cx, zy + zh + 76);
    this.ayuda.style.wordWrapWidth = Math.min(900, ancho - 80);

    this.pintarMarco(this.referencia, null);
    this.pintarMarco(this.comparada, null);
    if (this.figura.length > 0) {
      this.pintarFigura(this.referencia, false);
      this.pintarFigura(this.comparada, this.esEspejo);
    }
  }

  override resize(): void {
    this.disponer();
  }

  private activar(si: boolean): void {
    this.botonEspejo.activo = si;
    this.botonIgual.activo = si;
  }

  private pintarMarco(panel: Panel, estado: 'acierto' | 'fallo' | null): void {
    const L = this.lado;
    panel.marco.clear();
    panel.marco.roundRect(-L / 2, -L / 2, L, L, L * 0.1).fill({ color: PANEL, alpha: 0.7 });
    panel.marco.roundRect(-L / 2, -L / 2, L, L, L * 0.1).stroke({
      width: estado ? 7 : 3,
      color: estado === 'acierto' ? ACIERTO : estado === 'fallo' ? FALLO : BORDE,
    });
  }

  /**
   * Dibuja la figura centrada en su panel, con el tamaño justo para que quepa gire como
   * gire. Una casilla lleva un punto: ayuda a orientarse sin dar la respuesta.
   */
  private pintarFigura(panel: Panel, espejo: boolean): void {
    const m = this.medida;
    const lado = (this.lado * 0.43) / m.radio;
    const hueco = lado * 0.08;
    const color = aclarar(this.ctx.color, 0.18);
    const g = panel.g;
    g.clear();
    for (let i = 0; i < this.figura.length; i++) {
      const c = this.figura[i]!;
      let x = (c.x + 0.5 - m.ancho / 2) * lado;
      const y = (c.y + 0.5 - m.alto / 2) * lado;
      if (espejo) x = -x;
      g.roundRect(x - lado / 2 + hueco / 2, y - lado / 2 + hueco / 2, lado - hueco, lado - hueco, lado * 0.2).fill({ color });
      if (i === 0) g.circle(x, y, lado * 0.17).fill({ color: OSCURO, alpha: 0.85 });
    }
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    this.ensayo++;
    this.figura = generarFiguraQuiral(this.azar, p.casillas);
    this.medida = medidas(this.figura);
    // En la práctica se empieza por lo fácil: la misma figura con un cuarto de vuelta.
    const primeroDePractica = this.ctx.practica && this.ensayo === 1;
    this.esEspejo = primeroDePractica ? false : this.azar.probabilidad(0.5);
    const giro = this.azar.elegir(girosPosibles(p.pasoAngulo, p.anguloMax));
    this.delta = giro >= 180 ? 180 : this.azar.signo() * giro;
    this.anguloRef =
      p.referenciaGirada && !this.ctx.practica
        ? this.azar.entero(0, Math.max(1, Math.round(360 / p.pasoAngulo)) - 1) * p.pasoAngulo
        : 0;

    for (const panel of [this.referencia, this.comparada]) {
      this.ctx.anim.parar(panel.giro);
      this.ctx.anim.parar(panel.caja);
      this.pintarMarco(panel, null);
      panel.caja.visible = true;
      panel.caja.alpha = 0;
      this.animar(panel.caja, { alpha: 1 }, 0.15);
    }
    this.pintarFigura(this.referencia, false);
    this.pintarFigura(this.comparada, this.esEspejo);
    this.referencia.giro.rotation = radianes(this.anguloRef);
    this.comparada.giro.rotation = radianes(this.anguloRef + this.delta);

    this.ctx.marcarEstimulo();
    this.fase = 'respuesta';
    this.activar(true);
    this.tEnsayo = this.ctx.t;
    this.limite = p.limite * this.ctx.factorTiempo;
    if (this.ctx.practica) {
      // Práctica: sin reloj y con el botón correcto señalado.
      this.barra.visible = false;
      this.ayuda.text = 'Gira mentalmente la segunda figura: ¿es la misma o su reflejo?';
      this.botonIgual.resaltar(!this.esEspejo);
      this.botonEspejo.resaltar(this.esEspejo);
    } else {
      this.ayuda.text = '';
      this.barra.visible = true;
      this.barra.poner(1);
      this.idLimite = this.despues(this.limite / 1000, () => this.resolver(null, null));
    }
  }

  override update(): void {
    if (this.fase === 'respuesta' && this.barra.visible) {
      this.barra.poner(1 - ((this.ctx.t - this.tEnsayo) * 1000) / this.limite);
    }
  }

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    if (this.fase !== 'respuesta') return;
    const dijoIgual = e.zona === 'igual' ? true : e.zona === 'espejo' ? false : null;
    if (dijoIgual === null) return;
    const tr = this.trValido(e);
    if (tr === null) return;
    this.resolver(dijoIgual, tr);
  }

  /** Cierra el ensayo: `dijoIgual` null = se agotó el tiempo. */
  private resolver(dijoIgual: boolean | null, tr: number | null): void {
    if (this.fase !== 'respuesta') return;
    this.fase = 'pausa';
    this.ctx.cancelar(this.idLimite);
    this.activar(false);
    this.botonIgual.resaltar(false);
    this.botonEspejo.resaltar(false);
    this.barra.visible = false;
    // Los puntos y las partículas salen del borde superior de las figuras (del panel de
    // arriba si están apiladas), para no tapar ninguna de las dos.
    const x = this.comparada.caja.position.x;
    const y = Math.min(this.referencia.caja.position.y, this.comparada.caja.position.y) - this.lado / 2;
    if (this.esEspejo) this.ensayosEspejo++;

    const acierto = dijoIgual !== null && dijoIgual === !this.esEspejo;
    let pausa = 0.25;
    if (acierto) {
      (dijoIgual ? this.botonIgual : this.botonEspejo).marcar('acierto');
      this.pintarMarco(this.comparada, 'acierto');
      if (this.esEspejo) this.aciertosEspejo++;
      else if (tr !== null && !this.marcador.trInvalido) {
        this.angulos.push(Math.abs(this.delta));
        this.tiempos.push(tr);
      }
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, x, y });
    } else {
      if (dijoIgual === null) this.marcador.fallo({ tipo: 'omision', x, y });
      else {
        (dijoIgual ? this.botonIgual : this.botonEspejo).marcar('fallo');
        this.marcador.fallo({ x, y });
      }
      this.pintarMarco(this.comparada, 'fallo');
      this.ayuda.text = this.esEspejo ? 'Era su reflejo: por más que gire, no encaja' : 'Era la misma figura, girada';
      // La segunda figura gira hasta la postura de la primera: así se ve si encajaba o no.
      this.animar(this.comparada.giro, { rot: radianes(this.anguloRef) }, this.ctx.movimientoReducido ? 0.01 : 0.5, {
        curva: suave,
      });
      pausa = 1.25;
    }
    this.ctx.seguir(pausa, () => this.nuevoEnsayo());
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.angulos.length >= 6 && new Set(this.angulos).size >= 2) {
      const pendiente = regresionLineal(this.angulos, this.tiempos).pendiente;
      if (Number.isFinite(pendiente)) extra.msPorGrado = pendiente;
    }
    if (this.ensayosEspejo >= 3) extra.precisionEspejo = this.aciertosEspejo / this.ensayosEspejo;
    return { extra };
  }
}
