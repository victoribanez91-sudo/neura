/**
 * Matrices: lógica y escena. Ver `definicion.ts` para la tarea, las reglas y el generador.
 */
import type { Container, Graphics, Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { rejilla, type Rect } from '../../motor/disposicion';
import { dibujarFigura, type Relleno } from '../../motor/figuras';
import type { BarraTiempo, Boton } from '../../motor/kit';
import { ACIERTO, BORDE, COLORES, FALLO, PANEL, TENUE, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { FORMAS_MATRIZ, generarMatriz, type Celda, type ParamsMatrices, type PuzleMatriz } from './definicion';

const OPCIONES = 6;
const ANCHO_BARRA = 600;
const RELLENOS: readonly Relleno[] = ['solido', 'hueco', 'tenue'];
/** Radio de la figura según su tamaño (fracción del lado de la casilla)… */
const RADIOS = [0.17, 0.225, 0.285];
/** …y cuánto encoge cuando hay dos o tres en la misma casilla. */
const ENCOGE = [1, 0.66, 0.6];
/** Dónde va cada figura según cuántas haya (fracción del lado). */
const SITIOS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[0, 0]],
  [
    [-0.2, 0],
    [0.2, 0],
  ],
  [
    [0, -0.19],
    [-0.2, 0.16],
    [0.2, 0.16],
  ],
];

const CELDA_VACIA: Celda = { forma: 0, color: 0, relleno: 0, cantidad: 0, tamano: 1, giro: 0 };

export default class Matrices extends JuegoBase<ParamsMatrices> {
  private grupo!: Container;
  private dibujoMatriz!: Graphics;
  private dibujoSolucion!: Graphics;
  private interrogacion!: Text;
  private titulo!: Text;
  private pista!: Text;
  private barra!: BarraTiempo;
  private botones: Boton[] = [];
  private casillas: Rect[] = [];

  private fase: 'espera' | 'respuesta' | 'resuelto' = 'espera';
  private puzle: PuzleMatriz | null = null;
  /** Con el color como regla y el modo daltónico, cada casilla lleva la marca de su color. */
  private conMarca = false;
  private limite = 0;
  private finPlazo = 0;
  private idLimite = 0;
  private idPista = 0;

  private sumaTR = 0;
  private cuentaTR = 0;
  private reglasMax = 0;

  init(): void {
    this.grupo = this.contenedor();
    this.dibujoMatriz = this.grafico(this.grupo);
    this.dibujoSolucion = this.grafico(this.grupo);
    this.interrogacion = this.texto('?', { tam: 120, peso: '800', color: this.ctx.color }, this.grupo);
    for (let i = 0; i < OPCIONES; i++) {
      const numero = String(i + 1);
      const boton = this.boton({
        id: `opcion${i}`,
        teclas: [`Digit${numero}`, `Numpad${numero}`],
        atajo: numero,
        ancho: 100,
        alto: 100,
        color: this.ctx.color,
        dibujo: (g, ancho, alto) => {
          const celda = this.puzle?.opciones[i] ?? CELDA_VACIA;
          if (this.puzle) this.pintarCelda(g, celda, 0, 0, Math.min(ancho, alto) * 0.94);
        },
      });
      boton.activo = false;
      boton.visible = false;
      this.botones.push(boton);
    }
    this.titulo = this.texto('¿Qué figura falta?', { tam: 52, peso: '700' });
    this.pista = this.texto('', { tam: 36, peso: '500', color: TENUE, anchoMax: 900 });
    this.barra = this.ctx.ui.barraTiempo(ANCHO_BARRA, this.ctx.color);
    this.barra.visible = false;
    this.grupo.alpha = 0;
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto } = this.ctx;
    const borde = 36;
    // Título y barra de tiempo, más un respiro antes de la matriz.
    const cabecera = 150;
    const pie = this.ctx.practica ? 76 : 0;
    this.titulo.position.set(ancho / 2, borde + 26);
    this.barra.position.set(ancho / 2, borde + 80);
    this.barra.scale.x = Math.min(ANCHO_BARRA, ancho - 160) / ANCHO_BARRA;

