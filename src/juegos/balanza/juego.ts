/**
 * Balanza: lógica y escena. Ver `definicion.ts` para la tarea, la curva y el generador.
 */
import { Graphics, type Container, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { encajar, rejilla, repartir, type Rect } from '../../motor/disposicion';
import { dibujarFigura, type Forma } from '../../motor/figuras';
import type { BarraTiempo, Boton } from '../../motor/kit';
import { AVISO, BORDE, COLORES, PANEL, TENUE, TINTA, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { generarBalanza, type ParamsBalanza, type Pesada, type PuzleBalanza } from './definicion';

/** Siluetas inconfundibles: cada figura se reconoce por su forma (el color solo acompaña). */
const FORMAS: readonly Forma[] = ['circulo', 'cuadrado', 'triangulo', 'estrella', 'rombo', 'hexagono', 'cruz', 'corazon', 'gota', 'luna'];
const MAX_FIGURAS = 5;
const MAX_BALANZAS = 4;
const ANCHO_BARRA = 600;
/** Proporción (ancho / alto) del dibujo de una balanza. */
const PROPORCION = 1.55;

interface Aspecto {
  forma: Forma;
  color: number;
}

export default class Balanza extends JuegoBase<ParamsBalanza> {
  private grupo!: Container;
  private dibujos: Graphics[] = [];
  private cajas: Rect[] = [];
  private botones: Boton[] = [];
  private titulo!: Text;
  private pista!: Text;
  private barra!: BarraTiempo;
  private aspectos: Aspecto[] = [];

  private fase: 'espera' | 'respuesta' | 'resuelto' = 'espera';
  private puzle: PuzleBalanza | null = null;
  private limite = 0;
  private finPlazo = 0;
  private idLimite = 0;
  private idPista = 0;

  private sumaTR = 0;
  private cuentaTR = 0;

  init(): void {
    this.grupo = this.contenedor();
    for (let i = 0; i < MAX_BALANZAS; i++) {
      const g = new Graphics();
      this.grupo.addChild(g);
      this.dibujos.push(g);
      this.cajas.push({ x: 0, y: 0, w: 0, h: 0 });
    }
    for (let i = 0; i < MAX_FIGURAS; i++) {
      this.aspectos.push({ forma: 'circulo', color: TINTA });
      const numero = String(i + 1);
      const boton = this.boton({
        id: `figura${i}`,
        teclas: [`Digit${numero}`, `Numpad${numero}`],
        atajo: numero,
        ancho: 100,
        alto: 100,
        color: this.ctx.color,
        dibujo: (g, ancho, alto) => {
          const a = this.aspectos[i]!;
          dibujarFigura(g, a.forma, 0, 0, Math.min(alto * 0.3, ancho * 0.3), a.color);
        },
      });
      boton.visible = false;
      this.botones.push(boton);
    }
    this.titulo = this.texto('', { tam: 58, peso: '700' });
    this.pista = this.texto('', { tam: 36, peso: '500', color: TENUE, anchoMax: 900 });
    this.barra = this.ctx.ui.barraTiempo(ANCHO_BARRA, this.ctx.color);
    this.barra.visible = false;
    this.grupo.alpha = 0;
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const n = this.puzle ? this.puzle.pesadas.length : this.p.balanzas;
    const k = this.puzle ? this.puzle.figuras : this.p.figuras;
    const { estimulo, botones } = repartir(ancho, alto, vertical ? 190 : 160, { anchoMaxBotones: 1100 });

    this.titulo.position.set(ancho / 2, estimulo.y + 40);
    this.barra.position.set(ancho / 2, estimulo.y + 100);
    this.barra.scale.x = Math.min(ANCHO_BARRA, ancho - 160) / ANCHO_BARRA;
    const pie = this.ctx.practica ? 70 : 0;
    this.pista.position.set(ancho / 2, estimulo.y + estimulo.h - 24);
    this.pista.style.wordWrapWidth = Math.min(900, ancho - 80);

    // Balanzas: se reparten en las columnas que las dejan más grandes (apiladas en un móvil
    // en vertical, en fila en apaisado, en rejilla en una ventana casi cuadrada).
    const zona: Rect = { x: estimulo.x, y: estimulo.y + 130, w: estimulo.w, h: estimulo.h - 130 - pie };
    const hueco = 26;
    let columnas = 1;
    let mejorAncho = 0;
    for (let c = 1; c <= n; c++) {
      const f = Math.ceil(n / c);
      const w = (zona.w - hueco * (c - 1)) / c;
      const h = (zona.h - hueco * (f - 1)) / f;
      const anchoBalanza = Math.min(w, h * PROPORCION);
      if (anchoBalanza > mejorAncho + 0.5) {
        mejorAncho = anchoBalanza;
        columnas = c;
      }
    }
    const celdas = rejilla(zona, columnas, Math.ceil(n / columnas), hueco);
    for (let i = 0; i < MAX_BALANZAS; i++) {
      const celda = celdas[i];
      if (celda) this.cajas[i] = encajar(celda, PROPORCION);
    }

    // Botones de respuesta: una figura en cada uno.
    const entre = 20;
    const anchoBoton = Math.min((botones.w - entre * (k - 1)) / k, 250);
    const x0 = botones.x + (botones.w - (anchoBoton * k + entre * (k - 1))) / 2;
    for (let i = 0; i < MAX_FIGURAS; i++) {
      this.botones[i]!.colocar(x0 + anchoBoton / 2 + i * (anchoBoton + entre), botones.y + botones.h / 2, anchoBoton, botones.h);
    }
    if (this.puzle) this.pintar();
  }

  override resize(): void {
    this.disponer();
  }

  /** Dibuja una balanza dentro de su caja: base, astil inclinado, platillos y figuras. */
  private pintarBalanza(g: Graphics, caja: Rect, p: Pesada): void {
    const { w, h } = caja;
    const cx = caja.x + w / 2;
    const yPivote = caja.y + h * 0.2;
    const yBase = caja.y + h * 0.94;
    const grosor = Math.max(4, h * 0.022);
    const brazo = w * 0.33;
    const inclinacion = p.relacion === 0 ? 0 : 0.2;
    const dx = Math.cos(inclinacion) * brazo;
    // El platillo que pesa más baja.
    const dy = Math.sin(inclinacion) * brazo * p.relacion;
    const cuerda = h * 0.3;
    const plato = w * 0.3;

    g.clear();
    // Pie y columna.
    g.moveTo(cx, yPivote).lineTo(cx, yBase).stroke({ width: grosor, color: BORDE, cap: 'round' });
    g.moveTo(cx - w * 0.13, yBase)
      .lineTo(cx + w * 0.13, yBase)
      .stroke({ width: grosor * 1.4, color: BORDE, cap: 'round' });

    const lados: Array<[number[], number, number]> = [
      [p.izquierda, cx - dx, yPivote + dy],
      [p.derecha, cx + dx, yPivote - dy],
    ];
    for (const [figuras, ex, ey] of lados) {
      const yPlato = ey + cuerda;
      // Cuerdas y platillo.
      g.moveTo(ex - plato / 2, yPlato).lineTo(ex, ey).lineTo(ex + plato / 2, yPlato).stroke({ width: 2.5, color: TENUE, alpha: 0.55 });
      g.moveTo(ex - plato / 2, yPlato)
        .lineTo(ex + plato / 2, yPlato)
        .stroke({ width: grosor * 1.2, color: TENUE, cap: 'round' });
      // Figuras sobre el platillo.
      const r = Math.min(plato * 0.23, cuerda * 0.36);
      const m = figuras.length;
      for (let j = 0; j < m; j++) {
        const a = this.aspectos[figuras[j]!]!;
        const x = ex + (j - (m - 1) / 2) * (2 * r + 6);
        dibujarFigura(g, a.forma, x, yPlato - r - grosor * 0.9, r, a.color);
      }
    }
    // Astil y eje.
    g.moveTo(cx - dx, yPivote + dy)
      .lineTo(cx + dx, yPivote - dy)
      .stroke({ width: grosor * 1.15, color: TINTA, cap: 'round' });
    g.circle(cx, yPivote, grosor * 1.3).fill({ color: TINTA });

    // El signo (<, =, >) repite con forma lo que dice la inclinación.
    const ys = yPivote + h * 0.47;
    const s = h * 0.055;
    g.circle(cx, ys, s * 2.1).fill({ color: PANEL });
    g.circle(cx, ys, s * 2.1).stroke({ width: 2.5, color: BORDE });
    if (p.relacion === 0) {
      g.moveTo(cx - s, ys - s * 0.5).lineTo(cx + s, ys - s * 0.5).stroke({ width: grosor * 0.8, color: TINTA, cap: 'round' });
      g.moveTo(cx - s, ys + s * 0.5).lineTo(cx + s, ys + s * 0.5).stroke({ width: grosor * 0.8, color: TINTA, cap: 'round' });
    } else {
      // «>» si pesa más el izquierdo; «<» si pesa más el derecho.
      const d = p.relacion;
      g.moveTo(cx - s * 0.7 * d, ys - s)
        .lineTo(cx + s * 0.7 * d, ys)
        .lineTo(cx - s * 0.7 * d, ys + s)
        .stroke({ width: grosor * 0.8, color: TINTA, cap: 'round', join: 'round' });
    }
  }

  private pintar(): void {
    const puzle = this.puzle;
    if (!puzle) return;
    for (let i = 0; i < MAX_BALANZAS; i++) {
      const g = this.dibujos[i]!;
      const p = puzle.pesadas[i];
      g.visible = p !== undefined;
      if (p) this.pintarBalanza(g, this.cajas[i]!, p);
    }
  }

  private nuevoEnsayo(): void {
    // Si el reloj se agotó durante la pausa entre ensayos, no se empieza otro.
    if (this.ctx.agotado) {
      this.ctx.terminar();
      return;
    }
    const puzle = generarBalanza(this.azar, this.p);
    this.puzle = puzle;
    // Cada figura, con su forma y un color distintos.
    const formas = this.azar.muestra(FORMAS, puzle.figuras);
    const colores = this.azar.indices(COLORES.length, puzle.figuras);
    for (let i = 0; i < MAX_FIGURAS; i++) {
      const boton = this.botones[i]!;
      const visible = i < puzle.figuras;
      boton.visible = visible;
      boton.activo = visible;
      boton.resaltar(false);
      if (visible) {
        const a = this.aspectos[i]!;
        a.forma = formas[i]!;
        a.color = colorDe(COLORES[colores[i]!]!, this.ctx.daltonico);
        boton.refrescar();
      }
    }
    this.disponer();

    const menos = puzle.pregunta === 'menos';
    this.titulo.text = menos ? '¿Cuál pesa MENOS?' : '¿Cuál pesa más?';
    this.titulo.style.fill = menos ? AVISO : TINTA;
    this.pista.text = this.ctx.practica ? 'El platillo que baja pesa más. Busca la figura que gana a todas.' : '';
    this.grupo.alpha = 0;
    this.animar(this.grupo, { alpha: 1 }, 0.25);
    this.ctx.marcarEstimulo();
    this.fase = 'respuesta';

    this.limite = this.p.limite * this.ctx.factorTiempo;
    this.finPlazo = this.ctx.t + this.limite / 1000;
    this.barra.visible = !this.ctx.practica;
    this.barra.poner(1);
    if (this.ctx.practica) {
      // En la práctica no hay plazo y, si tardas, se señala la respuesta.
      this.idPista = this.despues(7, () => this.botones[puzle.respuesta]!.resaltar(true));
    } else {
      this.idLimite = this.despues(this.limite / 1000, () => this.resolver(-1, null));
    }
  }

  override update(): void {
    if (this.fase === 'respuesta' && this.barra.visible) {
      this.barra.poner((this.finPlazo - this.ctx.t) / (this.limite / 1000));
    }
  }

  onInput(e: Entrada): void {
    if (this.fase !== 'respuesta' || (e.tipo !== 'abajo' && e.tipo !== 'tecla')) return;
    if (!e.zona || !e.zona.startsWith('figura')) return;
    const elegida = Number(e.zona.slice('figura'.length));
    const tr = this.trValido(e);
    if (tr === null) return;
    this.resolver(elegida, tr);
  }

  /** Cierra el ensayo: `elegida` −1 = se agotó el plazo. */
  private resolver(elegida: number, tr: number | null): void {
    const puzle = this.puzle;
    if (this.fase !== 'respuesta' || !puzle) return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.ctx.cancelar(this.idPista);
    for (const b of this.botones) b.activo = false;
    const correcta = this.botones[puzle.respuesta]!;
    const x = correcta.position.x;
    const y = correcta.position.y - correcta.alto / 2;
    let pausa = 0.7;
    if (elegida === puzle.respuesta) {
      correcta.resaltar(false);
      correcta.marcar('acierto');
      if (tr !== null && !this.marcador.trInvalido) {
        this.sumaTR += tr;
        this.cuentaTR++;
      }
      const peso = 1 + (puzle.figuras - 3) * 0.4 + (puzle.pesadas.length - 2) * 0.2;
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, peso, x, y });
    } else {
      if (elegida >= 0) {
        this.botones[elegida]!.marcar('fallo');
        this.marcador.fallo({ x, y });
      } else {
        this.marcador.fallo({ tipo: 'omision', x, y });
      }
      // Se señala cuál era, para que se pueda repasar el razonamiento.
      correcta.resaltar(true);
      this.pista.text = puzle.pregunta === 'menos' ? 'Esta era la que menos pesa' : 'Esta era la que más pesa';
      pausa = 1.7;
    }
    this.despues(pausa, () => {
      correcta.resaltar(false);
      this.barra.visible = false;
      this.animar(this.grupo, { alpha: 0 }, 0.2);
      this.fase = 'espera';
      this.ctx.seguir(0.25, () => this.nuevoEnsayo());
    });
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.cuentaTR >= 2) extra.trMedio = this.sumaTR / this.cuentaTR;
    return { extra };
  }
}
