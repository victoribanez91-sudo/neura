/**
 * Rayo: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 */
import { Sprite, type Graphics, type Text } from 'pixi.js';
import type { NotaProgramada } from '../../audio/tipos';
import { ONDA_RUIDO, ONDA_SENO } from '../../audio/worklet/sinte';
import { JuegoBase } from '../../motor/base';
import { dibujarFigura } from '../../motor/figuras';
import { TR_MINIMO } from '../../motor/marcador';
import { ACIERTO, APAGADO, AVISO, FALLO, TENUE, TINTA } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { desviacion } from '../../nucleo/estadistica';
import type { ParamsRayo } from './definicion';

const AMARILLO = 0xffe066;

/** El «trueno»: un golpe de ruido que se apaga, con un fondo grave. */
function trueno(): NotaProgramada[] {
  return [
    { frec: 1, dur: 0.1, vel: 0.5, onda: ONDA_RUIDO, corte: 700, corteIni: 3200, tCorte: 0.22, q: 0.8, a: 0.002, d: 0.3, s: 0, r: 0.25, rev: 0.45 },
    { frec: 62, dur: 0.12, vel: 0.4, onda: ONDA_SENO, barrido: 1.6, tBarrido: 0.12, a: 0.002, d: 0.3, s: 0, r: 0.25, rev: 0.3 },
  ];
}

export default class Rayo extends JuegoBase<ParamsRayo> {
  private halo!: Sprite;
  private aro!: Graphics;
  private rayo!: Graphics;
  private chispa!: Graphics;
  private textoTR!: Text;
  private pista!: Text;

  private fase: 'espera' | 'senal' | 'resultado' = 'resultado';
  private idSenal = 0;
  private idSenuelo = 0;
  private idLimite = 0;
  private limite = 0;
  /** Instante (tiempo de juego) del último señuelo: una respuesta justo después es una falsa alarma. */
  private tSenuelo = -10;
  private sonora = false;
  private latido = 0;
  private x = 0;
  private y = 0;

  private tiempos: number[] = [];

