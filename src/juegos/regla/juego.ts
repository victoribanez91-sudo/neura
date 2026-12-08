/**
 * Cambio de regla: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import type { Container, Graphics, Text } from 'pixi.js';
import { rebote } from '../../motor/animacion';
import { JuegoBase } from '../../motor/base';
import { repartir } from '../../motor/disposicion';
import { dibujarFigura } from '../../motor/figuras';
import type { Boton } from '../../motor/kit';
import { ACIERTO, BORDE, COLORES, FALLO, PANEL, PANEL_CLARO, TENUE, TINTA, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import {
  NOMBRE_REGLA,
  REGLAS,
  generarEstimulo,
  ladoCorrecto,
  siguienteRegla,
  type Estimulo,
  type ParamsRegla,
  type Regla,
} from './definicion';

/**
 * Los dos colores de las figuras: amarillo (botón izquierdo) y morado (botón derecho). Se
 * distinguen también en la paleta para daltonismo y sus marcas (estrella y rombo) no se
 * confunden con las dos formas del juego (círculo y cuadrado).
 */
const COLOR_IZQ = COLORES[3]!;
const COLOR_DER = COLORES[4]!;
const OSCURO = 0x0b0d14;

/** Qué significa cada botón (izquierdo, derecho) con cada regla. */
const ETIQUETAS: Record<Regla, readonly [string, string]> = {
  color: [COLOR_IZQ.nombre, COLOR_DER.nombre],
  forma: ['Círculo', 'Cuadrado'],
  tamano: ['Pequeño', 'Grande'],
};

/**
 * Las filas de cada botón (icono + palabra) van centradas: así queda libre la esquina donde
 * el botón pinta la marca de acierto o fallo.
 */
const X_ICONO = -85;
const X_TEXTO = -37;

const ALTO_ROTULO = 92;
/** Hueco reservado al icono de la regla dentro del rótulo y margen a cada lado. */
const ANCHO_ICONO = 76;
const MARGEN_ROTULO = 40;

export default class CambioDeRegla extends JuegoBase<ParamsRegla> {
  private rotulo!: Container;
  private gRotulo!: Graphics;
  private nombreRegla!: Text;
  private carta!: Container;
  private gCarta!: Graphics;
  private ayuda!: Text;
  private botonIzq!: Boton;
  private botonDer!: Boton;
  private filasIzq: Text[] = [];
  private filasDer: Text[] = [];
  private lado = 400;

  private fase: 'espera' | 'respuesta' | 'pausa' = 'espera';
  /** Reglas en juego ahora mismo (2 o 3). */
  private cuantas = 2;
  private reglaActual: Regla = 'color';
  private estimulo: Estimulo = { color: 0, forma: 0, tamano: 0 };
  /** El ensayo en curso es el primero tras un cambio de regla. */
  private esCambio = false;
  private primero = true;
  /** Los botones resaltan la fila de la regla en vigor (niveles con aviso previo y práctica). */
  private conGuia = true;
  private limite = 0;
  private idLimite = 0;

  private sumaCambio = 0;
  private nCambio = 0;
  private sumaRepite = 0;
  private nRepite = 0;
  private ensayosCambio = 0;
  private aciertosCambio = 0;

