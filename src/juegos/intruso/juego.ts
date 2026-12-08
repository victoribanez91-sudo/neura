/**
 * Intruso: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import type { Graphics, Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { dibujarFigura, dibujarMarca } from '../../motor/figuras';
import type { BarraTiempo } from '../../motor/kit';
import { ACIERTO, AVISO, COLORES, FALLO, TENUE, TINTA, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import {
  FORMAS_INTRUSO,
  MAX_ELEMENTOS,
  RELLENOS_INTRUSO,
  generarBusqueda,
  type Busqueda,
  type ParamsIntruso,
} from './definicion';

/** Celdas máximas de la rejilla (siempre hay como mucho una fila incompleta de sobra). */
const MAX_CELDAS = 96;

export default class Intruso extends JuegoBase<ParamsIntruso> {
  private gFiguras!: Graphics;
  private gSenal!: Graphics;
  private gCursor!: Graphics;
  private gGuia!: Graphics;
  private barra!: BarraTiempo;
  private pista!: Text;

  private fase: 'espera' | 'busqueda' | 'resuelto' = 'espera';
  private busqueda: Busqueda = { figuras: [], intruso: 0, usaColor: false };
  private cuantos = 0;
  private columnas = 1;
  private filas = 1;
  private radio = 60;
  /** Posición de cada figura: relativa a la zona (0-1) y en unidades del tablero. */
  private us = new Float32Array(MAX_ELEMENTOS);
  private vs = new Float32Array(MAX_ELEMENTOS);
  private px = new Float32Array(MAX_ELEMENTOS);
  private py = new Float32Array(MAX_ELEMENTOS);
  /** Celda de la rejilla que ocupa cada figura y figura que hay en cada celda (-1 = vacía). */
  private celdaDe = new Int16Array(MAX_ELEMENTOS);
  private figuraEn = new Int16Array(MAX_CELDAS);
  /** Celda del cursor de teclado (-1 = sin cursor). */
  private cursor = -1;
  private conTeclado = false;
  private limite = 0;
  private idLimite = 0;
  /** Instante (tiempo de juego) en que apareció el conjunto, para la barra de tiempo. */
  private tInicio = 0;
  private tiempoGuia = 0;

  private sumaMsPorElemento = 0;
  private respuestasMedidas = 0;
  private elementosMax = 0;

