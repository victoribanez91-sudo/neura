/**
 * Rutas: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import type { Graphics, Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { dibujarMarca } from '../../motor/figuras';
import { AVISO, BORDE, FALLO, PANEL, TENUE, TINTA } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { MAX_LADO, generarCamino, type ParamsRutas } from './definicion';

const MAX_CELDAS = MAX_LADO * MAX_LADO;
/** Al arrastrar, una casilla solo cuenta si el dedo entra en su parte central (evita rozar esquinas). */
const ZONA_CENTRAL = 0.37;
/** El tono sube con cada paso, hasta este tope. */
const TONO_MAX = 10;

export default class Rutas extends JuegoBase<ParamsRutas> {
  private gRejilla!: Graphics;
  private gTrazo!: Graphics;
  private gMarca!: Graphics;
  private gGuia!: Graphics;
  private pista!: Text;

  private fase: 'presentando' | 'respuesta' | 'resuelto' = 'resuelto';
  private lado = 4;
  /** Casillas del camino, en orden (índices por filas). */
  private camino: number[] = [];
  /** Casillas ya rehechas por el jugador. */
  private paso = 0;
  /** Casillas del camino ya dibujadas durante la presentación. */
  private mostradas = 0;
  private hechas = new Uint8Array(MAX_CELDAS);
  private centrosX = new Float32Array(MAX_CELDAS);
  private centrosY = new Float32Array(MAX_CELDAS);
  private celda = 100;
  private salto = 110;
  private origenX = 0;
  private origenY = 0;
  private salidaOculta = false;
  private arrastrando = false;
  private ultima = -1;
  /** Cursor de teclado para elegir la salida cuando no está marcada (-1 = aún no se ha usado). */
  private cursor = -1;
  private idLimite = 0;
  private tiempoGuia = 0;
  private ensayo = 0;

  private longitudMax = 0;
  private sumaLongitud = 0;
  private completadas = 0;