  init(): void {
    this.cuantas = this.ctx.practica ? 2 : this.p.reglas;
    this.conGuia = this.ctx.practica || this.p.aviso > 0;
    this.reglaActual = this.ctx.practica ? 'color' : this.azar.elegir(REGLAS.slice(0, this.cuantas));

    this.rotulo = this.contenedor();
    this.gRotulo = this.grafico(this.rotulo);
    this.nombreRegla = this.texto('', { tam: 58, peso: '800', espaciado: 3 }, this.rotulo);
    this.carta = this.contenedor();
    this.gCarta = this.grafico(this.carta);
    this.carta.visible = false;
    this.ayuda = this.texto('', { tam: 38, peso: '500', color: TENUE, anchoMax: 900 });

    this.botonIzq = this.boton({
      id: 'izq',
      teclas: ['ArrowLeft', 'KeyA'],
      atajo: '←',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
      dibujo: (g, _w, h) => this.dibujarBoton(g, h, 0),
    });
    this.botonDer = this.boton({
      id: 'der',
      teclas: ['ArrowRight', 'KeyD'],
      atajo: '→',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
      dibujo: (g, _w, h) => this.dibujarBoton(g, h, 1),
    });
    // Los rótulos de cada fila cuelgan del propio botón: se mueven y se encogen con él.
    for (const r of REGLAS) {
      const izq = this.ctx.ui.texto(ETIQUETAS[r][0], { tam: 32, peso: '600' });
      izq.anchor.set(0, 0.5);
      this.botonIzq.addChild(izq);
      this.filasIzq.push(izq);
      const der = this.ctx.ui.texto(ETIQUETAS[r][1], { tam: 32, peso: '600' });
      der.anchor.set(0, 0.5);
      this.botonDer.addChild(der);
      this.filasDer.push(der);
    }

    this.disponer();
    this.pintarRotulo();
    this.despues(0.7, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const { estimulo, botones } = repartir(ancho, alto, vertical ? 230 : 190, { anchoMaxBotones: 1100 });
    const hueco = 28;
    const w = (botones.w - hueco) / 2;
    this.botonIzq.colocar(botones.x + w / 2, botones.y + botones.h / 2, w, botones.h);
    this.botonDer.colocar(botones.x + w + hueco + w / 2, botones.y + botones.h / 2, w, botones.h);
    this.actualizarBotones();

    // De arriba abajo: rótulo de la regla, carta con la figura y línea de ayuda.
    this.lado = Math.max(200, Math.min(estimulo.w * 0.62, (estimulo.h - 190) * 0.9, vertical ? 540 : 440));
    const cx = estimulo.x + estimulo.w / 2;
    const cy = estimulo.y + (estimulo.h + 130) / 2;
    this.carta.position.set(cx, cy);
    this.rotulo.position.set(cx, cy - this.lado / 2 - 78);
    this.ayuda.position.set(cx, cy + this.lado / 2 + 46);
    this.ayuda.style.wordWrapWidth = Math.min(900, ancho - 80);
  }

  override resize(): void {
    this.disponer();
    if (this.carta.visible) this.pintarCarta(null);
  }

  // ───────────────────────────── Dibujo ─────────────────────────────

  /** Separación vertical entre las filas de un botón. */
  private pasoFilas(alto: number): number {
    return Math.min(56, (alto - 40) / this.cuantas);
  }

  /** Iconos de un botón: una fila por regla en juego, con el valor que le toca a ese lado. */
  private dibujarBoton(g: Graphics, h: number, lado: 0 | 1): void {
    const paso = this.pasoFilas(h);
    const y0 = -((this.cuantas - 1) * paso) / 2;
    const x = X_ICONO;
    for (let i = 0; i < this.cuantas; i++) {
      const r = REGLAS[i]!;
      const y = y0 + i * paso;
      const alfa = this.conGuia && r !== this.reglaActual ? 0.3 : 1;
      if (r === 'color') {
        // Una pastilla de color (ni círculo ni cuadrado: la forma es otra regla).
        const c = lado === 0 ? COLOR_IZQ : COLOR_DER;
        g.roundRect(x - 30, y - 17, 60, 34, 17).fill({ color: colorDe(c, this.ctx.daltonico), alpha: alfa });
        if (this.ctx.daltonico) dibujarFigura(g, c.marca, x, y, 11, OSCURO, 'solido', 0, alfa);
      } else if (r === 'forma') {
        dibujarFigura(g, lado === 0 ? 'circulo' : 'cuadrado', x, y, 17, TINTA, 'hueco', 0, alfa);
      } else {
        g.circle(x, y, lado === 0 ? 7 : 17).fill({ color: TINTA, alpha: alfa });
      }
    }
  }

  private colocarFilas(b: Boton, filas: Text[]): void {
    const paso = this.pasoFilas(b.alto);
    const y0 = -((this.cuantas - 1) * paso) / 2;
    const tam = Math.round(Math.min(34, paso * 0.64));
    for (let i = 0; i < filas.length; i++) {
      const t = filas[i]!;
      t.visible = i < this.cuantas;
      t.position.set(X_TEXTO, y0 + i * paso);
      if (t.style.fontSize !== tam) t.style.fontSize = tam;
      t.alpha = this.conGuia && REGLAS[i] !== this.reglaActual ? 0.3 : 1;
    }
  }

  /** Pone al día los dos botones (filas visibles, fila resaltada, tamaños). */
  private actualizarBotones(): void {
    this.colocarFilas(this.botonIzq, this.filasIzq);
    this.colocarFilas(this.botonDer, this.filasDer);
    this.botonIzq.refrescar();
    this.botonDer.refrescar();
  }

  /** Rótulo grande con el icono y el nombre de la regla en vigor (se ajusta al ancho del nombre). */
  private pintarRotulo(): void {
    const g = this.gRotulo;
    const h = ALTO_ROTULO;
    const d = this.ctx.daltonico;
    this.nombreRegla.text = NOMBRE_REGLA[this.reglaActual];
    // De izquierda a derecha: margen, icono, separación, nombre, margen.
    const anchoNombre = this.nombreRegla.width;
    const w = MARGEN_ROTULO + ANCHO_ICONO + 24 + anchoNombre + MARGEN_ROTULO;
    const x = -w / 2 + MARGEN_ROTULO + ANCHO_ICONO / 2;
    this.nombreRegla.position.set(w / 2 - MARGEN_ROTULO - anchoNombre / 2, 0);
    g.clear();
    g.roundRect(-w / 2, -h / 2, w, h, h / 2).fill({ color: PANEL_CLARO, alpha: 0.96 });
    g.roundRect(-w / 2, -h / 2, w, h, h / 2).stroke({ width: 3.5, color: this.ctx.color });
    if (this.reglaActual === 'color') {
      g.circle(x - 15, 0, 18).fill({ color: colorDe(COLOR_IZQ, d) });
      g.circle(x + 15, 0, 18).fill({ color: colorDe(COLOR_DER, d) });
      if (d) {
        dibujarFigura(g, COLOR_IZQ.marca, x - 15, 0, 9, OSCURO);
        dibujarFigura(g, COLOR_DER.marca, x + 15, 0, 9, OSCURO);
      }
    } else if (this.reglaActual === 'forma') {
      dibujarFigura(g, 'circulo', x - 19, 0, 16, TINTA, 'hueco');
      dibujarFigura(g, 'cuadrado', x + 19, 0, 16, TINTA, 'hueco');
    } else {
      g.circle(x - 24, 0, 7).fill({ color: TINTA });
      g.circle(x + 12, 0, 18).fill({ color: TINTA });
    }
  }

  private pintarCarta(marco: 'acierto' | 'fallo' | null): void {
    const L = this.lado;
    const e = this.estimulo;
    const g = this.gCarta;
    g.clear();
    g.roundRect(-L / 2, -L / 2, L, L, L * 0.12).fill({ color: PANEL, alpha: 0.92 });
    g.roundRect(-L / 2, -L / 2, L, L, L * 0.12).stroke({
      width: marco ? 7 : 3,
      color: marco === 'acierto' ? ACIERTO : marco === 'fallo' ? FALLO : BORDE,
    });
    const c = e.color === 0 ? COLOR_IZQ : COLOR_DER;
    // Con la regla TAMAÑO en juego hay figuras pequeñas y grandes; sin ella, todas medianas.
    const r = L * (this.cuantas >= 3 ? (e.tamano === 0 ? 0.15 : 0.34) : 0.26);
    dibujarFigura(g, e.forma === 0 ? 'circulo' : 'cuadrado', 0, 0, r, colorDe(c, this.ctx.daltonico));
    // Modo daltónico: cada color lleva su marca dentro de la figura.
    if (this.ctx.daltonico) dibujarFigura(g, c.marca, 0, 0, r * 0.42, OSCURO);
  }

  // ───────────────────────────── Ensayos ─────────────────────────────

  private nuevoEnsayo(): void {
    const p = this.p;
    this.fase = 'espera';
    this.carta.visible = false;

    // El nivel puede haber cruzado el 30: entra o sale la regla TAMAÑO.
    const cuantas = this.ctx.practica ? 2 : p.reglas;
    const conGuia = this.ctx.practica || p.aviso > 0;
    if (cuantas !== this.cuantas || conGuia !== this.conGuia) {
      this.cuantas = cuantas;
      this.conGuia = conGuia;
      this.actualizarBotones();
    }

    let nueva: Regla;
    if (this.ctx.practica) {
      // Práctica: unos ensayos con COLOR y después un único cambio a FORMA.
      nueva = this.marcador.aciertos >= 2 ? 'forma' : 'color';
    } else if (this.primero) {
      nueva = siguienteRegla(this.azar, this.reglaActual, cuantas, 0);
    } else {
      nueva = siguienteRegla(this.azar, this.reglaActual, cuantas, p.cambios);
    }
    this.esCambio = !this.primero && nueva !== this.reglaActual;
    this.estimulo = generarEstimulo(this.azar, nueva, cuantas, this.ctx.practica ? 0.5 : p.incongruentes);

    const aviso = this.ctx.practica ? 700 : p.aviso;
    if (aviso > 0) {
      // La regla se anuncia antes que la figura.
      this.ponerRegla(nueva, true);
      this.despues(Math.max(aviso, 150) / 1000, () => this.mostrar());
    } else {
      // Sin aviso: regla y figura llegan a la vez.
      this.despues(0.25, () => {
        this.ponerRegla(nueva, false);
        this.mostrar();
      });
    }
  }

  private ponerRegla(nueva: Regla, conSonido: boolean): void {
    const cambia = nueva !== this.reglaActual;
    this.reglaActual = nueva;
    this.ctx.anim.parar(this.rotulo);
    if (!cambia) {
      // Misma regla: el rótulo late apenas, para marcar el nuevo ensayo.
      this.rotulo.scale.set(1.04);
      this.animar(this.rotulo, { escala: 1 }, 0.18);
      return;
    }
    this.pintarRotulo();
    this.actualizarBotones();
    // La música cambia de color con la regla.
    this.ctx.sonido.color();
    if (conSonido) this.ctx.sonido.efecto('girar', { volumen: 1.3 });
    this.rotulo.scale.set(this.ctx.movimientoReducido ? 1 : 1.3);
    this.animar(this.rotulo, { escala: 1 }, 0.35, { curva: rebote });
    this.ctx.fx.anillo(this.rotulo.position.x, this.rotulo.position.y, this.ctx.color, 230, 0.45);
  }

  private mostrar(): void {
    this.pintarCarta(null);
    this.carta.visible = true;
    this.carta.alpha = 0;
    this.carta.scale.set(this.ctx.movimientoReducido ? 1 : 0.92);
    this.animar(this.carta, { alpha: 1, escala: 1 }, 0.12);
    this.ctx.marcarEstimulo();
    this.fase = 'respuesta';
    this.limite = this.p.limite * this.ctx.factorTiempo;
    if (this.ctx.practica) {
      // Práctica: sin prisa y con el botón correcto señalado.
      const correcto = ladoCorrecto(this.reglaActual, this.estimulo);
      this.botonIzq.resaltar(correcto === 0);
      this.botonDer.resaltar(correcto === 1);
      this.ayuda.text =
        this.reglaActual === 'color'
          ? 'Regla COLOR: fíjate solo en el color de la figura'
          : 'Ahora manda FORMA: fíjate solo en la forma';
    } else {
      this.ayuda.text = '';
      this.idLimite = this.despues(this.limite / 1000, () => this.resolver(null, null));
    }
  }

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    const lado = e.zona === 'izq' ? 0 : e.zona === 'der' ? 1 : -1;
    if (lado < 0) return;
    if (this.fase === 'espera') {
      // Respuesta antes de que aparezca la figura.
      this.marcador.anticipada();
      return;
    }
    if (this.fase !== 'respuesta') return;
    const tr = this.trValido(e);
    if (tr === null) return;
    this.resolver(lado === 0 ? 0 : 1, tr);
  }

