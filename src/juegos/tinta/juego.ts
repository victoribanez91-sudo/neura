/**
 * Tinta: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import type { Container, Graphics, Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { repartir, type Rect } from '../../motor/disposicion';
import { dibujarFigura } from '../../motor/figuras';
import type { Boton } from '../../motor/kit';
import { APAGADO, COLORES, PANEL, TENUE, TINTA, colorDe } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { generarEnsayoTinta, respuestaTinta, type EnsayoTinta, type ParamsTinta } from './definicion';

const MAX_COLORES = 6;
/** Teclas alternativas en la fila central del teclado (tres por mano). */
const TECLAS_FILA = ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'];
/** Letras del nombre de color más largo («AMARILLO»): con él se calcula el tamaño de la palabra. */
const LETRAS_MAX = 8;

export default class Tinta extends JuegoBase<ParamsTinta> {
  private botones: Boton[] = [];
  private nombres: Text[] = [];
  private caja!: Container;
  private gMarco!: Graphics;
  private gMarca!: Graphics;
  private gFijacion!: Graphics;
  private palabra!: Text;
  private pista!: Text;
  private zona: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private tamPalabra = 150;

  /** Botones (colores) visibles ahora mismo: cambia cuando el nivel añade o quita colores. */
  private activos = 0;
  private fase: 'espera' | 'estimulo' | 'resuelto' = 'espera';
  private ensayo: EnsayoTinta = { palabra: 0, tinta: 0, inverso: false };
  private previo: EnsayoTinta | null = null;
  /** Índice del color que hay que pulsar en el ensayo en curso. */
  private correcta = 0;
  private numero = 0;
  private limite = 0;
  private idLimite = 0;
  private avisadoMarco = false;

  // Tiempos de reacción por condición (solo ensayos sin marco) para el efecto Stroop.
  private sumaCong = 0;
  private nCong = 0;
  private sumaIncong = 0;
  private nIncong = 0;
  private ensayosIncong = 0;
  private aciertosIncong = 0;
  private ensayosMarco = 0;
  private aciertosMarco = 0;

  init(): void {
    this.gFijacion = this.grafico();
    this.caja = this.contenedor();
    this.gMarco = this.grafico(this.caja);
    this.palabra = this.texto('', { tam: this.tamPalabra, peso: '800', espaciado: 2 }, this.caja);
    this.gMarca = this.grafico(this.caja);
    this.caja.visible = false;
    this.pista = this.texto('', { tam: 38, peso: '500', color: TENUE, anchoMax: 900 });

    for (let i = 0; i < MAX_COLORES; i++) {
      const c = COLORES[i]!;
      const color = colorDe(c, this.ctx.daltonico);
      const b = this.boton({
        id: 'c' + i,
        teclas: [String(i + 1), TECLAS_FILA[i]!],
        atajo: String(i + 1),
        ancho: 100,
        alto: 100,
        color,
        // Muestra del color con su forma propia: el botón nunca depende solo del color.
        dibujo: (g, _w, h) => {
          dibujarFigura(g, c.marca, 0, -h * 0.17, Math.min(h * 0.2, 34), color);
        },
      });
      const nombre = this.ctx.ui.texto(c.nombre, { tam: 30, peso: '700' });
      b.addChild(nombre);
      this.botones.push(b);
      this.nombres.push(nombre);
    }
    this.activos = Math.min(MAX_COLORES, this.p.colores);
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const n = Math.max(1, this.activos);
    // En vertical, a partir de cuatro colores los botones van en dos filas.
    const filas = vertical && n > 3 ? 2 : 1;
    const altoFila = vertical ? 150 : 165;
    const hueco = 20;
    const altoBotones = filas * altoFila + (filas - 1) * hueco;
    const { estimulo, botones } = repartir(ancho, alto, altoBotones, { anchoMaxBotones: vertical ? 1000 : 1560 });
    this.zona = estimulo;

    const porFila = Math.ceil(n / filas);
    const w = Math.min((botones.w - hueco * (porFila - 1)) / porFila, 300);
    const tamNombre = Math.max(22, Math.min(34, (w - 30) / (LETRAS_MAX * 0.6)));
    let i = 0;
    for (let f = 0; f < filas; f++) {
      const enFila = f === 0 ? porFila : n - porFila;
      const anchoFila = enFila * w + (enFila - 1) * hueco;
      const x0 = botones.x + (botones.w - anchoFila) / 2;
      const y = botones.y + f * (altoFila + hueco) + altoFila / 2;
      for (let c = 0; c < enFila; c++, i++) {
        const b = this.botones[i]!;
        b.colocar(x0 + c * (w + hueco) + w / 2, y, w, altoFila);
        b.visible = true;
        b.activo = true;
        const nombre = this.nombres[i]!;
        nombre.style.fontSize = tamNombre;
        nombre.position.set(0, altoFila * 0.23);
      }
    }
    for (let j = n; j < MAX_COLORES; j++) {
      const b = this.botones[j]!;
      b.visible = false;
      b.activo = false;
    }

    const cx = estimulo.x + estimulo.w / 2;
    const cy = estimulo.y + estimulo.h / 2;
    // La palabra más larga, con su marco (y con la marca de color en modo daltónico), debe caber.
    const cabida = this.ctx.daltonico ? 0.76 : 0.82;
    this.tamPalabra = Math.min(170, (estimulo.w * cabida) / (LETRAS_MAX * 0.7), estimulo.h * 0.3);
    this.palabra.style.fontSize = this.tamPalabra;
    this.caja.position.set(cx, cy);
    this.gFijacion.position.set(cx, cy);
    this.gFijacion.clear().circle(0, 0, 9).fill({ color: APAGADO });
    this.pista.position.set(cx, Math.min(estimulo.y + estimulo.h - 40, cy + this.tamPalabra * 1.5));
    this.pista.style.wordWrapWidth = Math.min(900, ancho - 80);
    if (this.caja.visible) this.vestir();
  }

