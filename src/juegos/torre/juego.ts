/**
 * Torre: lógica y escena. Ver `definicion.ts` para la tarea, la curva y el resolvedor.
 */
import { Container, Graphics, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import type { Rect } from '../../motor/disposicion';
import { dibujarFigura, dibujarFlecha } from '../../motor/figuras';
import type { BarraTiempo } from '../../motor/kit';
import { ACIERTO, AVISO, BORDE, COLORES, PANEL, PANEL_CLARO, TENUE, TINTA, colorDe, type MarcaColor } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import {
  caminoTorre,
  claveTorre,
  copiarTorre,
  generarTorre,
  movimientoValido,
  moverTorre,
  type EstadoTorre,
  type ParamsTorre,
  type PuzleTorre,
} from './definicion';

const MAX_BOLAS = 4;
const VARILLAS = 3;
const ANCHO_BARRA = 600;
/** Las bolas se dibujan una vez con este radio y luego se escalan. */
const RADIO_DIBUJO = 100;

/** Un tablero de tres varillas con sus bolas (el grande y la miniatura del objetivo). */
class Tablero {
  readonly caja = new Container();
  readonly fondo = new Graphics();
  readonly guia = new Graphics();
  readonly bolas: Container[] = [];
  /** Geometría (en coordenadas del tablero de juego). */
  zona: Rect = { x: 0, y: 0, w: 0, h: 0 };
  radio = 10;
  private yBase = 0;
  private capacidades: readonly number[] = [3, 2, 1];

  /**
   * `holgura`: espacio libre sobre la varilla más alta, en radios de bola (el tablero de
   * juego necesita sitio para la bola cogida y la flecha de ayuda; la miniatura, casi nada).
   */
  constructor(
    colores: readonly { color: number; marca: MarcaColor }[],
    private readonly holgura: number,
  ) {
    this.caja.addChild(this.fondo, this.guia);
    for (let i = 0; i < MAX_BOLAS; i++) {
      const c = colores[i]!;
      const g = new Graphics();
      g.circle(0, 0, RADIO_DIBUJO).fill({ color: c.color });
      g.circle(0, 0, RADIO_DIBUJO).stroke({ width: 7, color: 0xffffff, alpha: 0.28 });
      // La marca de forma identifica la bola sin depender del color.
      dibujarFigura(g, c.marca, 0, 0, RADIO_DIBUJO * 0.48, 0x0b0d14, 'solido', 0, 0.82);
      const bola = new Container();
      bola.addChild(g);
      bola.visible = false;
      this.caja.addChild(bola);
      this.bolas.push(bola);
    }
  }

  /** Centro (x) de una varilla. */
  xVarilla(v: number): number {
    return this.zona.x + (this.zona.w / VARILLAS) * (v + 0.5);
  }

  /** Centro (y) del hueco `nivel` de una varilla (0 = abajo). */
  yHueco(nivel: number): number {
    return this.yBase - this.radio - nivel * 2 * this.radio;
  }

  /** Altura a la que flota una bola cogida. */
  yCogida(): number {
    return this.yBase - this.capacidades[0]! * 2 * this.radio - this.radio * 1.6;
  }

  /** Varilla a la que corresponde un punto del tablero (o −1 si queda fuera de él). */
  varillaEn(x: number, y: number): number {
    const z = this.zona;
    if (x < z.x || x > z.x + z.w || y < z.y - 20 || y > z.y + z.h + 90) return -1;
    return Math.min(VARILLAS - 1, Math.floor((x - z.x) / (z.w / VARILLAS)));
  }

  /** Ajusta el tablero a un rectángulo y dibuja peana y varillas. */
  disponer(zona: Rect, capacidades: readonly number[]): void {
    this.zona = zona;
    this.capacidades = capacidades;
    const columna = zona.w / VARILLAS;
    const maxima = capacidades[0]!;
    this.radio = Math.min(columna * 0.3, zona.h / (2 * maxima + 0.5 + this.holgura));
    const r = this.radio;
    const peana = r * 0.5;
    this.yBase = zona.y + zona.h - peana;
    const g = this.fondo;
    g.clear();
    for (let v = 0; v < VARILLAS; v++) {
      const x = this.xVarilla(v);
      const altura = capacidades[v]! * 2 * r + r * 0.4;
      g.roundRect(x - r * 0.13, this.yBase - altura, r * 0.26, altura, r * 0.13).fill({ color: BORDE });
    }
    g.roundRect(zona.x + columna * 0.06, this.yBase, zona.w - columna * 0.12, peana, peana / 2).fill({ color: PANEL_CLARO });
    g.roundRect(zona.x + columna * 0.06, this.yBase, zona.w - columna * 0.12, peana, peana / 2).stroke({ width: 2, color: BORDE });
    for (const bola of this.bolas) bola.scale.set(r / RADIO_DIBUJO);
  }

  /** Coloca todas las bolas donde dice el estado (sin animación). */
  colocar(estado: EstadoTorre): void {
    for (const bola of this.bolas) bola.visible = false;
    for (let v = 0; v < estado.length; v++) {
      const pila = estado[v]!;
      for (let nivel = 0; nivel < pila.length; nivel++) {
        const bola = this.bolas[pila[nivel]!]!;
        bola.visible = true;
        bola.position.set(this.xVarilla(v), this.yHueco(nivel));
      }
    }
  }
}

export default class Torre extends JuegoBase<ParamsTorre> {
  private principal!: Tablero;
  private modelo!: Tablero;
  private marco!: Graphics;
  private rotulo!: Text;
  private contador!: Text;
  private pista!: Text;
  private barra!: BarraTiempo;
  private etiquetas: Text[] = [];

  private fase: 'espera' | 'jugando' | 'resuelto' = 'espera';
  private puzle: PuzleTorre | null = null;
  private estado: EstadoTorre = [[], [], []];
  /** Varilla de la que se ha cogido una bola (−1 si no hay ninguna cogida). */
  private elegida = -1;
  private arrastrando = false;
  private usados = 0;
  private permitidos = 0;
  private limite = 0;
  private finPlazo = 0;
  private idLimite = 0;
  private haMovido = false;

  private optimas = 0;
  private sumaPlan = 0;
  private cuentaPlan = 0;

  init(): void {
    const colores = COLORES.slice(0, MAX_BOLAS).map((c) => ({ color: colorDe(c, this.ctx.daltonico), marca: c.marca }));
    this.marco = this.grafico();
    this.modelo = new Tablero(colores, 0.9);
    this.principal = new Tablero(colores, 3.7);
    this.raiz.addChild(this.modelo.caja, this.principal.caja);
    this.rotulo = this.texto('Objetivo', { tam: 34, peso: '700', color: TENUE, espaciado: 2 });
    this.contador = this.texto('', { tam: 44, peso: '700' });
    this.pista = this.texto('', { tam: 36, peso: '500', color: TENUE, anchoMax: 900 });
    this.barra = this.ctx.ui.barraTiempo(ANCHO_BARRA, this.ctx.color);
    this.barra.visible = false;
    if (!this.ctx.tactil) {
      for (let v = 0; v < VARILLAS; v++) {
        const t = this.texto(String(v + 1), { tam: 30, peso: '700', color: TENUE });
        t.alpha = 0.8;
        this.etiquetas.push(t);
      }
    }
    this.principal.caja.alpha = 0;
    this.modelo.caja.alpha = 0;
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const capacidades = this.puzle ? this.puzle.capacidades : [3, 2, 1];
    const borde = 40;
    let zonaModelo: Rect;
    let zonaPrincipal: Rect;
    let xInfo: number;
    let yInfo: number;
    if (vertical) {
      // Arriba el objetivo, debajo el marcador de movimientos y, ocupando el resto, el tablero.
      const hModelo = Math.min(430, alto * 0.27);
      const wModelo = Math.min(ancho - 2 * borde - 60, hModelo * 1.9);
      zonaModelo = { x: (ancho - wModelo) / 2, y: borde + 58, w: wModelo, h: hModelo - 58 };
      xInfo = ancho / 2;
      yInfo = zonaModelo.y + zonaModelo.h + 78;
      const yTablero = yInfo + 96;
      zonaPrincipal = { x: borde, y: yTablero, w: ancho - 2 * borde, h: alto - yTablero - 150 };
    } else {
      // En apaisado: a la izquierda el objetivo y el marcador; a la derecha, el tablero.
      const wLateral = Math.min(560, ancho * 0.3);
      const hModelo = Math.min(alto * 0.42, wLateral * 0.62);
      zonaModelo = { x: borde + 20, y: alto * 0.2, w: wLateral - 40, h: hModelo };
      xInfo = borde + wLateral / 2;
      yInfo = zonaModelo.y + zonaModelo.h + 90;
      const x = borde + wLateral + 40;
      zonaPrincipal = { x, y: 50, w: ancho - x - borde, h: alto - 50 - 150 };
    }
    this.modelo.disponer(zonaModelo, capacidades);
    this.principal.disponer(zonaPrincipal, capacidades);

    // Marco del objetivo.
    const m = 26;
    this.marco.clear();
    this.marco
      .roundRect(zonaModelo.x - m, zonaModelo.y - m - 50, zonaModelo.w + 2 * m, zonaModelo.h + 2 * m + 50, 30)
      .fill({ color: PANEL, alpha: 0.7 });
    this.marco
      .roundRect(zonaModelo.x - m, zonaModelo.y - m - 50, zonaModelo.w + 2 * m, zonaModelo.h + 2 * m + 50, 30)
      .stroke({ width: 2.5, color: BORDE });
    this.rotulo.position.set(zonaModelo.x + zonaModelo.w / 2, zonaModelo.y - m - 16);

    this.contador.position.set(xInfo, yInfo);
    this.barra.position.set(xInfo, yInfo + 56);
    this.barra.scale.x = Math.min(ANCHO_BARRA, (vertical ? ancho : zonaModelo.w + 2 * m) - 40) / ANCHO_BARRA;
    this.pista.position.set(zonaPrincipal.x + zonaPrincipal.w / 2, alto - 58);
    this.pista.style.wordWrapWidth = Math.min(900, zonaPrincipal.w);
    for (let v = 0; v < this.etiquetas.length; v++) {
      this.etiquetas[v]!.position.set(this.principal.xVarilla(v), zonaPrincipal.y + zonaPrincipal.h + 34);
    }
    if (this.puzle) {
      for (const bola of this.principal.bolas) this.ctx.anim.parar(bola);
      this.modelo.colocar(this.puzle.objetivo);
      this.principal.colocar(this.estado);
      this.levantar();
      this.pintarGuia();
    }
  }

  override resize(): void {
    this.disponer();
  }

  private nuevoEnsayo(): void {
    // Si el reloj se agotó durante la pausa entre puzles, no se empieza otro.
    if (this.ctx.agotado) {
      this.ctx.terminar();
      return;
    }
    const p = this.p;
    // En la práctica, puzles de uno o dos movimientos y con margen de sobra.
    const puzle = generarTorre(this.azar, p.bolas, this.ctx.practica ? Math.min(2, p.minimo) : p.minimo);
    this.puzle = puzle;
    this.estado = copiarTorre(puzle.inicio);
    this.elegida = -1;
    this.arrastrando = false;
    this.usados = 0;
    this.permitidos = puzle.minimo + (this.ctx.practica ? 6 : p.margen);
    this.haMovido = false;
    this.disponer();
    this.pintarContador();
    this.pista.text = '';
    this.pintarGuia();
    this.animar(this.principal.caja, { alpha: 1 }, 0.25);
    this.animar(this.modelo.caja, { alpha: 1 }, 0.25);
    this.ctx.marcarEstimulo();
    this.fase = 'jugando';

    this.limite = p.limite * this.ctx.factorTiempo;
    this.finPlazo = this.ctx.t + this.limite / 1000;
    this.barra.visible = !this.ctx.practica;
    this.barra.poner(1);
    if (!this.ctx.practica) this.idLimite = this.despues(this.limite / 1000, () => this.fallar(true));
  }

  private pintarContador(): void {
    const quedan = this.permitidos - this.usados;
    this.contador.text = `Movimientos: ${this.usados} / ${this.permitidos}`;
    this.contador.style.fill = quedan <= 1 && this.fase !== 'resuelto' && !this.ctx.practica ? AVISO : TINTA;
  }

  /** Sube la bola cogida por encima de su varilla. */
  private levantar(): void {
    if (this.elegida < 0) return;
    const pila = this.estado[this.elegida]!;
    const bola = this.principal.bolas[pila[pila.length - 1]!]!;
    bola.position.set(this.principal.xVarilla(this.elegida), this.principal.yCogida());
  }

  /**
   * Guías: con una bola cogida, un aro en cada hueco donde puede soltarse; en la práctica,
   * además, una flecha con el siguiente movimiento de la solución más corta.
   */
  private pintarGuia(): void {
    const g = this.principal.guia;
    const puzle = this.puzle;
    g.clear();
    if (!puzle || this.fase === 'resuelto') return;
    const t = this.principal;
    const r = t.radio;
    if (this.elegida >= 0) {
      for (let v = 0; v < VARILLAS; v++) {
        if (!movimientoValido(this.estado, puzle.capacidades, this.elegida, v)) continue;
        g.circle(t.xVarilla(v), t.yHueco(this.estado[v]!.length), r * 0.92).stroke({ width: 4, color: this.ctx.color, alpha: 0.55 });
      }
    }
    if (!this.ctx.practica) return;
    const camino = caminoTorre(this.estado, puzle.objetivo, puzle.capacidades);
    const paso = camino[0];
    if (!paso) return;
    const [de, a] = paso;
    if (this.elegida >= 0 && this.elegida !== de) {
      this.pista.text = 'Esa no: vuelve a tocar la varilla para dejar la bola';
      return;
    }
    this.pista.text =
      this.elegida === de
        ? `Ahora suéltala en la varilla ${a + 1}`
        : `Coge la bola de arriba de la varilla ${de + 1}`;
    const y = t.yCogida() - r * 1.5;
    const x0 = t.xVarilla(de);
    const x1 = t.xVarilla(a);
    g.moveTo(x0, y).lineTo(x1 - Math.sign(x1 - x0) * r * 0.8, y).stroke({ width: 7, color: this.ctx.color, alpha: 0.85, cap: 'round' });
    dibujarFlecha(g, x1 - Math.sign(x1 - x0) * r * 0.55, y, r * 0.45, x1 > x0 ? 0 : Math.PI, this.ctx.color, 0.9);
  }

  override update(): void {
    if (this.fase === 'jugando' && this.barra.visible) {
      this.barra.poner((this.finPlazo - this.ctx.t) / (this.limite / 1000));
    }
  }

  onInput(e: Entrada): void {
    if (this.fase !== 'jugando') return;
    let varilla = -1;
    if (e.tipo === 'tecla') {
      const n = Number(e.caracter);
      if (e.caracter !== '' && n >= 1 && n <= VARILLAS) varilla = n - 1;
    } else if (e.tipo === 'abajo' || e.tipo === 'arriba') {
      varilla = this.principal.varillaEn(e.x, e.y);
    }
    if (varilla < 0) {
      if (e.tipo === 'arriba') this.arrastrando = false;
      return;
    }
    if (e.tipo === 'arriba') {
      // Soltar tras arrastrar hasta otra varilla equivale a tocarla.
      const soltar = this.arrastrando && this.elegida >= 0 && varilla !== this.elegida;
      this.arrastrando = false;
      if (soltar) this.tocar(varilla, e);
      return;
    }
    this.tocar(varilla, e);
  }

  /** Toque (o tecla) sobre una varilla: coge su bola de arriba, la devuelve o la suelta ahí. */
  private tocar(varilla: number, e: Entrada): void {
    const puzle = this.puzle;
    if (!puzle) return;
    const t = this.principal;
    if (this.elegida < 0) {
      if (this.estado[varilla]!.length === 0) return;
      if (!this.haMovido) {
        // Tiempo de planificación: lo que se tarda en tocar la primera bola.
        this.haMovido = true;
        const tr = this.ctx.tr(e);
        if (tr > 0 && !this.marcador.trInvalido) {
          this.sumaPlan += tr;
          this.cuentaPlan++;
        }
      }
      this.elegida = varilla;
      this.arrastrando = e.tipo === 'abajo';
      const pila = this.estado[varilla]!;
      const bola = t.bolas[pila[pila.length - 1]!]!;
      this.ctx.anim.parar(bola);
      bola.position.x = t.xVarilla(varilla);
      this.animar(bola, { y: t.yCogida() }, this.ctx.movimientoReducido ? 0.01 : 0.1);
      this.ctx.sonido.efecto('toque', { pan: this.ctx.sonido.pan(t.xVarilla(varilla)) });
      this.pintarGuia();
      return;
    }
    const origen = this.elegida;
    const pila = this.estado[origen]!;
    const bola = t.bolas[pila[pila.length - 1]!]!;
    const corto = this.ctx.movimientoReducido ? 0.01 : 0.1;
    if (varilla === origen) {
      // Devolverla a su sitio no gasta movimiento.
      this.elegida = -1;
      this.arrastrando = false;
      this.animar(bola, { y: t.yHueco(pila.length - 1) }, corto);
      this.pintarGuia();
      return;
    }
    if (!movimientoValido(this.estado, puzle.capacidades, origen, varilla)) {
      // Varilla llena: la bola sigue cogida.
      this.ctx.sonido.efecto('baja', { volumen: 0.6 });
      this.ctx.fx.sacudir(0.3);
      return;
    }
    moverTorre(this.estado, origen, varilla);
    this.elegida = -1;
    this.arrastrando = false;
    this.usados++;
    const x = t.xVarilla(varilla);
    const y = t.yHueco(this.estado[varilla]!.length - 1);
    this.ctx.anim.parar(bola);
    bola.position.y = t.yCogida();
    this.animar(bola, { x }, corto * 1.4, {
      alTerminar: () => this.animar(bola, { y }, corto),
    });
    this.ctx.sonido.efecto('colocar', { pan: this.ctx.sonido.pan(x) });
    this.pintarContador();

    if (claveTorre(this.estado) === claveTorre(puzle.objetivo)) {
      this.completar(e, x, y);
    } else if (this.usados >= this.permitidos) {
      this.fallar(false);
    } else {
      this.pintarGuia();
    }
  }

  private completar(e: Entrada, x: number, y: number): void {
    const puzle = this.puzle!;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.principal.guia.clear();
    this.barra.visible = false;
    const optimo = this.usados === puzle.minimo;
    if (optimo) this.optimas++;
    const tr = this.ctx.tr(e);
    this.marcador.acierto({ tr: tr > 0 ? tr : undefined, limite: this.limite, peso: puzle.minimo / 3, x, y });
    this.pintarContador();
    this.contador.style.fill = ACIERTO;
    this.pista.text = optimo
      ? 'En el mínimo de movimientos'
      : `Resuelto. Se podía en ${puzle.minimo} ${puzle.minimo === 1 ? 'movimiento' : 'movimientos'}`;
    if (optimo) this.ctx.fx.anillo(x, y, ACIERTO, this.principal.radio * 3, 0.5);
    this.cerrar(optimo ? 0.9 : 1.3);
  }

  /** Puzle fallido: se acabaron los movimientos o el tiempo. */
  private fallar(porTiempo: boolean): void {
    const puzle = this.puzle;
    if (this.fase !== 'jugando' || !puzle) return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.principal.guia.clear();
    this.barra.visible = false;
    const x = this.principal.zona.x + this.principal.zona.w / 2;
    const y = this.principal.zona.y + this.principal.zona.h / 2;
    this.marcador.fallo({ tipo: porTiempo ? 'omision' : 'error', x, y });
    this.pista.text = porTiempo
      ? `Se acabó el tiempo. Se podía en ${puzle.minimo} movimientos`
      : `Sin movimientos. Se podía en ${puzle.minimo}`;
    this.cerrar(1.6);
  }

  private cerrar(espera: number): void {
    this.despues(espera, () => {
      this.animar(this.principal.caja, { alpha: 0 }, 0.2);
      this.animar(this.modelo.caja, { alpha: 0 }, 0.2);
      this.fase = 'espera';
      this.ctx.seguir(0.25, () => {
        this.pista.text = '';
        this.nuevoEnsayo();
      });
    });
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    const ensayos = this.marcador.ensayos;
    const resultado: ResultadoJuego = { extra };
    if (ensayos > 0) {
      // Aquí la «velocidad» de las estrellas es resolver en el mínimo, no ir deprisa.
      extra.optimas = this.optimas / ensayos;
      resultado.velocidad = this.optimas / ensayos;
    }
    if (this.cuentaPlan > 0) extra.planificacion = this.sumaPlan / this.cuentaPlan;
    return resultado;
  }
}