  init(): void {
    this.gFiguras = this.grafico();
    this.gSenal = this.grafico();
    this.gCursor = this.grafico();
    this.gGuia = this.grafico();
    this.barra = this.ctx.ui.barraTiempo(520, this.ctx.color);
    this.barra.visible = false;
    this.pista = this.texto('', { tam: 38, peso: '500', color: TENUE });
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  /** Recalcula tamaños y posiciones a partir de las posiciones relativas de cada figura. */
  private disponer(): void {
    const { ancho, alto } = this.ctx;
    const zx = 40;
    const zy = 30;
    const zw = Math.max(100, ancho - 80);
    const zh = Math.max(100, alto - zy - 120);
    this.radio = Math.min(84, Math.max(28, Math.min(zw / this.columnas, zh / this.filas) * 0.32));
    for (let i = 0; i < this.cuantos; i++) {
      this.px[i] = zx + this.us[i]! * zw;
      this.py[i] = zy + this.vs[i]! * zh;
    }
    this.pista.position.set(ancho / 2, alto - 80);
    this.barra.position.set(ancho / 2, alto - 30);
  }

  override resize(): void {
    this.disponer();
    this.gSenal.clear();
    this.gGuia.clear();
    if (this.fase !== 'espera') {
      this.dibujar();
      this.pintarCursor();
    }
  }

  /**
   * Reparte las figuras en una rejilla proporcionada a la zona (más columnas en apaisado, más
   * filas en vertical), con un pequeño desorden para que no sea una cuadrícula perfecta.
   */
  private repartir(n: number): void {
    const { ancho, alto } = this.ctx;
    const zw = Math.max(100, ancho - 80);
    const zh = Math.max(100, alto - 30 - 120);
    this.columnas = Math.max(1, Math.round(Math.sqrt((n * zw) / zh)));
    this.filas = Math.max(1, Math.ceil(n / this.columnas));
    const total = this.columnas * this.filas;
    const celdas = this.azar.indices(total, n).sort((a, b) => a - b);
    const cw = zw / this.columnas;
    const ch = zh / this.filas;
    const radio = Math.min(84, Math.max(28, Math.min(cw, ch) * 0.32));
    const margenX = Math.max(0, cw / 2 - radio * 1.25 - 6);
    const margenY = Math.max(0, ch / 2 - radio * 1.25 - 6);
    this.figuraEn.fill(-1);
    for (let i = 0; i < n; i++) {
      const celda = celdas[i]!;
      this.celdaDe[i] = celda;
      this.figuraEn[celda] = i;
      const columna = celda % this.columnas;
      const fila = Math.floor(celda / this.columnas);
      this.us[i] = ((columna + 0.5) * cw + this.azar.rango(-1, 1) * margenX * 0.6) / zw;
      this.vs[i] = ((fila + 0.5) * ch + this.azar.rango(-1, 1) * margenY * 0.6) / zh;
    }
  }

  /** Dibuja todas las figuras de una vez (una sola vez por ensayo). */
  private dibujar(): void {
    const g = this.gFiguras;
    g.clear();
    const r = this.radio;
    const b = this.busqueda;
    const conMarcas = this.ctx.daltonico && b.usaColor;
    for (let i = 0; i < this.cuantos; i++) {
      const f = b.figuras[i]!;
      const c = COLORES[f.color]!;
      const color = colorDe(c, this.ctx.daltonico);
      const x = this.px[i]!;
      const y = this.py[i]!;
      dibujarFigura(g, FORMAS_INTRUSO[f.forma]!, x, y, r, color, RELLENOS_INTRUSO[f.relleno]!, f.giro);
      // Modo daltónico: si el color distingue, cada figura lleva la marca de forma de su color.
      if (conMarcas) dibujarFigura(g, c.marca, x + r * 0.95, y + r * 0.95, r * 0.25, color, 'solido');
    }
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    // En la práctica: pocas figuras y un intruso que salta a la vista.
    const n = this.ctx.practica ? 6 : Math.min(MAX_ELEMENTOS, Math.max(2, p.elementos));
    this.busqueda = generarBusqueda(this.azar, n, this.ctx.practica ? 1 : p.tipo);
    this.cuantos = n;
    this.repartir(n);
    this.disponer();
    this.dibujar();
    this.gSenal.clear();
    this.gGuia.clear();
    // Quien juega con teclado encuentra el cursor ya puesto en el centro.
    this.cursor = this.conTeclado ? this.celdaCentral() : -1;
    this.pintarCursor();
    this.pista.text = this.ctx.practica ? 'Toca la figura distinta' : '';
    this.fase = 'busqueda';
    this.tiempoGuia = 0;
    this.tInicio = this.ctx.t;
    this.ctx.marcarEstimulo();
    this.limite = p.limite * this.ctx.factorTiempo;
    if (!this.ctx.practica) {
      this.idLimite = this.despues(this.limite / 1000, () => this.resolver(-1, null));
      this.barra.poner(1);
      this.barra.visible = true;
    }
  }

  /** Figura más cercana a un punto del tablero (o -1 si ninguna está al alcance). */
  private figuraCerca(x: number, y: number): number {
    let mejor = -1;
    let distancia = this.radio + 30;
    for (let i = 0; i < this.cuantos; i++) {
      const d = Math.hypot(this.px[i]! - x, this.py[i]! - y);
      if (d < distancia) {
        distancia = d;
        mejor = i;
      }
    }
    return mejor;
  }

  /** Celda ocupada más cercana al centro de la rejilla (donde empieza el cursor). */
  private celdaCentral(): number {
    let mejor = -1;
    let distancia = Infinity;
    const cc = (this.columnas - 1) / 2;
    const cf = (this.filas - 1) / 2;
    for (let i = 0; i < this.cuantos; i++) {
      const celda = this.celdaDe[i]!;
      const d = Math.abs((celda % this.columnas) - cc) + Math.abs(Math.floor(celda / this.columnas) - cf);
      if (d < distancia) {
        distancia = d;
        mejor = celda;
      }
    }
    return mejor;
  }

  /** Mueve el cursor de teclado a la siguiente figura en la dirección de la flecha. */
  private moverCursor(codigo: string): void {
    this.conTeclado = true;
    if (this.cursor < 0) {
      this.cursor = this.celdaCentral();
    } else {
      const dc = codigo === 'ArrowLeft' ? -1 : codigo === 'ArrowRight' ? 1 : 0;
      const df = codigo === 'ArrowUp' ? -1 : codigo === 'ArrowDown' ? 1 : 0;
      let c = this.cursor % this.columnas;
      let f = Math.floor(this.cursor / this.columnas);
      for (;;) {
        c += dc;
        f += df;
        if (c < 0 || f < 0 || c >= this.columnas || f >= this.filas) break;
        const celda = f * this.columnas + c;
        if (this.figuraEn[celda]! >= 0) {
          this.cursor = celda;
          break;
        }
      }
    }
    this.pintarCursor();
    this.ctx.sonido.efecto('tic');
  }

  private pintarCursor(): void {
    const g = this.gCursor;
    g.clear();
    if (this.cursor < 0) return;
    const i = this.figuraEn[this.cursor]!;
    if (i < 0) return;
    const lado = this.radio * 2 + 30;
    const x = this.px[i]! - lado / 2;
    const y = this.py[i]! - lado / 2;
    g.roundRect(x, y, lado, lado, lado * 0.2).fill({ color: TINTA, alpha: 0.07 });
    g.roundRect(x, y, lado, lado, lado * 0.2).stroke({ width: 5, color: TINTA, alpha: 0.95 });
  }

  onInput(e: Entrada): void {
    if (this.fase !== 'busqueda') return;
    if (e.tipo === 'abajo') {
      // Con el dedo o el ratón ya no hace falta el cursor de teclado.
      this.conTeclado = false;
      const i = this.figuraCerca(e.x, e.y);
      if (i < 0) return;
      const tr = this.trValido(e);
      if (tr === null) return;
      this.resolver(i, tr);
    } else if (e.tipo === 'tecla') {
      const c = e.codigo;
      if (c === 'ArrowUp' || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowRight') {
        this.moverCursor(c);
      } else if ((c === 'Space' || c === 'Enter' || c === 'NumpadEnter') && this.cursor >= 0) {
        const tr = this.trValido(e);
        if (tr === null) return;
        this.resolver(this.figuraEn[this.cursor]!, tr);
      }
    }
  }

  /** Cierra el ensayo: `indice` es la figura elegida (-1 si se agotó el tiempo). */
  private resolver(indice: number, tr: number | null): void {
    if (this.fase !== 'busqueda') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.barra.visible = false;
    this.gGuia.clear();
    const b = this.busqueda;
    const r = this.radio;
    const g = this.gSenal;
    const xi = this.px[b.intruso]!;
    const yi = this.py[b.intruso]!;
    let pausa = 0.28;

    if (indice === b.intruso) {
      g.circle(xi, yi, r + 16).stroke({ width: 6, color: ACIERTO });
      dibujarMarca(g, 'bien', xi + r, yi - r, r * 0.3, ACIERTO);
      if (tr !== null && !this.marcador.trInvalido) {
        this.sumaMsPorElemento += tr / this.cuantos;
        this.respuestasMedidas++;
      }
      this.elementosMax = Math.max(this.elementosMax, this.cuantos);
      this.pista.text = '';
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, x: xi, y: yi });
    } else {
      if (indice >= 0) {
        const x = this.px[indice]!;
        const y = this.py[indice]!;
        g.circle(x, y, r + 16).stroke({ width: 6, color: FALLO });
        dibujarMarca(g, 'mal', x + r, y - r, r * 0.28, FALLO);
        // Señalar una figura que no era el intruso es una falsa alarma.
        this.marcador.fallo({ tipo: 'comision', x, y });
      } else {
        this.marcador.fallo({ tipo: 'omision', x: xi, y: yi });
      }
      // Se señala dónde estaba.
      g.circle(xi, yi, r + 16).stroke({ width: 7, color: AVISO });
      g.circle(xi, yi, r + 30).stroke({ width: 3, color: AVISO, alpha: 0.5 });
      this.pista.text = 'Era este';
      pausa = 0.9;
    }

