/**
 * ¿Qué ha cambiado?: lógica y escena. Ver `definicion.ts` para la tarea y la curva.
 */
import { Container, Graphics, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { dibujarFigura, dibujarMarca } from '../../motor/figuras';
import type { BarraTiempo } from '../../motor/kit';
import { ACIERTO, AVISO, COLORES, FALLO, TENUE, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import {
  FORMAS_CAMBIO,
  MAX_ELEMENTOS,
  RELLENOS_CAMBIO,
  aplicarCambio,
  aporteCapacidad,
  generarFiguras,
  type FiguraCambio,
  type ParamsCambio,
} from './definicion';

/** Tecla de cada figura, en orden de lectura (control completo con teclado). */
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
/** Plazo para responder (ms), antes de aplicar `factorTiempo`. */
const PLAZO = 6000;

interface Elemento {
  caja: Container;
  g: Graphics;
  /** Aro y marca del resultado. */
  aro: Graphics;
  etiqueta: Text | null;
  /** Posición dentro de la zona de figuras, de 0 a 1 (así sobrevive a un cambio de tamaño). */
  u: number;
  v: number;
  x: number;
  y: number;
  figura: FiguraCambio;
}

export default class Cambio extends JuegoBase<ParamsCambio> {
  private elementos: Elemento[] = [];
  private guia!: Graphics;
  private barra!: BarraTiempo;
  private pista!: Text;

  private fase: 'memoriza' | 'pausa' | 'respuesta' | 'resuelto' = 'resuelto';
  private cuantos = 0;
  private columnas = 1;
  private filas = 1;
  private radio = 80;
  /** Índice de la figura que cambia, y su aspecto antes y después. */
  private cambiado = 0;
  private original: FiguraCambio = { forma: 0, color: 0, relleno: 0 };
  private nueva: FiguraCambio = { forma: 0, color: 0, relleno: 0 };
  private limite = 0;
  private idLimite = 0;
  /** Instante (tiempo de juego) en que reaparecieron las figuras, para la barra de tiempo. */
  private tInicio = 0;
  private tiempoGuia = 0;

  private elementosMax = 0;
  private sumaCapacidad = 0;
  private ensayosCapacidad = 0;

  init(): void {
    for (let i = 0; i < MAX_ELEMENTOS; i++) {
      const caja = new Container();
      const g = new Graphics();
      const aro = new Graphics();
      caja.addChild(g, aro);
      let etiqueta: Text | null = null;
      if (!this.ctx.tactil) {
        etiqueta = this.ctx.ui.texto(TECLAS[i]!, { tam: 26, peso: '600', color: TENUE });
        etiqueta.visible = false;
        caja.addChild(etiqueta);
      }
      caja.visible = false;
      this.raiz.addChild(caja);
      this.elementos.push({ caja, g, aro, etiqueta, u: 0, v: 0, x: 0, y: 0, figura: { forma: 0, color: 0, relleno: 0 } });
    }
    this.guia = this.grafico();
    this.barra = this.ctx.ui.barraTiempo(480, this.ctx.color);
    this.barra.visible = false;
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE });
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  /** Recalcula posiciones y tamaños a partir de las posiciones relativas de cada figura. */
  private disponer(): void {
    const { ancho, alto } = this.ctx;
    const zx = 50;
    const zy = 36;
    const zw = Math.max(100, ancho - 100);
    const zh = Math.max(100, alto - zy - 150);
    this.radio = Math.min(98, Math.max(50, Math.min(zw / this.columnas, zh / this.filas) * 0.3));
    for (let i = 0; i < this.cuantos; i++) {
      const el = this.elementos[i]!;
      el.x = zx + el.u * zw;
      el.y = zy + el.v * zh;
      el.caja.position.set(el.x, el.y);
      if (el.etiqueta) el.etiqueta.position.set(0, this.radio + 30);
    }
    this.pista.position.set(ancho / 2, alto - 70);
    this.barra.position.set(ancho / 2, alto - 24);
  }

  override resize(): void {
    this.disponer();
    for (let i = 0; i < this.cuantos; i++) this.pintar(this.elementos[i]!, this.elementos[i]!.figura);
  }

  /**
   * Reparte las figuras en una rejilla holgada con algo de desorden: no se solapan y no
   * forman una cuadrícula perfecta. Quedan numeradas en orden de lectura.
   */
  private repartir(k: number): void {
    const { ancho, alto } = this.ctx;
    const zw = Math.max(100, ancho - 100);
    const zh = Math.max(100, alto - 36 - 150);
    const huecos = Math.ceil(k * 1.4);
    this.columnas = Math.max(1, Math.round(Math.sqrt((huecos * zw) / zh)));
    this.filas = Math.max(1, Math.ceil(huecos / this.columnas));
    const celdas = this.azar.indices(this.columnas * this.filas, k).sort((a, b) => a - b);
    const cw = zw / this.columnas;
    const ch = zh / this.filas;
    const radio = Math.min(98, Math.max(50, Math.min(cw, ch) * 0.3));
    // Desorden máximo que deja a la figura (y a su etiqueta) dentro de su celda.
    const margenX = Math.max(0, cw / 2 - radio - 14);
    const margenY = Math.max(0, ch / 2 - radio - 40);
    for (let i = 0; i < k; i++) {
      const celda = celdas[i]!;
      const columna = celda % this.columnas;
      const fila = Math.floor(celda / this.columnas);
      const el = this.elementos[i]!;
      el.u = ((columna + 0.5) * cw + this.azar.rango(-1, 1) * margenX * 0.8) / zw;
      el.v = ((fila + 0.5) * ch + this.azar.rango(-1, 1) * margenY * 0.8) / zh;
    }
  }

  private pintar(el: Elemento, figura: FiguraCambio): void {
    const r = this.radio;
    const c = COLORES[figura.color]!;
    const color = colorDe(c, this.ctx.daltonico);
    el.g.clear();
    dibujarFigura(el.g, FORMAS_CAMBIO[figura.forma]!, 0, 0, r, color, RELLENOS_CAMBIO[figura.relleno]!);
    // Modo daltónico: cada color lleva además su marca de forma, junto a la figura.
    if (this.ctx.daltonico) dibujarFigura(el.g, c.marca, r * 0.95, r * 0.95, r * 0.24, color, 'solido');
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    // En la práctica: pocas figuras, cambio evidente y más tiempo para mirar.
    const k = this.ctx.practica ? 3 : Math.min(MAX_ELEMENTOS, Math.max(2, p.elementos));
    const sutileza = this.ctx.practica ? 0 : p.sutileza;
    this.cuantos = k;
    this.repartir(k);
    this.disponer();
    const figuras = generarFiguras(this.azar, k, sutileza);
    this.cambiado = this.azar.entero(0, k - 1);
    this.original = figuras[this.cambiado]!;
    this.nueva = aplicarCambio(this.azar, this.original, sutileza);
    this.guia.clear();

    for (let i = 0; i < MAX_ELEMENTOS; i++) {
      const el = this.elementos[i]!;
      el.aro.clear();
      if (el.etiqueta) el.etiqueta.visible = false;
      if (i >= k) {
        el.caja.visible = false;
        continue;
      }
      el.figura = figuras[i]!;
      this.pintar(el, el.figura);
      el.caja.visible = true;
      el.caja.alpha = 0;
      this.animar(el.caja, { alpha: 1 }, 0.18);
    }
    this.fase = 'memoriza';
    this.pista.text = 'Memoriza';

    const exposicion = (p.exposicion / 1000) * (this.ctx.practica ? 1.5 : 1) + 0.18;
    this.despues(exposicion, () => this.ocultar());
    this.despues(exposicion + 0.12 + p.retencion / 1000, () => this.reaparecer());
  }

  private ocultar(): void {
    this.fase = 'pausa';
    this.pista.text = '';
    for (let i = 0; i < this.cuantos; i++) this.animar(this.elementos[i]!.caja, { alpha: 0 }, 0.12);
  }

  /** Segunda presentación: todo igual salvo una figura. Aparece de golpe (es el estímulo). */
  private reaparecer(): void {
    const cambiada = this.elementos[this.cambiado]!;
    cambiada.figura = this.nueva;
    this.pintar(cambiada, this.nueva);
    for (let i = 0; i < this.cuantos; i++) {
      const el = this.elementos[i]!;
      this.ctx.anim.parar(el.caja);
      el.caja.alpha = 1;
      if (el.etiqueta) el.etiqueta.visible = true;
    }
    this.fase = 'respuesta';
    this.pista.text = '¿Cuál ha cambiado?';
    this.tiempoGuia = 0;
    this.tInicio = this.ctx.t;
    this.ctx.marcarEstimulo();
    this.limite = PLAZO * this.ctx.factorTiempo;
    if (!this.ctx.practica) {
      this.idLimite = this.despues(this.limite / 1000, () => this.resolver(-1, null));
      this.barra.poner(1);
      this.barra.visible = true;
    }
  }

  /** Figura bajo un punto del tablero (o -1). */
  private elementoEn(x: number, y: number): number {
    let mejor = -1;
    let distancia = this.radio + 38;
    for (let i = 0; i < this.cuantos; i++) {
      const el = this.elementos[i]!;
      const d = Math.hypot(el.x - x, el.y - y);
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
    if (e.tipo === 'abajo') indice = this.elementoEn(e.x, e.y);
    else if (e.tipo === 'tecla' && e.caracter !== '') {
      const k = TECLAS.indexOf(e.caracter);
      if (k >= 0 && k < this.cuantos) indice = k;
    }
    if (indice < 0) return;
    const tr = this.trValido(e);
    if (tr === null) return;
    this.resolver(indice, tr);
  }

  /** Cierra el ensayo: `indice` es la figura elegida (-1 si se agotó el tiempo). */
  private resolver(indice: number, tr: number | null): void {
    if (this.fase !== 'respuesta') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.barra.visible = false;
    this.guia.clear();
    const r = this.radio;
    const cambiada = this.elementos[this.cambiado]!;
    const acierto = indice === this.cambiado;
    this.sumaCapacidad += aporteCapacidad(this.cuantos, acierto);
    this.ensayosCapacidad++;

    if (acierto) {
      this.elementosMax = Math.max(this.elementosMax, this.cuantos);
      cambiada.aro.circle(0, 0, r + 18).stroke({ width: 6, color: ACIERTO });
      dibujarMarca(cambiada.aro, 'bien', r * 0.98, -r * 0.98, r * 0.26, ACIERTO);
      this.pista.text = '';
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, peso: this.cuantos / 4, x: cambiada.x, y: cambiada.y });
      this.cerrar(0.75);
      return;
    }

    if (indice >= 0) {
      const tocada = this.elementos[indice]!;
      tocada.aro.circle(0, 0, r + 18).stroke({ width: 6, color: FALLO });
      dibujarMarca(tocada.aro, 'mal', r * 0.98, -r * 0.98, r * 0.24, FALLO);
      this.marcador.fallo({ x: tocada.x, y: tocada.y });
    } else {
      this.marcador.fallo({ tipo: 'omision', x: cambiada.x, y: cambiada.y });
    }
    // Se señala cuál era y se alterna entre cómo era y cómo es, para que se vea el cambio.
    this.pista.text = 'Era esta';
    cambiada.aro.circle(0, 0, r + 18).stroke({ width: 6, color: AVISO });
    this.despues(0.45, () => this.pintar(cambiada, this.original));
    this.despues(0.9, () => this.pintar(cambiada, this.nueva));
    this.despues(1.35, () => this.pintar(cambiada, this.original));
    this.cerrar(1.9);
  }

  private cerrar(espera: number): void {
    this.despues(espera, () => {
      for (let i = 0; i < this.cuantos; i++) {
        const el = this.elementos[i]!;
        if (el.etiqueta) el.etiqueta.visible = false;
        this.animar(el.caja, { alpha: 0 }, 0.2);
      }
      this.pista.text = '';
      this.ctx.seguir(0.32, () => this.nuevoEnsayo());
    });
  }

  override update(dt: number): void {
    if (this.fase !== 'respuesta') return;
    if (!this.ctx.practica) {
      if (this.limite > 0) this.barra.poner(1 - ((this.ctx.t - this.tInicio) * 1000) / this.limite);
    } else {
      // En la práctica, si pasan unos segundos sin respuesta, un halo señala la figura cambiada.
      this.tiempoGuia += dt;
      if (this.tiempoGuia > 3) {
        const el = this.elementos[this.cambiado]!;
        const pulso = 0.5 + 0.5 * Math.sin(this.tiempoGuia * 5);
        this.guia
          .clear()
          .circle(el.x, el.y, this.radio + 20 + 8 * pulso)
          .stroke({ width: 5, color: this.ctx.color, alpha: 0.35 + 0.5 * pulso });
      }
    }
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.elementosMax > 0) extra.elementosMax = this.elementosMax;
    if (this.ensayosCapacidad >= 3) extra.capacidad = Math.max(0, this.sumaCapacidad / this.ensayosCapacidad);
    return { extra };
  }
}