  init(): void {
    this.gRejilla = this.grafico();
    this.gTrazo = this.grafico();
    this.gMarca = this.grafico();
    this.gGuia = this.grafico();
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE, anchoMax: 900 });
    this.lado = this.ctx.practica ? 4 : Math.min(MAX_LADO, Math.max(3, this.p.lado));
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  /** Calcula la geometría de la rejilla y la dibuja. */
  private disponer(): void {
    const { ancho, alto } = this.ctx;
    const zx = 40;
    const zy = 30;
    const zw = ancho - 80;
    const zh = alto - zy - 130;
    const ladoTotal = Math.max(200, Math.min(zw, zh, 900));
    const hueco = ladoTotal * 0.022;
    this.celda = (ladoTotal - hueco * (this.lado - 1)) / this.lado;
    this.salto = this.celda + hueco;
    this.origenX = zx + (zw - ladoTotal) / 2;
    this.origenY = zy + (zh - ladoTotal) / 2;
    const g = this.gRejilla;
    g.clear();
    const s = this.celda;
    for (let f = 0; f < this.lado; f++) {
      for (let c = 0; c < this.lado; c++) {
        const i = f * this.lado + c;
        const x = this.origenX + c * this.salto;
        const y = this.origenY + f * this.salto;
        this.centrosX[i] = x + s / 2;
        this.centrosY[i] = y + s / 2;
        g.roundRect(x, y, s, s, s * 0.16).fill({ color: PANEL, alpha: 0.72 });
        g.roundRect(x, y, s, s, s * 0.16).stroke({ width: 2.5, color: BORDE, alpha: 0.9 });
      }
    }
    this.pista.position.set(ancho / 2, alto - 62);
    this.pista.style.wordWrapWidth = Math.min(900, ancho - 80);
  }

  override resize(): void {
    this.disponer();
    // Lo ya trazado se vuelve a dibujar con la geometría nueva.
    this.gTrazo.clear();
    this.gMarca.clear();
    this.gGuia.clear();
    const n = this.fase === 'presentando' ? this.mostradas : this.fase === 'respuesta' ? this.paso : 0;
    for (let k = 0; k < n; k++) this.pintarPaso(k, this.ctx.color);
    if (this.fase === 'respuesta' && this.paso === 0) {
      if (!this.salidaOculta) this.marcarSalida();
      else if (this.cursor >= 0) this.pintarCursor();
    }
  }

  /** Ilumina la casilla `k` del camino y la une con la anterior. */
  private pintarPaso(k: number, color: number, alfa = 0.92): void {
    const g = this.gTrazo;
    const i = this.camino[k]!;
    const x = this.centrosX[i]!;
    const y = this.centrosY[i]!;
    const s = this.celda;
    g.roundRect(x - s / 2, y - s / 2, s, s, s * 0.16).fill({ color, alpha: alfa });
    if (k > 0) {
      const j = this.camino[k - 1]!;
      g.moveTo(this.centrosX[j]!, this.centrosY[j]!)
        .lineTo(x, y)
        .stroke({ width: s * 0.13, color: 0xffffff, alpha: 0.85, cap: 'round' });
    }
    g.circle(x, y, s * (k === 0 ? 0.14 : 0.08)).fill({ color: 0xffffff, alpha: 0.92 });
  }

  /** Señala la casilla de salida al empezar a responder. */
  private marcarSalida(): void {
    const i = this.camino[0]!;
    const s = this.celda;
    this.gMarca
      .clear()
      .circle(this.centrosX[i]!, this.centrosY[i]!, s * 0.22)
      .stroke({ width: 5, color: TINTA, alpha: 0.85 });
    this.gMarca.circle(this.centrosX[i]!, this.centrosY[i]!, s * 0.08).fill({ color: TINTA, alpha: 0.85 });
  }

  private pintarCursor(): void {
    const s = this.celda;
    const x = this.centrosX[this.cursor]!;
    const y = this.centrosY[this.cursor]!;
    this.gMarca
      .clear()
      .roundRect(x - s / 2 - 5, y - s / 2 - 5, s + 10, s + 10, s * 0.18)
      .stroke({ width: 6, color: TINTA, alpha: 0.95 });
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    this.ensayo++;
    // En la práctica: rejilla pequeña, caminos cortos, despacio y con la salida marcada.
    const lado = this.ctx.practica ? 4 : Math.min(MAX_LADO, Math.max(3, p.lado));
    if (lado !== this.lado) {
      this.lado = lado;
      this.disponer();
    }
    const longitud = this.ctx.practica ? (this.ensayo === 1 ? 3 : 4) : Math.min(p.longitud, lado * lado);
    this.camino = generarCamino(this.azar, lado, longitud);
    this.salidaOculta = !this.ctx.practica && p.salidaOculta;
    this.hechas.fill(0);
    this.paso = 0;
    this.mostradas = 0;
    this.cursor = -1;
    this.arrastrando = false;
    this.ultima = -1;
    this.ctx.anim.parar(this.gTrazo);
    this.gTrazo.clear();
    this.gTrazo.alpha = 1;
    this.gMarca.clear();
    this.gGuia.clear();
    this.fase = 'presentando';
    this.pista.text = 'Observa el camino';

    const ritmo = (p.ritmo / 1000) * (this.ctx.practica ? 1.3 : 1);
    let t = 0.6;
    for (let k = 0; k < this.camino.length; k++) {
      this.despues(t, () => {
        this.mostradas = k + 1;
        this.pintarPaso(k, this.ctx.color);
        this.ctx.sonido.tecla(Math.min(k, TONO_MAX), this.centrosX[this.camino[k]!]!);
      });
      t += ritmo;
    }
    // El camino se queda un instante entero a la vista y después se borra.
    this.despues(t + 0.3, () => this.animar(this.gTrazo, { alpha: 0 }, 0.22));
    this.despues(t + 0.56, () => this.turno());
  }

  private turno(): void {
    this.ctx.anim.parar(this.gTrazo);
    this.gTrazo.clear();
    this.gTrazo.alpha = 1;
    this.mostradas = 0;
    this.fase = 'respuesta';
    if (!this.salidaOculta) this.marcarSalida();
    this.pista.text = this.ctx.practica
      ? 'Tu turno: rehaz el camino desde la salida'
      : this.salidaOculta
        ? 'Tu turno: recuerda también dónde empezaba'
        : 'Tu turno';
    this.tiempoGuia = 0;
    this.ctx.marcarEstimulo();
    const limite = (this.camino.length * 2 + 4) * this.ctx.factorTiempo;
    if (!this.ctx.practica) this.idLimite = this.despues(limite, () => this.fallar(-1));
  }

  /**
   * Casilla bajo un punto del tablero (o -1). Con `estricta`, solo cuenta la parte central
   * de la casilla: al arrastrar se pueden rozar esquinas sin que eso sea elegir esa casilla.
   */
  private celdaEn(x: number, y: number, estricta: boolean): number {
    const c = Math.floor((x - this.origenX) / this.salto);
    const f = Math.floor((y - this.origenY) / this.salto);
    if (c < 0 || f < 0 || c >= this.lado || f >= this.lado) return -1;
    const i = f * this.lado + c;
    const dx = Math.abs(x - this.centrosX[i]!);
    const dy = Math.abs(y - this.centrosY[i]!);
    const alcance = this.celda * (estricta ? ZONA_CENTRAL : 0.5);
    return dx <= alcance && dy <= alcance ? i : -1;
  }

  /** Casilla vecina en la dirección de una tecla de flecha (o -1 si se sale de la rejilla). */
  private vecina(desde: number, codigo: string): number {
    const c = desde % this.lado;
    const f = Math.floor(desde / this.lado);
    if (codigo === 'ArrowUp') return f > 0 ? desde - this.lado : -1;
    if (codigo === 'ArrowDown') return f < this.lado - 1 ? desde + this.lado : -1;
    if (codigo === 'ArrowLeft') return c > 0 ? desde - 1 : -1;
    if (codigo === 'ArrowRight') return c < this.lado - 1 ? desde + 1 : -1;
    return -1;
  }

  onInput(e: Entrada): void {
    if (e.tipo === 'arriba') {
      this.arrastrando = false;
      return;
    }
    if (this.fase !== 'respuesta') return;
    if (e.tipo === 'abajo') {
      this.arrastrando = true;
      const c = this.celdaEn(e.x, e.y, false);
      this.ultima = c;
      if (c >= 0) this.tocar(c);
    } else if (e.tipo === 'mueve') {
      if (!this.arrastrando) return;
      const c = this.celdaEn(e.x, e.y, true);
      if (c < 0 || c === this.ultima) return;
      this.ultima = c;
      // Si al doblar una esquina el dedo se ha saltado la casilla que tocaba y ha llegado a la
      // siguiente del camino, se da por pasada: el recorrido es el correcto.
      const siguiente = this.camino[this.paso];
      if (siguiente !== undefined && this.paso > 0 && c === this.camino[this.paso + 1]) this.tocar(siguiente);
      this.tocar(c);
    } else if (e.tipo === 'tecla') {
      this.porTeclado(e.codigo);
    }
  }

  private porTeclado(codigo: string): void {
    const flecha = codigo === 'ArrowUp' || codigo === 'ArrowDown' || codigo === 'ArrowLeft' || codigo === 'ArrowRight';
    if (flecha) {
      if (this.paso === 0) {
        if (this.salidaOculta) {
          // Sin salida marcada, las flechas mueven un cursor y Espacio elige dónde empezar.
          if (this.cursor < 0) this.cursor = Math.floor(this.lado / 2) * this.lado + Math.floor(this.lado / 2);
          else {
            const destino = this.vecina(this.cursor, codigo);
            if (destino >= 0) this.cursor = destino;
          }
          this.pintarCursor();
          this.pista.text = 'Elige la salida con las flechas y pulsa Espacio';
          return;
        }
        // Con la salida marcada, se parte de ella sin más.
        this.tocar(this.camino[0]!);
        if (this.fase !== 'respuesta') return;
      }
      const destino = this.vecina(this.camino[this.paso - 1]!, codigo);
      if (destino >= 0) this.tocar(destino);
      return;
    }
    if ((codigo === 'Space' || codigo === 'Enter') && this.paso === 0 && this.cursor >= 0) this.tocar(this.cursor);
  }

  /** El jugador pasa por una casilla (con el dedo, el ratón o las flechas). */
  private tocar(c: number): void {
    if (this.fase !== 'respuesta' || c < 0) return;
    // Volver sobre lo ya trazado no cuenta ni como acierto ni como fallo.
    if (this.hechas[c]) return;
    if (c !== this.camino[this.paso]) {
      this.fallar(c);
      return;
    }
    this.hechas[c] = 1;
    if (this.paso === 0) {
      this.gMarca.clear();
      if (this.cursor >= 0) this.pista.text = 'Tu turno';
    }
    this.pintarPaso(this.paso, this.ctx.color);
    this.ctx.sonido.tecla(Math.min(this.paso, TONO_MAX), this.centrosX[c]!);
    this.paso++;
    this.tiempoGuia = 0;
    this.gGuia.clear();
    if (this.paso >= this.camino.length) this.completar(c);
  }

  private completar(ultimaCelda: number): void {
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    const n = this.camino.length;
    this.longitudMax = Math.max(this.longitudMax, n);
    this.sumaLongitud += n;
    this.completadas++;
    this.pista.text = '';
    const x = this.centrosX[ultimaCelda]!;
    const y = this.centrosY[ultimaCelda]!;
    this.marcador.acierto({ peso: n / 4, x, y });
    this.ctx.fx.anillo(x, y, this.ctx.color, this.celda, 0.5);
    this.cerrar(0.85);
  }

  /** Fallo: `celda` es la casilla equivocada (-1 si se agotó el tiempo). */
  private fallar(celda: number): void {
    if (this.fase !== 'respuesta') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.gGuia.clear();
    this.gMarca.clear();
    if (celda >= 0) {
      const x = this.centrosX[celda]!;
      const y = this.centrosY[celda]!;
      const s = this.celda;
      this.gMarca.roundRect(x - s / 2, y - s / 2, s, s, s * 0.16).fill({ color: FALLO, alpha: 0.4 });
      dibujarMarca(this.gMarca, 'mal', x, y, s * 0.22, FALLO);
      this.marcador.fallo({ x, y });
    } else {
      this.marcador.fallo({ tipo: 'omision' });
    }
    this.pista.text = 'Este era el camino';
    // Se enseña el camino correcto, deprisa.
    let t = 0.5;
    for (let k = 0; k < this.camino.length; k++) {
      this.despues(t, () => {
        if (k === 0) this.gTrazo.clear();
        this.pintarPaso(k, AVISO, 0.8);
      });
      t += 0.07;
    }
    this.cerrar(t + 0.8);
  }

  private cerrar(espera: number): void {
    this.despues(espera, () => {
      this.animar(this.gTrazo, { alpha: 0 }, 0.2);
      this.gMarca.clear();
      this.pista.text = '';
      this.ctx.seguir(0.3, () => this.nuevoEnsayo());
    });
  }

  override update(dt: number): void {
    // En la práctica, un aro señala la casilla que toca (se enseña la mecánica, no la memoria).
    if (this.fase === 'respuesta' && this.ctx.practica) {
      this.tiempoGuia += dt;
      const i = this.camino[this.paso];
      if (i !== undefined) {
        const pulso = 0.5 + 0.5 * Math.sin(this.tiempoGuia * 5);
        const s = this.celda * (0.34 + 0.04 * pulso);
        this.gGuia
          .clear()
          .circle(this.centrosX[i]!, this.centrosY[i]!, s)
          .stroke({ width: 5, color: this.ctx.color, alpha: 0.35 + 0.5 * pulso });
      }
    }
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.completadas > 0) {
      extra.longitudMax = this.longitudMax;
      extra.longitudMedia = this.sumaLongitud / this.completadas;
    }
    return { extra };
  }
}
