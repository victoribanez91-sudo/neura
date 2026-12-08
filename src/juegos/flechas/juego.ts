/**
 * Flechas: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import type { Graphics } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { repartir, type Rect } from '../../motor/disposicion';
import { dibujarFlecha, dibujarMarca } from '../../motor/figuras';
import type { Boton } from '../../motor/kit';
import { ACIERTO, APAGADO, AVISO, FALLO, TINTA } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import type { ParamsFlechas } from './definicion';

type TipoEnsayo = 'congruente' | 'incongruente' | 'neutro';
type Realce = 'acierto' | 'fallo' | 'omision' | null;

export default class Flechas extends JuegoBase<ParamsFlechas> {
  private gFijacion!: Graphics;
  private gFlechas!: Graphics;
  private gMarca!: Graphics;
  private botonIzq!: Boton;
  private botonDer!: Boton;
  private zona: Rect = { x: 0, y: 0, w: 0, h: 0 };

  private fase: 'espera' | 'estimulo' | 'resuelto' = 'espera';
  private direccion: 1 | -1 = 1;
  private tipo: TipoEnsayo = 'congruente';
  private dx = 0;
  private dy = 0;
  private limite = 0;
  private idLimite = 0;
  private idOcultar = 0;
  private ensayo = 0;

  // Tiempos de reacción por condición (para el efecto de flancos).
  private sumaCong = 0;
  private nCong = 0;
  private sumaIncong = 0;
  private nIncong = 0;
  private aciertosIncong = 0;
  private ensayosIncong = 0;

  init(): void {
    this.gFijacion = this.grafico();
    this.gFlechas = this.grafico();
    this.gMarca = this.grafico();
    const flecha = (angulo: number) => (g: Graphics, _w: number, h: number) => {
      dibujarFlecha(g, 0, 0, Math.min(h * 0.26, 52), angulo, TINTA);
    };
    this.botonIzq = this.boton({
      id: 'izq',
      teclas: ['ArrowLeft', 'KeyA'],
      atajo: '←',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
      dibujo: flecha(Math.PI),
    });
    this.botonDer = this.boton({
      id: 'der',
      teclas: ['ArrowRight', 'KeyD'],
      atajo: '→',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
      dibujo: flecha(0),
    });
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const altoBotones = vertical ? 210 : 170;
    const { estimulo, botones } = repartir(ancho, alto, altoBotones, { anchoMaxBotones: 1000 });
    this.zona = estimulo;
    const hueco = 28;
    const w = (botones.w - hueco) / 2;
    this.botonIzq.colocar(botones.x + w / 2, botones.y + botones.h / 2, w, botones.h);
    this.botonDer.colocar(botones.x + w + hueco + w / 2, botones.y + botones.h / 2, w, botones.h);
    const cx = estimulo.x + estimulo.w / 2;
    const cy = estimulo.y + estimulo.h / 2;
    this.gFijacion.position.set(cx, cy);
    this.gFijacion.clear().circle(0, 0, 9).fill({ color: APAGADO });
    this.colocarFila();
  }

  private colocarFila(): void {
    const cx = this.zona.x + this.zona.w / 2;
    const cy = this.zona.y + this.zona.h / 2;
    this.gFlechas.position.set(cx + this.dx, cy + this.dy);
    this.gMarca.position.set(cx + this.dx, cy + this.dy);
  }

  override resize(): void {
    this.disponer();
    if (this.fase !== 'espera') this.dibujar(null);
  }

  /** Semitamaño de cada flecha: la fila entera debe caber en la zona de estímulos. */
  private tam(): number {
    const n = this.p.flancos * 2 + 1;
    return Math.min(74, (this.zona.w * 0.92) / (n * 2.4), (this.zona.h * 0.8) / (this.p.filas * 2.4));
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    this.ensayo++;
    const r = this.azar.siguiente();
    // En la práctica, los dos primeros ensayos son fáciles (congruentes).
    if (this.ctx.practica && this.ensayo <= 2) this.tipo = 'congruente';
    else if (r < p.incongruentes) this.tipo = 'incongruente';
    else if (r < p.incongruentes + p.neutros) this.tipo = 'neutro';
    else this.tipo = 'congruente';
    this.direccion = this.azar.signo();

    const t = this.tam();
    const mitadFila = (p.flancos + 0.5) * 2.4 * t;
    const maxX = Math.max(0, Math.min(p.desplazamiento, this.zona.w / 2 - mitadFila));
    const maxY = Math.max(0, Math.min(p.desplazamiento, this.zona.h / 2 - p.filas * 1.3 * t));
    this.dx = this.azar.rango(-maxX, maxX);
    this.dy = this.azar.rango(-maxY, maxY);
    this.colocarFila();

    this.gFijacion.visible = false;
    this.gFlechas.visible = true;
    this.dibujar(null);
    this.ctx.marcarEstimulo();
    this.fase = 'estimulo';
    this.limite = p.limite * this.ctx.factorTiempo;
    // En la práctica no hay prisa: el ensayo espera a la respuesta.
    if (!this.ctx.practica) this.idLimite = this.despues(this.limite / 1000, () => this.resolver(null, null));
    if (p.exposicion > 0 && !this.ctx.practica) {
      this.idOcultar = this.despues(p.exposicion / 1000, () => {
        this.gFlechas.visible = false;
      });
    }
    this.botonIzq.resaltar(false);
    this.botonDer.resaltar(false);
    if (this.ctx.practica) (this.direccion === 1 ? this.botonDer : this.botonIzq).resaltar(true);
  }

  private dibujar(realce: Realce): void {
    const g = this.gFlechas;
    g.clear();
    const p = this.p;
    const t = this.tam();
    const paso = 2.4 * t;
    const filaCentral = (p.filas - 1) / 2;
    const dirFlanco = this.tipo === 'incongruente' ? -this.direccion : this.direccion;
    for (let f = 0; f < p.filas; f++) {
      const y = (f - filaCentral) * paso;
      for (let i = -p.flancos; i <= p.flancos; i++) {
        const x = i * paso;
        if (i === 0 && f === filaCentral) {
          const color = realce === 'acierto' ? ACIERTO : realce === 'fallo' ? FALLO : realce === 'omision' ? AVISO : TINTA;
          dibujarFlecha(g, x, y, t, this.direccion === 1 ? 0 : Math.PI, color);
          // En la práctica, un aro señala la flecha que cuenta.
          if (this.ctx.practica && !realce) g.circle(x, y, t * 1.45).stroke({ width: 4, color: this.ctx.color, alpha: 0.8 });
        } else if (this.tipo === 'neutro') {
          g.roundRect(x - t * 0.72, y - t * 0.17, t * 1.44, t * 0.34, t * 0.17).fill({ color: TINTA });
        } else {
          dibujarFlecha(g, x, y, t, dirFlanco === 1 ? 0 : Math.PI, TINTA);
        }
      }
    }
    const m = this.gMarca;
    m.clear();
    if (realce === 'acierto') dibujarMarca(m, 'bien', 0, -t * 2.1, t * 0.5, ACIERTO);
    else if (realce === 'fallo') dibujarMarca(m, 'mal', 0, -t * 2.1, t * 0.5, FALLO);
  }

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    const respuesta = e.zona === 'izq' ? -1 : e.zona === 'der' ? 1 : 0;
    if (respuesta === 0) return;
    if (this.fase === 'espera') {
      // Respuesta antes de que aparezcan las flechas.
      this.marcador.anticipada();
      return;
    }
    if (this.fase !== 'estimulo') return;
    const tr = this.trValido(e);
    if (tr === null) return;
    this.resolver(respuesta, tr);
  }

  /** Cierra el ensayo: `respuesta` null = se agotó el tiempo. */
  private resolver(respuesta: 1 | -1 | null, tr: number | null): void {
    if (this.fase !== 'estimulo') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.ctx.cancelar(this.idOcultar);
    const x = this.gFlechas.position.x;
    const y = this.gFlechas.position.y;
    const boton = respuesta === 1 ? this.botonDer : this.botonIzq;
    if (this.tipo === 'incongruente') this.ensayosIncong++;

    let realce: Realce;
    if (respuesta === null) {
      realce = 'omision';
      this.marcador.fallo({ tipo: 'omision', x, y });
    } else if (respuesta === this.direccion) {
      realce = 'acierto';
      boton.marcar('acierto');
      if (tr !== null && !this.marcador.trInvalido) {
        if (this.tipo === 'congruente') {
          this.sumaCong += tr;
          this.nCong++;
        } else if (this.tipo === 'incongruente') {
          this.sumaIncong += tr;
          this.nIncong++;
        }
      }
      if (this.tipo === 'incongruente') this.aciertosIncong++;
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, x, y });
    } else {
      realce = 'fallo';
      boton.marcar('fallo');
      this.marcador.fallo({ x, y });
    }
    this.botonIzq.resaltar(false);
    this.botonDer.resaltar(false);
    this.gFlechas.visible = true;
    this.dibujar(realce);

    const ver = realce === 'acierto' ? 0.22 : 0.55;
    this.despues(ver, () => {
      this.gFlechas.clear();
      this.gMarca.clear();
      this.gFijacion.visible = true;
      this.fase = 'espera';
      const pausa = (this.p.pausa / 1000) * this.azar.rango(0.8, 1.2);
      this.ctx.seguir(pausa, () => this.nuevoEnsayo());
    });
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.nCong >= 3) extra.trCongruente = this.sumaCong / this.nCong;
    if (this.nIncong >= 3) extra.trIncongruente = this.sumaIncong / this.nIncong;
    if (this.nCong >= 3 && this.nIncong >= 3) {
      extra.efectoFlancos = this.sumaIncong / this.nIncong - this.sumaCong / this.nCong;
    }
    if (this.ensayosIncong > 0) extra.precisionIncongruente = this.aciertosIncong / this.ensayosIncong;
    return { extra };
  }
}