    // Dos maquetaciones posibles; se usa la que deja las casillas más grandes (así funciona
    // igual de bien en un móvil vertical, en apaisado y en una ventana casi cuadrada):
    //  A) apilada: la matriz arriba y, debajo, las seis opciones en dos filas de tres;
    //  B) en paralelo: la matriz a la izquierda y las opciones a su derecha.
    const libreAncho = ancho - 2 * borde;
    const libreAlto = alto - cabecera - borde - pie;
    const huecoA = 20;
    const entre = 34;
    const huecoB = 22;
    const separacion = 80;
    // «casilla» ≈ lado de la matriz / 3,06; las opciones miden más o menos lo mismo.
    const casillaA = Math.min((libreAlto - huecoA - entre) / 5.12, libreAncho / 3.06, 310);
    const casillaB = Math.min((libreAncho - separacion - 2 * huecoB) / 6.15, libreAlto / 3.06, 310);
    const apilada = casillaA >= casillaB;
    let matriz: Rect;
    let opciones: Rect;
    let hueco: number;
    if (apilada) {
      hueco = huecoA;
      const lado = Math.max(150, casillaA * 3.06);
      const ladoOpcion = Math.min(casillaA * 1.03, (libreAncho - 2 * hueco) / 3, 300);
      const anchoOpciones = ladoOpcion * 3 + hueco * 2;
      const altoOpciones = ladoOpcion * 2 + hueco;
      const y0 = cabecera + Math.max(0, (libreAlto - (lado + entre + altoOpciones)) / 2);
      matriz = { x: (ancho - lado) / 2, y: y0, w: lado, h: lado };
      opciones = { x: (ancho - anchoOpciones) / 2, y: y0 + lado + entre, w: anchoOpciones, h: altoOpciones };
    } else {
      hueco = huecoB;
      const lado = Math.max(150, casillaB * 3.06);
      const ladoOpcion = Math.min(casillaB * 1.03, 340);
      const anchoOpciones = ladoOpcion * 3 + hueco * 2;
      const altoOpciones = ladoOpcion * 2 + hueco;
      const x0 = borde + Math.max(0, (libreAncho - (lado + separacion + anchoOpciones)) / 2);
      matriz = { x: x0, y: cabecera + (libreAlto - lado) / 2, w: lado, h: lado };
      opciones = {
        x: x0 + lado + separacion,
        y: cabecera + (libreAlto - altoOpciones) / 2,
        w: anchoOpciones,
        h: altoOpciones,
      };
    }
    this.pista.position.set(ancho / 2, alto - borde - 22);
    this.pista.style.wordWrapWidth = Math.min(900, ancho - 80);

