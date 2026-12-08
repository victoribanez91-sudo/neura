/**
 * ¿Igual que antes?: lógica y escena. Ver `definicion.ts` para la tarea y la curva.
 */
import { Container, Graphics, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { repartir, type Rect } from '../../motor/disposicion';
import { dibujarFigura, type Forma, type Relleno } from '../../motor/figuras';
import type { Boton } from '../../motor/kit';
import { ACIERTO, BORDE, COLORES, FALLO, PANEL, TENUE, TINTA, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import type { ParamsIgual } from './definicion';

/** De más distintas a más parecidas: los niveles bajos usan solo las primeras. */
const FORMAS: readonly Forma[] = ['circulo', 'cuadrado', 'triangulo', 'estrella', 'rombo', 'cruz', 'hexagono', 'pentagono', 'corazon', 'gota'];
const RELLENOS: readonly Relleno[] = ['solido', 'hueco', 'tenue'];
const P_IGUAL = 0.45;

interface Figura {
  forma: number;
  color: number;
  relleno: number;
}

interface Carta {
  caja: Container;
  g: Graphics;
}

export default class Igual extends JuegoBase<ParamsIgual> {
  private cartas: [Carta, Carta] = [this.crearCarta(), this.crearCarta()];
  private visible = 0;
  private botonDistinta!: Boton;
  private botonIgual!: Boton;
  private pista!: Text;
  private zona: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private lado = 400;

  private fase: 'inicio' | 'respuesta' | 'pausa' = 'inicio';
  private anterior: Figura | null = null;
  private actual: Figura = { forma: 0, color: 0, relleno: 0 };
  private eraIgual = false;
  private limite = 0;
  private idLimite = 0;

  private sumaIgual = 0;
  private nIgual = 0;
  private sumaDistinta = 0;
  private nDistinta = 0;

  private crearCarta(): Carta {
    const caja = new Container();
    const g = new Graphics();
    caja.addChild(g);
    caja.visible = false;
    return { caja, g };
  }

  init(): void {
    for (const c of this.cartas) this.raiz.addChild(c.caja);
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE });
    this.botonDistinta = this.boton({
      id: 'distinta',
      texto: 'Distinta',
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
    this.despues(0.45, () => this.primera());
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const { estimulo, botones } = repartir(ancho, alto, vertical ? 210 : 170, { anchoMaxBotones: 1000 });
    this.zona = estimulo;
    const hueco = 28;
    const w = (botones.w - hueco) / 2;
    this.botonDistinta.colocar(botones.x + w / 2, botones.y + botones.h / 2, w, botones.h);
    this.botonIgual.colocar(botones.x + w + hueco + w / 2, botones.y + botones.h / 2, w, botones.h);
    this.lado = Math.min(estimulo.w * 0.7, estimulo.h * 0.72, 520);
    const cx = estimulo.x + estimulo.w / 2;
    const cy = estimulo.y + estimulo.h / 2 + 20;
    for (const c of this.cartas) c.caja.position.set(cx, cy);
    this.pista.position.set(cx, cy - this.lado / 2 - 58);
  }

  override resize(): void {
    this.disponer();
    if (this.cartas[this.visible]!.caja.visible) this.pintar(this.cartas[this.visible]!, this.actual, null);
  }

  private activar(si: boolean): void {
    this.botonDistinta.activo = si;
    this.botonIgual.activo = si;
  }

  private colorDe(f: Figura): number {
    return this.p.colores === 1 ? TINTA : colorDe(COLORES[f.color]!, this.ctx.daltonico);
  }

  private pintar(c: Carta, f: Figura, marco: 'acierto' | 'fallo' | null): void {
    const L = this.lado;
    const color = this.colorDe(f);
    c.g.clear();
    c.g.roundRect(-L / 2, -L / 2, L, L, L * 0.12).fill({ color: PANEL, alpha: 0.92 });
    c.g.roundRect(-L / 2, -L / 2, L, L, L * 0.12).stroke({
      width: marco ? 7 : 3,
      color: marco === 'acierto' ? ACIERTO : marco === 'fallo' ? FALLO : BORDE,
    });
    dibujarFigura(c.g, FORMAS[f.forma]!, 0, 0, L * 0.29, color, RELLENOS[f.relleno]!);
    // Modo daltónico: cada color lleva además su propia marca en la esquina.
    if (this.ctx.daltonico && this.p.colores > 1) {
      dibujarFigura(c.g, COLORES[f.color]!.marca, -L / 2 + L * 0.13, -L / 2 + L * 0.13, L * 0.05, color);
    }
  }

  private figuraAlAzar(): Figura {
    const p = this.p;
    return {
      forma: this.azar.entero(0, p.formas - 1),
      color: this.azar.entero(0, p.colores - 1),
      relleno: this.azar.entero(0, p.rellenos - 1),
    };
  }

  /** Genera la figura siguiente: igual, casi igual (cambia un solo rasgo) o claramente distinta. */
  private generar(previa: Figura): Figura {
    const p = this.p;
    // El nivel puede haber cambiado: los índices de la figura anterior se acotan al nuevo juego de rasgos.
    const base: Figura = {
      forma: Math.min(previa.forma, p.formas - 1),
      color: Math.min(previa.color, p.colores - 1),
      relleno: Math.min(previa.relleno, p.rellenos - 1),
    };
    const forzarIgual = this.ctx.practica && this.marcador.ensayos === 0;
    if (forzarIgual || this.azar.probabilidad(P_IGUAL)) {
      // Solo es «igual» si la figura anterior sigue siendo posible tal cual.
      if (base.forma === previa.forma && base.color === previa.color && base.relleno === previa.relleno) return base;
    }
    const otro = (valor: number, total: number): number => (valor + this.azar.entero(1, total - 1)) % total;
    if (this.azar.probabilidad(p.casiIguales)) {
      const rasgos: Array<'forma' | 'color' | 'relleno'> = ['forma'];
      if (p.colores > 1) rasgos.push('color');
      if (p.rellenos > 1) rasgos.push('relleno');
      const rasgo = this.azar.elegir(rasgos);
      const f = { ...base };
      if (rasgo === 'forma') f.forma = otro(base.forma, p.formas);
      else if (rasgo === 'color') f.color = otro(base.color, p.colores);
      else f.relleno = otro(base.relleno, p.rellenos);
      return f;
    }
    return {
      forma: otro(base.forma, p.formas),
      color: this.azar.entero(0, p.colores - 1),
      relleno: this.azar.entero(0, p.rellenos - 1),
    };
  }

  private mismo(a: Figura, b: Figura): boolean {
    return a.forma === b.forma && a.color === b.color && a.relleno === b.relleno;
  }

  private primera(): void {
    this.actual = this.figuraAlAzar();
    this.mostrarCarta();
    this.pista.text = 'Memoriza esta figura';
    this.despues(this.ctx.practica ? 1.6 : 1.1, () => this.siguiente());
  }

  /** Cambia de carta: la anterior se va por la izquierda y la nueva entra por la derecha. */
  private mostrarCarta(): void {
    const sale = this.cartas[this.visible]!;
    this.visible = 1 - this.visible;
    const entra = this.cartas[this.visible]!;
    const cx = this.zona.x + this.zona.w / 2;
    const paso = this.ctx.movimientoReducido ? 0 : this.lado * 0.45;
    if (sale.caja.visible) {
      this.animar(sale.caja, { x: cx - paso, alpha: 0 }, 0.13, {
        alTerminar: () => {
          sale.caja.visible = false;
        },
      });
    }
    this.pintar(entra, this.actual, null);
    entra.caja.visible = true;
    entra.caja.alpha = 0;
    entra.caja.x = cx + paso;
    this.animar(entra.caja, { x: cx, alpha: 1 }, 0.13);
  }

  private siguiente(): void {
    this.anterior = this.actual;
    this.actual = this.generar(this.anterior);
    this.eraIgual = this.mismo(this.actual, this.anterior);
    this.mostrarCarta();
    this.pista.text = this.ctx.practica ? '¿Es igual que la anterior?' : '';
    this.ctx.marcarEstimulo();
    this.fase = 'respuesta';
    this.activar(true);
    this.limite = this.p.limite * this.ctx.factorTiempo;
    if (!this.ctx.practica) this.idLimite = this.despues(this.limite / 1000, () => this.resolver(null, null));
    this.botonIgual.resaltar(this.ctx.practica && this.eraIgual);
    this.botonDistinta.resaltar(this.ctx.practica && !this.eraIgual);
  }

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    if (this.fase !== 'respuesta') return;
    const dijoIgual = e.zona === 'igual' ? true : e.zona === 'distinta' ? false : null;
    if (dijoIgual === null) return;
    const tr = this.trValido(e);
    if (tr === null) return;
    this.resolver(dijoIgual, tr);
  }

  private resolver(dijoIgual: boolean | null, tr: number | null): void {
    if (this.fase !== 'respuesta') return;
    this.fase = 'pausa';
    this.ctx.cancelar(this.idLimite);
    this.activar(false);
    this.botonIgual.resaltar(false);
    this.botonDistinta.resaltar(false);
    const carta = this.cartas[this.visible]!;
    const x = carta.caja.position.x;
    const y = carta.caja.position.y - this.lado / 2;
    let pausa = 0.1;
    if (dijoIgual === null) {
      this.marcador.fallo({ tipo: 'omision', x, y });
      this.pintar(carta, this.actual, 'fallo');
      pausa = 0.4;
    } else if (dijoIgual === this.eraIgual) {
      (dijoIgual ? this.botonIgual : this.botonDistinta).marcar('acierto');
      if (tr !== null && !this.marcador.trInvalido) {
        if (this.eraIgual) {
          this.sumaIgual += tr;
          this.nIgual++;
        } else {
          this.sumaDistinta += tr;
          this.nDistinta++;
        }
      }
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, x, y });
    } else {
      (dijoIgual ? this.botonIgual : this.botonDistinta).marcar('fallo');
      // Decir «igual» cuando no lo era es una falsa alarma.
      this.marcador.fallo({ tipo: dijoIgual ? 'comision' : 'error', x, y });
      this.pintar(carta, this.actual, 'fallo');
      this.pista.text = this.eraIgual ? 'Era igual' : 'Era distinta';
      pausa = 0.55;
    }
    this.ctx.seguir(pausa, () => this.siguiente());
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.ctx.t > 5) extra.porMinuto = (this.marcador.aciertos / this.ctx.t) * 60;
    if (this.nIgual >= 3) extra.trIgual = this.sumaIgual / this.nIgual;
    if (this.nDistinta >= 3) extra.trDistinta = this.sumaDistinta / this.nDistinta;
    return { extra };
  }
}
