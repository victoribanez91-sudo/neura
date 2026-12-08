/**
 * Lluvia de cálculos: lógica y escena. Ver `definicion.ts` para la tarea y la curva.
 *
 * Las gotas salen de una reserva creada al empezar y su posición se calcula siempre del
 * tiempo de juego transcurrido desde que nacieron. Cada gota guarda el instante en que se
 * pintó (reloj real): el tiempo de respuesta de una operación se mide desde SU aparición.
 */
import { Graphics, type Container, type Text } from 'pixi.js';
import { elastica } from '../../motor/animacion';
import { JuegoBase } from '../../motor/base';
import type { Boton } from '../../motor/kit';
import { TR_MINIMO } from '../../motor/marcador';
import { APAGADO, AVISO, BORDE, FALLO, PANEL, PANEL_CLARO, TENUE, TINTA } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { limitar } from '../../nucleo/estadistica';
import { MAX_CIFRAS, generarOperacion, type ParamsLluvia } from './definicion';

/** Gotas en la reserva (el máximo en pantalla es 4, más las que se están desvaneciendo). */
const GOTAS = 7;
const ALTO_GOTA = 96;
const ALTO_VISOR = 92;
/** Desajuste máximo (ms) entre el reloj real y el de juego para dar por bueno un tiempo de respuesta. */
const DESFASE_MAX = 60;
/** Tinte cálido de la gota cuando está a punto de tocar el suelo. */
const TINTE_URGENTE = 0xffc38a;
/** Disposición del teclado, por filas (como el de un teléfono). */
const FILAS: ReadonlyArray<readonly string[]> = [
  ['d1', 'd2', 'd3'],
  ['d4', 'd5', 'd6'],
  ['d7', 'd8', 'd9'],
  ['limpiar', 'd0', 'borrar'],
];

interface Gota {
  caja: Container;
  fondo: Graphics;
  rotulo: Text;
  /** En pantalla (cayendo o desvaneciéndose): no se puede reutilizar todavía. */
  ocupada: boolean;
  /** Cayendo y a la espera de su resultado. */
  activa: boolean;
  operacion: string;
  /** El resultado tal como hay que escribirlo. */
  clave: string;
  carril: number;
  x: number;
  /** Nacimiento en tiempo de juego (s) y duración de la caída (s). */
  nacimiento: number;
  caida: number;
  /** Instante en que se pintó (ms, reloj real) y desajuste entre relojes en ese momento. */
  inicioMs: number;
  desfase: number;
}

/** Icono de «borrar»: una etiqueta que apunta a la izquierda con un aspa dentro. */
function dibujarBorrar(g: Graphics, w: number, h: number): void {
  const t = Math.min(w, h) * 0.2;
  g.poly([-t * 1.5, 0, -t * 0.6, -t, t * 1.4, -t, t * 1.4, t, -t * 0.6, t], true).stroke({ width: 5, color: TINTA, join: 'round' });
  g.moveTo(-t * 0.05, -t * 0.42).lineTo(t * 0.8, t * 0.42).stroke({ width: 5, color: TINTA, cap: 'round' });
  g.moveTo(t * 0.8, -t * 0.42).lineTo(-t * 0.05, t * 0.42).stroke({ width: 5, color: TINTA, cap: 'round' });
}

export default class Lluvia extends JuegoBase<ParamsLluvia> {
  private gSuelo!: Graphics;
  private gotas: Gota[] = [];
  private visor!: Container;
  private gVisor!: Graphics;
  private cifras!: Text;
  private ayuda!: Text;
  private teclas = new Map<string, Boton>();

  // Geometría de la zona de caída (se recalcula en `disponer`).
  private zonaX = 0;
  private zonaW = 1000;
  private techo = 20;
  private suelo = 800;
  private carriles = 2;
  private visorX = 0;
  private visorAncho = 400;
  private carrilesLibres: number[] = [];