  /** Cierra el ensayo: `lado` null = se agotó el tiempo. */
  private resolver(lado: 0 | 1 | null, tr: number | null): void {
    if (this.fase !== 'respuesta') return;
    this.fase = 'pausa';
    this.ctx.cancelar(this.idLimite);
    this.botonIzq.resaltar(false);
    this.botonDer.resaltar(false);
    const correcto = ladoCorrecto(this.reglaActual, this.estimulo);
    const x = this.carta.position.x;
    const y = this.carta.position.y;
    if (this.esCambio) this.ensayosCambio++;

    let pausa = 0.12;
    if (lado === null) {
      this.marcador.fallo({ tipo: 'omision', x, y });
      this.pintarCarta('fallo');
      pausa = 0.45;
    } else if (lado === correcto) {
      (lado === 0 ? this.botonIzq : this.botonDer).marcar('acierto');
      if (tr !== null && !this.marcador.trInvalido) {
        if (this.esCambio) {
          this.sumaCambio += tr;
          this.nCambio++;
        } else if (!this.primero) {
          this.sumaRepite += tr;
          this.nRepite++;
        }
      }
      if (this.esCambio) this.aciertosCambio++;
      // Encima de la carta está el rótulo de la regla: las partículas salen de la figura y
      // los puntos suben por un lado, sin taparlo.
      const puntos = this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite });
      this.ctx.fx.particulas(x, y, this.ctx.color, 8 + Math.min(this.marcador.racha, 12));
      if (puntos > 0) this.ctx.fx.texto(x + this.lado / 2 + 110, y - 30, `+${puntos}`);
    } else {
      (lado === 0 ? this.botonIzq : this.botonDer).marcar('fallo');
      this.marcador.fallo({ x, y });
      this.pintarCarta('fallo');
      // Se recuerda cuál era la regla: casi siempre el fallo es haber seguido la anterior.
      this.ayuda.text = `La regla era ${NOMBRE_REGLA[this.reglaActual]}`;
      this.ctx.anim.parar(this.rotulo);
      this.rotulo.scale.set(this.ctx.movimientoReducido ? 1 : 1.15);
      this.animar(this.rotulo, { escala: 1 }, 0.3, { curva: rebote });
      pausa = 0.6;
    }
    this.primero = false;
    this.ctx.seguir(pausa, () => this.nuevoEnsayo());
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.nCambio >= 3 && this.nRepite >= 3) {
      extra.costeCambio = this.sumaCambio / this.nCambio - this.sumaRepite / this.nRepite;
    }
    if (this.ensayosCambio >= 3) extra.precisionCambio = this.aciertosCambio / this.ensayosCambio;
    return { extra };
  }
}