  override resize(): void {
    this.disponer();
  }

  /** Pinta la palabra, su marco (regla invertida) y, en modo daltónico, la marca de la tinta. */
  private vestir(): void {
    const e = this.ensayo;
    const tinta = COLORES[e.tinta]!;
    const color = colorDe(tinta, this.ctx.daltonico);
    const tam = this.tamPalabra;
    this.palabra.text = COLORES[e.palabra]!.nombre.toLocaleUpperCase('es');
    this.palabra.style.fill = color;
    const anchoPalabra = this.palabra.width;

    // Modo daltónico: a la izquierda de la palabra va la forma del color de la tinta (la
    // misma que lleva su botón). Marca y palabra se centran juntas.
    const r = tam * 0.24;
    const sitioMarca = this.ctx.daltonico ? r * 2.9 : 0;
    this.palabra.position.set(sitioMarca / 2, 0);
    this.gMarca.clear();
    if (this.ctx.daltonico) {
      dibujarFigura(this.gMarca, tinta.marca, -(anchoPalabra + sitioMarca) / 2 + r, 0, r, color);
    }

    this.gMarco.clear();
    if (e.inverso) {
      const w = anchoPalabra + sitioMarca + tam * 0.9;
      const h = tam * 1.6;
      this.gMarco.roundRect(-w / 2, -h / 2, w, h, tam * 0.22).fill({ color: PANEL, alpha: 0.9 });
      this.gMarco.roundRect(-w / 2, -h / 2, w, h, tam * 0.22).stroke({ width: Math.max(6, tam * 0.05), color: TINTA });
    }
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    // El nivel puede haber cambiado de tramo: se añaden o quitan botones sin alterar el orden.
    const n = Math.min(MAX_COLORES, p.colores);
    if (n !== this.activos) {
      this.activos = n;
      this.disponer();
    }
    this.numero++;
    // En la práctica, los dos primeros ensayos son fáciles (palabra y tinta coinciden).
    const facil = this.ctx.practica && this.numero <= 2;
    const params = this.ctx.practica ? { ...p, inversos: 0 } : p;
    this.ensayo = generarEnsayoTinta(this.azar, params, this.previo, facil);
    this.previo = this.ensayo;
    this.correcta = respuestaTinta(this.ensayo);

    if (this.ensayo.inverso && !this.avisadoMarco) {
      this.avisadoMarco = true;
      this.ctx.indicacion('Con marco: responde a lo que DICE la palabra');
    }

    this.ctx.anim.parar(this.caja);
    this.caja.alpha = 1;
    this.caja.scale.set(1);
    this.caja.visible = true;
    this.gFijacion.visible = false;
    this.vestir();
    this.ctx.marcarEstimulo();
    this.fase = 'estimulo';
    this.limite = p.limite * this.ctx.factorTiempo;
    // En la práctica no hay prisa: la palabra espera a la respuesta.
    if (!this.ctx.practica) this.idLimite = this.despues(this.limite / 1000, () => this.resolver(null, null));

    for (const b of this.botones) b.resaltar(false);
    if (this.ctx.practica) {
      this.pista.text = 'Toca el color de la TINTA, no lo que dice la palabra';
      this.botones[this.correcta]!.resaltar(true);
    } else {
      this.pista.text = '';
    }
  }

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    if (!e.zona || e.zona.charAt(0) !== 'c') return;
    const respuesta = Number(e.zona.slice(1));
    if (!(respuesta >= 0 && respuesta < this.activos)) return;
    if (this.fase === 'espera') {
      // Respuesta antes de que aparezca la palabra.
      this.marcador.anticipada();
      return;
    }
    if (this.fase !== 'estimulo') return;
    const tr = this.trValido(e);
    if (tr === null) return;
    this.resolver(respuesta, tr);
  }

  /** Cierra el ensayo: `respuesta` null = se agotó el tiempo. */
  private resolver(respuesta: number | null, tr: number | null): void {
    if (this.fase !== 'estimulo') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    const e = this.ensayo;
    const incongruente = e.palabra !== e.tinta;
    const x = this.caja.position.x;
    const y = this.caja.position.y - this.tamPalabra * 0.7;
    if (incongruente) this.ensayosIncong++;
    if (e.inverso) this.ensayosMarco++;
    for (const b of this.botones) b.resaltar(false);

    let ver: number;
    if (respuesta !== null && respuesta === this.correcta) {
      this.botones[respuesta]!.marcar('acierto');
      if (incongruente) this.aciertosIncong++;
      if (e.inverso) this.aciertosMarco++;
      if (tr !== null && !e.inverso && !this.marcador.trInvalido) {
        if (incongruente) {
          this.sumaIncong += tr;
          this.nIncong++;
        } else {
          this.sumaCong += tr;
          this.nCong++;
        }
      }
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, x, y });
      this.pista.text = '';
      this.animar(this.caja, { escala: 1.06, alpha: 0 }, 0.2);
      ver = 0.2;
    } else {
      if (respuesta === null) {
        this.marcador.fallo({ tipo: 'omision', x, y });
      } else {
        this.botones[respuesta]!.marcar('fallo');
        this.marcador.fallo({ x, y });
      }
      // Se enseña cuál era: el botón correcto queda señalado y una frase lo explica.
      this.botones[this.correcta]!.resaltar(true);
      const nombre = COLORES[this.correcta]!.nombre.toLocaleLowerCase('es');
      this.pista.text = e.inverso ? `Con marco manda la palabra: ${nombre}` : `La tinta era de color ${nombre}`;
      ver = 0.8;
    }

    this.despues(ver, () => {
      this.caja.visible = false;
      this.gFijacion.visible = true;
      for (const b of this.botones) b.resaltar(false);
      if (!this.ctx.practica) this.pista.text = '';
      this.fase = 'espera';
      this.ctx.seguir(this.azar.rango(0.28, 0.45), () => this.nuevoEnsayo());
    });
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.nCong >= 3 && this.nIncong >= 3) {
      extra.efectoStroop = this.sumaIncong / this.nIncong - this.sumaCong / this.nCong;
    }
    if (this.ensayosIncong > 0) extra.precisionIncongruente = this.aciertosIncong / this.ensayosIncong;
    if (this.ensayosMarco > 0) extra.precisionMarco = this.aciertosMarco / this.ensayosMarco;
    return { extra };
  }
}