  private escrito = '';
  /** Momento (tiempo de juego) a partir del cual toca soltar otra gota. */
  private proxima = 0.6;
  /** Con el tablero vacío no se espera al ritmo: sale otra en cuanto pasa este instante. */
  private reposo = 0.5;
  /** Periodo de refresco estimado (ms), para fechar el fotograma en que se pinta cada gota. */
  private periodo = 16.7;
  private ahoraPrevio = 0;

  private sumaTR = 0;
  private nTR = 0;

  init(): void {
    this.gSuelo = this.grafico();
    for (let i = 0; i < GOTAS; i++) {
      const caja = this.contenedor();
      const fondo = new Graphics();
      const rotulo = this.ctx.ui.texto('', { tam: 56, peso: '700' });
      caja.addChild(fondo, rotulo);
      caja.visible = false;
      this.gotas.push({
        caja,
        fondo,
        rotulo,
        ocupada: false,
        activa: false,
        operacion: '',
        clave: '',
        carril: 0,
        x: 0,
        nacimiento: 0,
        caida: 1,
        inicioMs: 0,
        desfase: 0,
      });
    }
    this.visor = this.contenedor();
    this.gVisor = this.grafico(this.visor);
    this.cifras = this.texto('', { tam: 62, peso: '800', espaciado: 4 }, this.visor);
    this.ayuda = this.texto('', { tam: 38, peso: '500', color: TENUE, anchoMax: 800 });

    for (let k = 0; k <= 9; k++) {
      const id = `d${k}`;
      this.teclas.set(
        id,
        this.boton({ id, texto: String(k), teclas: [`Digit${k}`, `Numpad${k}`], ancho: 100, alto: 100, tam: 54, color: this.ctx.color }),
      );
    }
    this.teclas.set(
      'borrar',
      this.boton({ id: 'borrar', teclas: ['Backspace'], ancho: 100, alto: 100, color: this.ctx.color, dibujo: dibujarBorrar }),
    );
    this.teclas.set(
      'limpiar',
      this.boton({ id: 'limpiar', texto: 'C', teclas: ['Delete'], ancho: 100, alto: 100, tam: 46, color: this.ctx.color }),
    );

    this.disponer();
    this.pintarVisor(false);
    if (this.ctx.practica) this.ayuda.text = 'Escribe el resultado: la gota estalla sola';
    else if (!this.ctx.tactil) {
      this.ayuda.text = 'Escribe con las teclas de números';
      this.despues(6, () => {
        this.ayuda.text = '';
      });
    }
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const m = 36;
    let x0: number;
    let y0: number;
    let anchoTecla: number;
    let altoTecla: number;
    let hueco: number;
    let visorY: number;
    if (vertical) {
      // Móvil en vertical: teclado ancho abajo, al alcance de los pulgares, y el visor encima.
      hueco = 14;
      altoTecla = limitar(alto * 0.068, 104, 128);
      const anchoTeclado = Math.min(ancho - 2 * m, 760);
      anchoTecla = (anchoTeclado - 2 * hueco) / 3;
      x0 = (ancho - anchoTeclado) / 2;
      y0 = alto - m - (4 * altoTecla + 3 * hueco);
      visorY = y0 - 20 - ALTO_VISOR / 2;
      this.visorX = ancho / 2;
      this.visorAncho = anchoTeclado;
      this.zonaX = m;
      this.zonaW = ancho - 2 * m;
      this.suelo = visorY - ALTO_VISOR / 2 - 28;
    } else {
      // Apaisado: el teclado va a un lado para no comerse el tablero.
      hueco = 12;
      altoTecla = limitar((alto - 2 * m - ALTO_VISOR - 20 - 3 * hueco) / 4, 84, 128);
      anchoTecla = Math.min(140, altoTecla * 1.08);
      const anchoTeclado = 3 * anchoTecla + 2 * hueco;
      const altoBloque = ALTO_VISOR + 20 + 4 * altoTecla + 3 * hueco;
      x0 = ancho - m - anchoTeclado;
      const yBloque = Math.max(m, (alto - altoBloque) / 2);
      visorY = yBloque + ALTO_VISOR / 2;
      y0 = yBloque + ALTO_VISOR + 20;
      this.visorX = x0 + anchoTeclado / 2;
      this.visorAncho = anchoTeclado;
      this.zonaX = m;
      this.zonaW = Math.max(300, x0 - 44 - m);
      this.suelo = alto - 64;
    }
    this.techo = 20;
    for (let f = 0; f < FILAS.length; f++) {
      const fila = FILAS[f]!;
      for (let c = 0; c < fila.length; c++) {
        const b = this.teclas.get(fila[c]!);
        if (!b) continue;
        b.colocar(x0 + c * (anchoTecla + hueco) + anchoTecla / 2, y0 + f * (altoTecla + hueco) + altoTecla / 2, anchoTecla, altoTecla);
      }
    }
    this.ctx.anim.parar(this.visor);
    this.visor.position.set(this.visorX, visorY);
    this.pintarVisor(false);

    this.carriles = Math.max(1, Math.floor(this.zonaW / 340));
    this.gSuelo.clear();
    this.gSuelo
      .moveTo(this.zonaX, this.suelo)
      .lineTo(this.zonaX + this.zonaW, this.suelo)
      .stroke({ width: 4, color: BORDE, cap: 'round' });
    this.ayuda.position.set(this.zonaX + this.zonaW / 2, this.suelo - 54);
    this.ayuda.style.wordWrapWidth = Math.max(300, this.zonaW - 60);
    for (const g of this.gotas) {
      if (!g.ocupada) continue;
      g.carril = g.carril % this.carriles;
      g.x = this.xDeCarril(g.carril);
      g.caja.position.x = g.x;
      // El carril puede haber cambiado de ancho: la gota se vuelve a ajustar.
      if (g.activa) this.pintarGota(g, false);
    }
  }