    this.despues(pausa, () => {
      this.gFiguras.clear();
      this.gSenal.clear();
      this.gCursor.clear();
      this.pista.text = '';
      this.fase = 'espera';
      this.ctx.seguir(0.25, () => this.nuevoEnsayo());
    });
  }

  override update(dt: number): void {
    if (this.fase !== 'busqueda') return;
    if (this.ctx.practica) {
      // En la práctica, si pasan unos segundos sin respuesta, un halo señala al intruso.
      this.tiempoGuia += dt;
      if (this.tiempoGuia > 4) {
        const i = this.busqueda.intruso;
        const pulso = 0.5 + 0.5 * Math.sin(this.tiempoGuia * 5);
        this.gGuia
          .clear()
          .circle(this.px[i]!, this.py[i]!, this.radio + 18 + 8 * pulso)
          .stroke({ width: 5, color: this.ctx.color, alpha: 0.35 + 0.5 * pulso });
      }
    } else if (this.limite > 0) {
      this.barra.poner(1 - ((this.ctx.t - this.tInicio) * 1000) / this.limite);
    }
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.respuestasMedidas >= 3) extra.msPorElemento = this.sumaMsPorElemento / this.respuestasMedidas;
    if (this.elementosMax > 0) extra.elementosMax = this.elementosMax;
    return { extra };
  }
}
