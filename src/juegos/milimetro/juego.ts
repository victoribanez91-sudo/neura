/**
 * Al milímetro: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 *
 * Rigor de medición: el movimiento empieza en un fotograma concreto (`marcarEstimulo`) y el
 * punto se dibuja siempre a partir del tiempo transcurrido desde entonces (nunca acumulando
 * incrementos). El cruce ocurre exactamente `duracion` ms después, así que el error de la
 * respuesta es `ctx.tr(e) − duracion`. Si durante el ensayo hay una pausa o un tirón que
 * desincroniza lo que se ve de lo que se mide, el ensayo se anula en vez de puntuarse mal.
 */
import { Sprite, type Container, type Graphics, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { ACIERTO, APAGADO, AVISO, BORDE, FALLO, PANEL, PANEL_CLARO, TENUE, TINTA } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { finura, pesoDeError, textoDeError, type ParamsMilimetro } from './definicion';

/** Fracción de la pista en la que está la línea (el resto es lo que el punto recorre después). */
const META = 0.7;
const RADIO = 24;
/** Direcciones posibles de la pista (radianes): las cuatro rectas y cuatro diagonales. */
const DIRECCIONES = [0, Math.PI, Math.PI / 2, -Math.PI / 2, 0.6, Math.PI - 0.6, -0.6, Math.PI + 0.6];
/** Desajuste máximo (ms) entre el reloj real y el de juego antes de anular el ensayo. */
const DESFASE_MAX = 45;

export default class Milimetro extends JuegoBase<ParamsMilimetro> {
  private pista!: Container;
  private gPista!: Graphics;
  private halo!: Sprite;
  private punto!: Sprite;
  private gCortina!: Graphics;
  private gMeta!: Graphics;
  private gHuella!: Graphics;
  private rotuloError!: Text;
  private ayuda!: Text;

  private fase: 'listo' | 'moviendo' | 'resultado' = 'resultado';
  private ensayo = 0;
  private angulo = 0;
  /** Longitud de la pista (unidades). */
  private largo = 1000;
  /** Tiempo hasta el cruce en este ensayo (ms). */
  private duracion = 2000;
  private tolerancia = 100;
  private oculto = 0;
  /** Arranque del movimiento, en tiempo de juego (s) y en el reloj real (ms). */
  private tInicio = 0;
  private ahoraInicio = 0;
  private anulado = false;
  private idArranque = 0;
  private idOmision = 0;
  /** Posición de la línea en el tablero (para el sonido y las partículas). */
  private metaX = 0;
  private metaY = 0;

  private respuestas = 0;
  private sumaAbsoluto = 0;
  private sumaSigno = 0;
  private sumaFinura = 0;

  init(): void {
    this.pista = this.contenedor();
    this.gPista = this.grafico(this.pista);
    this.halo = new Sprite(this.ctx.texturas.brillo);
    this.halo.anchor.set(0.5);
    this.halo.blendMode = 'add';
    this.halo.tint = this.ctx.color;
    this.halo.scale.set((RADIO * 6) / 256);
    this.halo.visible = false;
    this.punto = new Sprite(this.ctx.texturas.disco);
    this.punto.anchor.set(0.5);
    this.punto.scale.set((RADIO * 2) / 248);
    this.punto.visible = false;
    this.pista.addChild(this.halo, this.punto);
    this.gCortina = this.grafico(this.pista);
    this.gMeta = this.grafico(this.pista);
    this.gHuella = this.grafico(this.pista);
    this.rotuloError = this.texto('', { tam: 68, peso: '800' });
    this.ayuda = this.texto('', { tam: 38, peso: '500', color: TENUE, anchoMax: 900 });
    this.angulo = this.ctx.vertical ? Math.PI / 2 : 0;
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto, cx } = this.ctx;
    this.pista.position.set(cx, 170 + (alto - 320) / 2);
    this.rotuloError.position.set(cx, 96);
    this.ayuda.position.set(cx, alto - 70);
    this.ayuda.style.wordWrapWidth = Math.min(1400, ancho - 80);
    this.medirPista();
    this.dibujarPista();
  }

  override resize(): void {
    this.disponer();
    // La huella del ensayo anterior ya no cuadra con la pista nueva.
    this.gHuella.clear();
  }

  /** La pista más larga que cabe en su zona con la dirección de este ensayo. */
  private medirPista(): void {
    const w = this.ctx.ancho - 120;
    const h = this.ctx.alto - 320;
    const c = Math.abs(Math.cos(this.angulo));
    const s = Math.abs(Math.sin(this.angulo));
    const cabe = Math.min(c > 0.01 ? w / c : Infinity, s > 0.01 ? h / s : Infinity);
    this.largo = Math.max(300, Math.min(1500, cabe * 0.94));
    this.pista.rotation = this.angulo;
    // Punto del tablero desde el que salen el sonido, las partículas y los puntos: un poco
    // por encima de la línea, para no taparla.
    const xm = (META - 0.5) * this.largo;
    this.metaX = this.pista.position.x + xm * Math.cos(this.angulo);
    this.metaY = this.pista.position.y + xm * Math.sin(this.angulo) - 60;
  }

  /** Dibuja carril, línea de meta, franja de acierto y cortina (en coordenadas de la pista). */
  private dibujarPista(): void {
    const L = this.largo;
    const x0 = -L / 2;
    const xm = x0 + META * L;
    const color = this.ctx.color;

    const g = this.gPista;
    g.clear();
    g.roundRect(x0, -7, L, 14, 7).fill({ color: PANEL_CLARO, alpha: 0.95 });
    g.circle(x0, 0, 11).fill({ color: APAGADO });

    const c = this.gCortina;
    c.clear();
    if (this.oculto > 0) {
      // La cortina tapa el tramo final hasta la línea y todo lo que hay después.
      const xc = x0 + META * L * (1 - this.oculto);
      const fin = x0 + L + 34;
      c.roundRect(xc, -78, fin - xc, 156, 24).fill({ color: PANEL });
      c.roundRect(xc, -78, fin - xc, 156, 24).stroke({ width: 3, color: BORDE });
      for (let x = xc + 30; x < fin - 56; x += 46) {
        c.moveTo(x, 44).lineTo(x + 30, -44).stroke({ width: 3, color: BORDE, alpha: 0.55, cap: 'round' });
      }
    }

    // La línea y la franja de acierto van por encima de la cortina: siempre se ve dónde está la meta.
    const m = this.gMeta;
    m.clear();
    const semi = Math.max(3, ((META * L) / this.duracion) * this.tolerancia);
    m.roundRect(xm - semi, -40, semi * 2, 80, Math.min(semi, 12)).fill({ color, alpha: 0.2 });
    m.moveTo(xm, -92).lineTo(xm, 92).stroke({ width: 6, color, cap: 'round' });
    m.poly([xm - 17, -114, xm + 17, -114, xm, -94], true).fill({ color });
    m.poly([xm - 17, 114, xm + 17, 114, xm, 94], true).fill({ color });
  }

  private colocarPunto(s: number): void {
    const x = -this.largo / 2 + Math.min(Math.max(s, 0), this.largo);
    this.punto.position.set(x, 0);
    this.halo.position.set(x, 0);
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    this.ensayo++;
    // Con dirección fija, la pista sigue el lado largo del tablero (hacia abajo en el móvil).
    this.angulo = p.direcciones && !this.ctx.practica ? this.azar.elegir(DIRECCIONES) : this.ctx.vertical ? Math.PI / 2 : 0;
    // Cada recorrido dura distinto: no se puede aprender el ritmo, hay que mirar el punto.
    this.duracion = p.recorrido * this.azar.rango(0.75, 1.25) * (this.ctx.practica ? 1.15 : 1);
    this.tolerancia = p.tolerancia * this.ctx.factorTiempo;
    this.oculto = this.ctx.practica ? 0 : p.oculto;
    this.medirPista();
    this.dibujarPista();
    this.gHuella.clear();
    this.ctx.anim.parar(this.gCortina);
    this.gCortina.alpha = 1;
    this.rotuloError.text = '';

    this.colocarPunto(0);
    this.punto.tint = TINTA;
    this.punto.visible = true;
    this.punto.alpha = 0;
    this.halo.visible = true;
    this.halo.alpha = 0;
    this.animar(this.punto, { alpha: 1 }, 0.2);
    this.animar(this.halo, { alpha: 0.7 }, 0.2);

    this.ayuda.text = this.ctx.practica
      ? 'Toca justo cuando el punto cruce la línea'
      : this.oculto > 0 && this.ensayo <= 2
        ? 'El punto se esconde: calcula cuándo llega a la línea'
        : '';
    this.fase = 'listo';
    // La salida tampoco es previsible.
    this.idArranque = this.despues(this.azar.rango(0.5, 1), () => this.arrancar());
  }

  private arrancar(): void {
    if (this.fase !== 'listo') return;
    this.fase = 'moviendo';
    this.ctx.anim.parar(this.punto);
    this.ctx.anim.parar(this.halo);
    this.punto.alpha = 1;
    this.halo.alpha = 0.7;
    this.ctx.marcarEstimulo();
    this.tInicio = this.ctx.t;
    this.ahoraInicio = this.ctx.ahora;
    this.anulado = false;
    this.ctx.sonido.efecto('tic', { pan: this.ctx.sonido.pan(this.metaX) });
    this.idOmision = this.despues((this.duracion + 500) / 1000, () => this.sinRespuesta());
  }

  override update(): void {
    if (this.fase !== 'moviendo') return;
    // Lo que se ve (tiempo de juego) y lo que se mide (reloj real) deben ir a la par.
    const desfase = this.ctx.ahora - this.ahoraInicio - (this.ctx.t - this.tInicio) * 1000;
    if (desfase > DESFASE_MAX || desfase < -DESFASE_MAX) this.anulado = true;
  }

  override render(): void {
    if (this.fase !== 'moviendo') return;
    const ms = (this.ctx.t - this.tInicio) * 1000;
    const s = (META * this.largo * ms) / this.duracion;
    this.colocarPunto(s);
    // Al final de la pista el punto se desvanece.
    const resto = this.largo - s;
    const alfa = resto < 60 ? Math.max(0, resto / 60) : 1;
    this.punto.alpha = alfa;
    this.halo.alpha = 0.7 * alfa;
  }

  onInput(e: Entrada): void {
    const responde = e.tipo === 'abajo' || (e.tipo === 'tecla' && (e.codigo === 'Space' || e.codigo === 'Enter'));
    if (!responde) return;

    if (this.fase === 'listo') {
      // Ha tocado antes de que el punto salga: se vuelve a esperar la salida.
      this.ctx.cancelar(this.idArranque);
      this.marcador.anticipada();
      this.idArranque = this.despues(this.azar.rango(0.6, 1.1), () => this.arrancar());
      return;
    }
    if (this.fase !== 'moviendo') return;

    this.ctx.cancelar(this.idOmision);
    const tr = this.ctx.tr(e);
    if (this.anulado || this.marcador.trInvalido || tr < 0) {
      this.anular();
      return;
    }
    this.resolver(tr - this.duracion, tr);
  }

  /** Cierra el ensayo con una respuesta: `error` en ms (negativo = antes de tiempo). */
  private resolver(error: number, tr: number): void {
    this.fase = 'resultado';
    const tol = this.tolerancia;
    const dentro = Math.abs(error) <= tol;
    const color = dentro ? ACIERTO : Math.abs(error) <= tol * 2 ? AVISO : FALLO;

    // Se enseña dónde estaba de verdad el punto al responder (también si iba tapado).
    const L = this.largo;
    const s = (META * L * tr) / this.duracion;
    this.colocarPunto(s);
    this.punto.alpha = 1;
    this.punto.tint = color;
    this.halo.alpha = 0.7;
    this.animar(this.gCortina, { alpha: 0.16 }, 0.2);
    const x = this.punto.position.x;
    const xm = -L / 2 + META * L;
    const h = this.gHuella;
    h.clear();
    h.circle(x, 0, RADIO + 12).stroke({ width: 5, color });
    if (Math.abs(x - xm) > 8) {
      // Un trazo une el punto con la línea: es lo que faltaba o lo que sobraba.
      h.moveTo(xm, 58).lineTo(x, 58).stroke({ width: 5, color, cap: 'round' });
      h.moveTo(x, 46).lineTo(x, 70).stroke({ width: 5, color, cap: 'round' });
    }

    this.rotuloError.text = textoDeError(error);
    this.rotuloError.style.fill = color;
    this.rotuloError.scale.set(0.8);
    this.animar(this.rotuloError, { escala: 1 }, 0.2);
    if (this.ctx.practica) this.ayuda.text = dentro ? '' : 'Casi: espera a que el punto esté sobre la línea';

    this.respuestas++;
    this.sumaAbsoluto += Math.abs(error);
    this.sumaSigno += error;
    this.sumaFinura += finura(error, tol);
    if (dentro) this.marcador.acierto({ peso: pesoDeError(error, tol), x: this.metaX, y: this.metaY });
    else this.marcador.fallo({ x: this.metaX, y: this.metaY });
    this.ctx.seguir(1.1, () => this.nuevoEnsayo());
  }

  /** El punto ha pasado de largo sin respuesta. */
  private sinRespuesta(): void {
    if (this.fase !== 'moviendo') return;
    if (this.anulado || this.marcador.trInvalido) {
      this.anular();
      return;
    }
    this.fase = 'resultado';
    this.punto.visible = false;
    this.halo.visible = false;
    if (this.ctx.practica) {
      // En la práctica no cuenta: se repite con la pista más clara.
      this.ayuda.text = 'Toca la pantalla cuando el punto cruce la línea';
      this.ctx.seguir(0.6, () => this.nuevoEnsayo());
      return;
    }
    this.animar(this.gCortina, { alpha: 0.16 }, 0.2);
    this.rotuloError.text = 'Sin respuesta';
    this.rotuloError.style.fill = AVISO;
    this.marcador.fallo({ tipo: 'omision', x: this.metaX, y: this.metaY });
    this.ctx.seguir(0.9, () => this.nuevoEnsayo());
  }

  /** Una pausa o un tirón han roto la sincronía del ensayo: no se puntúa. */
  private anular(): void {
    this.fase = 'resultado';
    this.punto.visible = false;
    this.halo.visible = false;
    this.rotuloError.text = 'Ensayo anulado';
    this.rotuloError.style.fill = TENUE;
    this.ctx.seguir(0.7, () => this.nuevoEnsayo());
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.respuestas === 0) return { extra };
    if (this.respuestas >= 3) {
      extra.errorAbsoluto = this.sumaAbsoluto / this.respuestas;
      extra.sesgo = this.sumaSigno / this.respuestas;
    }
    // Aquí «velocidad» es finura: lo cerca del instante exacto que caen las respuestas.
    return { extra, velocidad: this.sumaFinura / this.respuestas };
  }
}