  override resize(): void {
    this.disponer();
  }

  private xDeCarril(carril: number): number {
    return this.zonaX + ((carril + 0.5) * this.zonaW) / this.carriles;
  }

  // ───────────────────────────── Dibujo ─────────────────────────────

  private pintarVisor(error: boolean): void {
    const w = this.visorAncho;
    const h = ALTO_VISOR;
    const vacio = this.escrito === '';
    this.gVisor.clear();
    this.gVisor.roundRect(-w / 2, -h / 2, w, h, 26).fill({ color: PANEL, alpha: 0.94 });
    this.gVisor.roundRect(-w / 2, -h / 2, w, h, 26).stroke({ width: 3, color: error ? FALLO : vacio ? BORDE : this.ctx.color });
    this.cifras.text = vacio ? '· · ·' : this.escrito;
    this.cifras.style.fill = error ? FALLO : vacio ? APAGADO : TINTA;
  }

  /** Cápsula de la gota, ajustada al ancho de su operación. */
  private pintarGota(g: Gota, perdida: boolean): void {
    const w = Math.max(170, g.rotulo.width + 88);
    const h = ALTO_GOTA;
    g.fondo.clear();
    g.fondo.tint = 0xffffff;
    g.fondo.roundRect(-w / 2, -h / 2, w, h, h / 2).fill({ color: PANEL_CLARO, alpha: 0.97 });
    g.fondo.roundRect(-w / 2, -h / 2, w, h, h / 2).stroke({ width: 3.5, color: perdida ? AVISO : this.ctx.color });
    // Si la operación no cabe en su carril, la gota entera se encoge.
    g.caja.scale.set(Math.min(1, (this.zonaW / this.carriles - 14) / w));
  }

  // ───────────────────────────── Gotas ─────────────────────────────

  /** ¿Chocaría este resultado con el de otra gota? (iguales, o uno empieza como el otro). */
  private chocaCon(clave: string): boolean {
    for (const g of this.gotas) {
      if (g.activa && (g.clave.startsWith(clave) || clave.startsWith(g.clave))) return true;
    }
    return false;
  }