  init(): void {
    this.halo = new Sprite(this.ctx.texturas.brillo);
    this.halo.anchor.set(0.5);
    this.halo.blendMode = 'add';
    this.halo.tint = this.ctx.color;
    this.raiz.addChild(this.halo);
    this.aro = this.grafico();
    this.chispa = this.grafico();
    this.rayo = this.grafico();
    this.textoTR = this.texto('', { tam: 92, peso: '800' });
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE, anchoMax: 800 });
    this.disponer();
    this.reposo();
    this.despues(0.6, () => this.preparar());
  }

  private disponer(): void {
    const { cx, cy, alto } = this.ctx;
    if (!this.p.disperso || this.fase !== 'senal') {
      this.x = cx;
      this.y = cy - alto * 0.04;
    }
    this.colocar();
    this.textoTR.position.set(cx, cy + Math.min(alto * 0.26, 330));
    this.pista.position.set(cx, alto - 110);
    this.pista.style.wordWrapWidth = Math.min(900, this.ctx.ancho - 80);
  }

  private colocar(): void {
    this.halo.position.set(this.x, this.y);
    this.aro.position.set(this.x, this.y);
    this.rayo.position.set(this.x, this.y);
    this.chispa.position.set(this.x, this.y);
  }

  override resize(): void {
    this.disponer();
  }

  /** Estado de espera: un aro tenue que respira. */
  private reposo(): void {
    const r = this.p.tam;
    this.rayo.visible = false;
    this.chispa.visible = false;
    this.aro.clear().circle(0, 0, r * 0.62).stroke({ width: 5, color: APAGADO, alpha: 0.9 });
    this.aro.circle(0, 0, 7).fill({ color: APAGADO });
    this.halo.scale.set((r * 2.2) / 128);
    this.halo.alpha = 0.16;
  }

  private preparar(): void {
    const p = this.p;
    this.fase = 'espera';
    this.textoTR.text = '';
    this.x = this.ctx.cx;
    this.y = this.ctx.cy - this.ctx.alto * 0.04;
    this.colocar();
    this.reposo();
    this.pista.text = this.ctx.practica
      ? 'Espera… y toca en cuanto veas el rayo'
      : p.sonoras > 0
        ? 'Reacciona a la luz o al sonido'
        : '';
    const espera = this.azar.rango(p.esperaMin, p.esperaMax) / 1000;
    this.idSenal = this.despues(espera, () => this.senal());
    // Señuelo: algo que NO es la señal, un rato antes.
    if (!this.ctx.practica && this.azar.probabilidad(p.senuelos) && espera > 1.3) {
      this.idSenuelo = this.despues(this.azar.rango(0.5, espera - 0.7), () => this.senuelo());
    }
  }

  private senuelo(): void {
    if (this.fase !== 'espera') return;
    this.tSenuelo = this.ctx.t;
    if (this.p.sonoras > 0 && this.azar.probabilidad(0.5)) {
      this.ctx.sonido.efecto('tic', { volumen: 1.4 });
      return;
    }
    // Una chispa gris, apagada: se parece al rayo en que aparece de golpe, y en nada más.
    const r = this.p.tam;
    this.chispa.clear();
    dibujarFigura(this.chispa, 'rombo', 0, 0, r * 0.3, TENUE, 'hueco');
    this.chispa.visible = true;
    this.chispa.alpha = 0.9;
    this.animar(this.chispa, { alpha: 0 }, 0.35);
  }

  private senal(): void {
    if (this.fase !== 'espera') return;
    const p = this.p;
    this.fase = 'senal';
    this.limite = p.limite * this.ctx.factorTiempo;
    let margen = 0;
    this.sonora = !this.ctx.practica && this.azar.probabilidad(p.sonoras);
    if (this.sonora) {
      const cuando = this.ctx.sonido.estimulo(trueno());
      if (cuando === null) {
        this.sonora = false;
      } else {
        this.ctx.marcarEstimuloEn(cuando);
        margen = Math.max(0, cuando - this.ctx.ahora);
      }
    }
    if (!this.sonora) {
      if (p.disperso) {
        const m = p.tam * 1.4;
        this.x = this.azar.rango(m, this.ctx.ancho - m);
        this.y = this.azar.rango(m, this.ctx.alto - m - 160);
        this.colocar();
      }
      const r = p.tam;
      this.aro.clear();
      this.rayo.clear();
      dibujarFigura(this.rayo, 'rayo', 0, 0, r, AMARILLO);
      this.rayo.visible = true;
      this.rayo.scale.set(1);
      this.halo.tint = AMARILLO;
      this.halo.alpha = 0.95;
      this.halo.scale.set((r * 5) / 128);
      this.ctx.marcarEstimulo();
    }
    // En la práctica no hay plazo: el rayo espera a que respondas.
    if (!this.ctx.practica) this.idLimite = this.despues((this.limite + margen) / 1000, () => this.tarde());
  }

  private tarde(): void {
    if (this.fase !== 'senal') return;
    this.cerrar();
    this.reposo();
    this.marcador.fallo({ tipo: 'omision', x: this.x, y: this.y });
    this.mostrar('Tarde', AVISO);
    this.siguiente(0.9);
  }

  onInput(e: Entrada): void {
    const responde = e.tipo === 'abajo' || (e.tipo === 'tecla' && (e.codigo === 'Space' || e.codigo === 'Enter'));
    if (!responde) return;

    if (this.fase === 'espera') {
      this.ctx.cancelar(this.idSenal);
      this.ctx.cancelar(this.idSenuelo);
      this.cerrar();
      if (this.ctx.t - this.tSenuelo < 0.7) {
        // Ha respondido al señuelo: falsa alarma.
        this.marcador.fallo({ tipo: 'comision', x: this.x, y: this.y });
        this.mostrar('Era un señuelo', FALLO);
      } else {
        this.marcador.anticipada();
        this.mostrar('Antes de tiempo', AVISO);
      }
      this.siguiente(1);
      return;
    }
    if (this.fase !== 'senal') return;

    const tr = this.ctx.tr(e);
    this.ctx.cancelar(this.idLimite);
    this.cerrar();
    if (tr < TR_MINIMO) {
      // Demasiado rápido para ser una reacción: ha coincidido con la señal por casualidad.
      this.marcador.anticipada();
      this.mostrar('Antes de tiempo', AVISO);
      this.siguiente(1);
      return;
    }
    if (!this.marcador.trInvalido) this.tiempos.push(tr);
    this.marcador.acierto({ tr, limite: this.limite, x: this.x, y: this.y });
    this.mostrar(`${Math.round(tr)} ms`, tr <= this.limite * 0.6 ? ACIERTO : TINTA);
    if (!this.sonora) {
      this.animar(this.rayo, { escala: 1.25, alpha: 0 }, 0.3);
      this.ctx.fx.anillo(this.x, this.y, AMARILLO, this.p.tam * 1.6, 0.45);
    }
    this.siguiente(0.9);
  }

  /** Apaga la señal y deja el tablero en estado neutro. */
  private cerrar(): void {
    this.fase = 'resultado';
    this.halo.tint = this.ctx.color;
    this.halo.alpha = 0.16;
    if (this.sonora || !this.rayo.visible) this.reposo();
  }

  private mostrar(texto: string, color: number): void {
    this.textoTR.text = texto;
    this.textoTR.style.fill = color;
    this.textoTR.alpha = 1;
    this.textoTR.scale.set(0.8);
    this.animar(this.textoTR, { escala: 1 }, 0.2);
    if (this.ctx.practica) this.pista.text = '';
  }

  private siguiente(retardo: number): void {
    this.ctx.seguir(retardo, () => {
      this.rayo.alpha = 1;
      this.preparar();
    });
  }

  override update(dt: number): void {
    // El aro respira mientras se espera (da vida sin dar pistas: su ritmo no tiene que ver con la señal).
    if (this.fase === 'espera' && !this.ctx.movimientoReducido) {
      this.latido += dt;
      this.halo.alpha = 0.14 + 0.05 * Math.sin(this.latido * 1.7);
    }
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.tiempos.length > 0) extra.trMejor = Math.min(...this.tiempos);
    if (this.tiempos.length >= 4) extra.variabilidad = desviacion(this.tiempos);
    return { extra };
  }
}