    this.casillas = rejilla(matriz, 3, 3, matriz.w * 0.03);
    const huecos = rejilla(opciones, 3, 2, hueco);
    for (let i = 0; i < OPCIONES; i++) {
      const h = huecos[i]!;
      this.botones[i]!.colocar(h.x + h.w / 2, h.y + h.h / 2, h.w, h.h);
    }
    const ultima = this.casillas[8]!;
    this.interrogacion.position.set(ultima.x + ultima.w / 2, ultima.y + ultima.h / 2);
    this.interrogacion.style.fontSize = ultima.w * 0.5;
    this.pintarMatriz();
    if (this.fase === 'resuelto') this.pintarSolucion();
  }

  override resize(): void {
    this.disponer();
  }

  /** Dibuja el contenido de una casilla: una, dos o tres figuras iguales. */
  private pintarCelda(g: Graphics, c: Celda, cx: number, cy: number, lado: number): void {
    const paleta = COLORES[c.color]!;
    const color = colorDe(paleta, this.ctx.daltonico);
    const r = lado * RADIOS[c.tamano]! * ENCOGE[c.cantidad]!;
    const giro = (c.giro * Math.PI) / 2;
    for (const [dx, dy] of SITIOS[c.cantidad]!) {
      dibujarFigura(g, FORMAS_MATRIZ[c.forma]!, cx + dx * lado, cy + dy * lado, r, color, RELLENOS[c.relleno]!, giro);
    }
    // Modo daltónico: si el color forma parte del patrón, cada color lleva además su marca.
    if (this.conMarca) dibujarFigura(g, paleta.marca, cx - lado * 0.37, cy - lado * 0.37, lado * 0.06, color);
  }

  private pintarMatriz(): void {
    const g = this.dibujoMatriz;
    const puzle = this.puzle;
    g.clear();
    if (!puzle) return;
    for (let i = 0; i < 9; i++) {
      const c = this.casillas[i]!;
      const radio = c.w * 0.13;
      g.roundRect(c.x, c.y, c.w, c.h, radio).fill({ color: PANEL, alpha: i === 8 ? 0.45 : 0.85 });
      g.roundRect(c.x, c.y, c.w, c.h, radio).stroke({
        width: i === 8 ? 4 : 2.5,
        color: i === 8 ? this.ctx.color : BORDE,
        alpha: i === 8 ? 0.8 : 1,
      });
      if (i < 8) this.pintarCelda(g, puzle.celdas[i]!, c.x + c.w / 2, c.y + c.h / 2, c.w);
    }
  }

  /** Pone la figura correcta en la casilla que faltaba. */
  private pintarSolucion(): void {
    const puzle = this.puzle;
    const g = this.dibujoSolucion;
    g.clear();
    if (!puzle) return;
    const c = this.casillas[8]!;
    this.pintarCelda(g, puzle.celdas[8]!, c.x + c.w / 2, c.y + c.h / 2, c.w);
  }

  private nuevoEnsayo(): void {
    // Si el reloj se agotó durante la pausa entre matrices, no se empieza otra.
    if (this.ctx.agotado) {
      this.ctx.terminar();
      return;
    }
    const p = this.p;
    const puzle = generarMatriz(this.azar, p);
    this.puzle = puzle;
    this.conMarca = this.ctx.daltonico && puzle.reglas.color !== 'constante';
    this.dibujoSolucion.clear();
    this.interrogacion.visible = true;
    this.pintarMatriz();
    for (const boton of this.botones) {
      boton.visible = true;
      boton.activo = true;
      boton.resaltar(false);
      boton.refrescar();
    }
    this.pista.text = this.ctx.practica ? 'Mira qué se repite en cada fila y completa la última' : '';
    this.grupo.alpha = 0;
    this.animar(this.grupo, { alpha: 1 }, 0.25);
    this.ctx.marcarEstimulo();
    this.fase = 'respuesta';

    this.limite = p.limite * this.ctx.factorTiempo;
    this.finPlazo = this.ctx.t + this.limite / 1000;
    this.barra.visible = !this.ctx.practica;
    this.barra.poner(1);
    if (this.ctx.practica) {
      // Sin plazo; si tardas, se señala la opción correcta.
      this.idPista = this.despues(9, () => this.botones[puzle.correcta]!.resaltar(true));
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
    if (!e.zona || !e.zona.startsWith('opcion')) return;
    const elegida = Number(e.zona.slice('opcion'.length));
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
    for (const boton of this.botones) boton.activo = false;
    this.barra.visible = false;
    const correcta = this.botones[puzle.correcta]!;
    const casilla = this.casillas[8]!;
    const x = casilla.x + casilla.w / 2;
    const y = casilla.y + casilla.h / 2;
    let pausa = 0.9;
    if (elegida === puzle.correcta) {
      correcta.resaltar(false);
      correcta.marcar('acierto');
      if (tr !== null && !this.marcador.trInvalido) {
        this.sumaTR += tr;
        this.cuentaTR++;
      }
      if (this.p.reglas > this.reglasMax) this.reglasMax = this.p.reglas;
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, peso: 1 + (this.p.reglas - 1) * 0.5, x, y });
    } else {
      if (elegida >= 0) {
        this.botones[elegida]!.marcar('fallo');
        this.marcador.fallo({ x, y });
      } else {
        this.marcador.fallo({ tipo: 'omision', x, y });
      }
      // Se señala la opción correcta para poder repasar el patrón.
      correcta.resaltar(true);
      pausa = 2;
    }
    // La casilla que faltaba se completa con la figura correcta.
    this.interrogacion.visible = false;
    this.pintarSolucion();
    const g = this.dibujoSolucion;
    g.roundRect(casilla.x, casilla.y, casilla.w, casilla.h, casilla.w * 0.13).stroke({
      width: 5,
      color: elegida === puzle.correcta ? ACIERTO : FALLO,
    });
    g.alpha = 0;
    this.animar(g, { alpha: 1 }, 0.2);

    this.despues(pausa, () => {
      correcta.resaltar(false);
      this.animar(this.grupo, { alpha: 0 }, 0.2);
      for (const boton of this.botones) boton.visible = false;
      this.fase = 'espera';
      this.ctx.seguir(0.25, () => this.nuevoEnsayo());
    });
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.cuentaTR >= 2) extra.trMedio = this.sumaTR / this.cuentaTR;
    if (this.reglasMax > 0) extra.reglasMax = this.reglasMax;
    return { extra };
  }
}