  /** Un carril sin gota activa, al azar (cualquiera si están todos ocupados). */
  private elegirCarril(): number {
    const libres = this.carrilesLibres;
    libres.length = 0;
    for (let c = 0; c < this.carriles; c++) {
      let ocupado = false;
      for (const g of this.gotas) {
        if (g.activa && g.carril === c) {
          ocupado = true;
          break;
        }
      }
      if (!ocupado) libres.push(c);
    }
    return libres.length > 0 ? libres[this.azar.entero(0, libres.length - 1)]! : this.azar.entero(0, this.carriles - 1);
  }

  private soltar(): void {
    let gota: Gota | null = null;
    for (const g of this.gotas) {
      if (!g.ocupada) {
        gota = g;
        break;
      }
    }
    if (!gota) return;
    const p = this.p;
    // Dos gotas no llevan nunca resultados que se pisen al escribir (7 y 72, por ejemplo).
    let op = generarOperacion(this.azar, p.tipo, p.rango);
    for (let i = 0; i < 8 && this.chocaCon(String(op.resultado)); i++) op = generarOperacion(this.azar, p.tipo, p.rango);

    gota.operacion = op.texto;
    gota.clave = String(op.resultado);
    gota.carril = this.elegirCarril();
    gota.x = this.xDeCarril(gota.carril);
    gota.nacimiento = this.ctx.t;
    gota.caida = (p.caida / 1000) * this.ctx.factorTiempo;
    gota.inicioMs = this.ctx.ahora + this.periodo;
    gota.desfase = this.ctx.ahora - this.ctx.t * 1000;
    gota.rotulo.text = op.texto;
    gota.rotulo.style.fill = TINTA;
    this.ctx.anim.parar(gota.caja);
    this.pintarGota(gota, false);
    gota.caja.alpha = 1;
    gota.caja.position.set(gota.x, this.techo + ALTO_GOTA / 2 + 6);
    gota.caja.visible = true;
    gota.ocupada = true;
    gota.activa = true;
    this.ctx.marcarEstimulo();
    this.proxima = this.ctx.t + p.intervalo / 1000;
  }

  private liberar(g: Gota): void {
    g.ocupada = false;
    g.caja.visible = false;
  }

  /** La gota ha llegado al suelo sin resolver: se enseña el resultado mientras se deshace. */
  private perder(g: Gota): void {
    g.activa = false;
    g.caja.position.set(g.x, this.suelo - ALTO_GOTA / 2);
    g.rotulo.text = `${g.operacion} = ${g.clave}`;
    g.rotulo.style.fill = AVISO;
    this.pintarGota(g, true);
    this.animar(g.caja, { alpha: 0 }, 0.5, { retardo: 0.9, alTerminar: () => this.liberar(g) });
    // Lo que se estuviera escribiendo era, casi seguro, para esta gota.
    if (this.escrito !== '') {
      this.escrito = '';
      this.pintarVisor(false);
    }
    this.reposo = this.ctx.t + 0.5;
    this.marcador.fallo({ tipo: 'omision', x: g.x, y: this.suelo });
  }

  private estallar(g: Gota, e: Entrada): void {
    g.activa = false;
    // Tiempo de respuesta desde que se pintó ESTA gota; no vale si hubo una pausa o un tirón.
    let tr: number | undefined = e.t - g.inicioMs;
    const desfase = this.ctx.ahora - this.ctx.t * 1000;
    if (tr < TR_MINIMO || Math.abs(desfase - g.desfase) > DESFASE_MAX) tr = undefined;
    else {
      this.sumaTR += tr;
      this.nTR++;
    }
    this.animar(g.caja, { escala: g.caja.scale.x * 1.25, alpha: 0 }, 0.18, { alTerminar: () => this.liberar(g) });
    this.reposo = this.ctx.t + 0.35;
    this.marcador.acierto({ tr, limite: g.caida * 1000, x: g.x, y: g.caja.position.y });
  }

  override update(): void {
    const ahora = this.ctx.ahora;
    const d = ahora - this.ahoraPrevio;
    this.ahoraPrevio = ahora;
    if (d > 2 && d < 100) this.periodo += (d - this.periodo) * 0.1;

    const t = this.ctx.t;
    let activas = 0;
    for (let i = 0; i < GOTAS; i++) {
      const g = this.gotas[i]!;
      if (!g.activa) continue;
      // En la práctica las gotas no llegan al suelo: se quedan esperando la respuesta.
      if (!this.ctx.practica && t - g.nacimiento >= g.caida) this.perder(g);
      else activas++;
    }
    if (this.ctx.agotado) return;
    const tope = this.ctx.practica ? 1 : this.p.simultaneas;
    if (activas < tope && (t >= this.proxima || (activas === 0 && t >= this.reposo))) this.soltar();
  }

  override render(): void {
    const t = this.ctx.t;
    const y0 = this.techo + ALTO_GOTA / 2 + 6;
    const y1 = this.suelo - ALTO_GOTA / 2;
    for (let i = 0; i < GOTAS; i++) {
      const g = this.gotas[i]!;
      if (!g.activa) continue;
      let k = (t - g.nacimiento) / g.caida;
      if (this.ctx.practica && k > 0.42) k = 0.42;
      if (k > 1) k = 1;
      g.caja.position.set(g.x, y0 + (y1 - y0) * k);
      // En el último tramo la gota se calienta: avisa de que está a punto de tocar el suelo.
      g.fondo.tint = k > 0.78 ? TINTE_URGENTE : 0xffffff;
    }
  }

  // ───────────────────────────── Entrada ─────────────────────────────

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    const z = e.zona;
    if (z === null) return;
    if (z === 'borrar') {
      if (this.escrito !== '') {
        this.escrito = this.escrito.slice(0, -1);
        this.pintarVisor(false);
      }
      return;
    }
    if (z === 'limpiar') {
      if (this.escrito !== '') {
        this.escrito = '';
        this.pintarVisor(false);
      }
      return;
    }
    if (z.length !== 2 || z.charAt(0) !== 'd') return;
    if (this.escrito.length >= MAX_CIFRAS) return;
    let activas = 0;
    for (const g of this.gotas) if (g.activa) activas++;
    // Sin ninguna operación en pantalla no hay nada que escribir.
    if (activas === 0) return;
    this.escrito += z.charAt(1);
    this.ctx.sonido.efecto('tic', { pan: this.ctx.sonido.pan(this.visorX) });
    this.comprobar(e);
  }

  /** Tras cada cifra: ¿coincide ya con alguna gota?, ¿es un número completo que no es de ninguna? */
  private comprobar(e: Entrada): void {
    let acertada: Gota | null = null;
    let maxCifras = 0;
    for (const g of this.gotas) {
      if (!g.activa) continue;
      if (g.clave.length > maxCifras) maxCifras = g.clave.length;
      // Si dos coincidieran, estalla la que lleva más tiempo cayendo.
      if (g.clave === this.escrito && (acertada === null || g.nacimiento < acertada.nacimiento)) acertada = g;
    }
    if (acertada) {
      this.escrito = '';
      this.pintarVisor(false);
      this.estallar(acertada, e);
      return;
    }
    if (this.escrito.length < maxCifras) {
      this.pintarVisor(false);
      return;
    }
    // Número completo que no es el resultado de ninguna gota: fallo, y se borra.
    this.pintarVisor(true);
    this.escrito = '';
    this.ctx.anim.parar(this.visor);
    if (!this.ctx.movimientoReducido) {
      this.visor.position.x = this.visorX + 16;
      this.animar(this.visor, { x: this.visorX }, 0.35, { curva: elastica });
    }
    this.despues(0.4, () => this.pintarVisor(false));
    this.marcador.fallo({ x: this.visorX, y: this.visor.position.y - ALTO_VISOR / 2 });
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.ctx.t > 5) extra.porMinuto = (this.marcador.aciertos / this.ctx.t) * 60;
    if (this.nTR >= 3) extra.trMedio = this.sumaTR / this.nTR;
    return { extra };
  }
}
