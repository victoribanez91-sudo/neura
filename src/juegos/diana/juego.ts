/**
 * Diana: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 *
 * Las dianas viven en una reserva fija (una por hueco): aparecen, se mueven y caducan desde
 * `update()` sin crear objetos nuevos. Cada diana lleva su propia marca de aparición, así el
 * tiempo de reacción se mide desde que salió ESA diana.
 */
import { Container, Graphics, Sprite, type Text } from 'pixi.js';
import { rebote } from '../../motor/animacion';
import { JuegoBase } from '../../motor/base';
import { dibujarFigura, dibujarMarca } from '../../motor/figuras';
import { TR_MINIMO } from '../../motor/marcador';
import { TENUE, TINTA } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { MAX_DIANAS, pesoPunteria, type ParamsDiana } from './definicion';

/** Margen extra (unidades) alrededor de la diana que aún cuenta como toque. */
const TOLERANCIA = 14;
/**
 * Aquí los blancos caen muy seguidos (más de uno por segundo): cada uno vale menos que un
 * ensayo de otros juegos, para que la puntuación final de una partida sea comparable.
 */
const VALOR_DIANA = 0.45;
/** Radio del anillo dentro de su textura (256 px de lado). */
const RADIO_TEXTURA = 120;

interface Blanco {
  caja: Container;
  g: Graphics;
  /** Aro que se cierra sobre la diana: cuando la toca, caduca. */
  aro: Sprite;
  etiqueta: Text | null;
  ocultar: () => void;
  activa: boolean;
  senuelo: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radio: number;
  /** Instante (ms, reloj de `performance.now()`) en que se pintó. */
  nace: number;
  /** Vida total y momento de caducar (segundos de juego). */
  vida: number;
  muere: number;
  /** Momento (segundos de juego) a partir del cual su hueco puede sacar otra. */
  proximo: number;
  /** Falso si hubo una pausa mientras estaba a la vista: su tiempo de reacción no vale. */
  trVale: boolean;
}

export default class Diana extends JuegoBase<ParamsDiana> {
  private dianas: Blanco[] = [];
  private pista!: Text;
  private limites = { x0: 0, y0: 0, x1: 1000, y1: 1000 };
  /** Periodo de refresco estimado (ms): la diana se ve un fotograma después de crearla. */
  private periodo = 16.7;
  private ultimoAhora = 0;
  private tCaducidad = -10;

  private sumaError = 0;
  private nError = 0;
  private sumaTr = 0;
  private nTr = 0;

  init(): void {
    for (let i = 0; i < MAX_DIANAS; i++) {
      const caja = new Container();
      const aro = new Sprite(this.ctx.texturas.anillo);
      aro.anchor.set(0.5);
      const g = new Graphics();
      caja.addChild(aro, g);
      let etiqueta: Text | null = null;
      if (!this.ctx.tactil) {
        etiqueta = this.ctx.ui.texto(String(i + 1), { tam: 30, peso: '700', color: TENUE });
        caja.addChild(etiqueta);
      }
      caja.visible = false;
      this.raiz.addChild(caja);
      const blanco: Blanco = {
        caja,
        g,
        aro,
        etiqueta,
        ocultar: () => {
          if (!blanco.activa) caja.visible = false;
        },
        activa: false,
        senuelo: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radio: 100,
        nace: 0,
        vida: 1,
        muere: 0,
        // Las primeras salen escalonadas.
        proximo: 0.5 + i * 0.45,
        trVale: true,
      };
      this.dianas.push(blanco);
    }
    this.pista = this.texto('', { tam: 40, peso: '500', color: TENUE, anchoMax: 900 });
    this.disponer();
    if (this.ctx.practica) this.pista.text = 'Toca la diana lo más cerca que puedas del centro';
  }

  private disponer(): void {
    const { ancho, alto, cx } = this.ctx;
    this.limites = { x0: 0, y0: 0, x1: ancho, y1: alto - (this.ctx.practica ? 130 : 0) };
    this.pista.position.set(cx, alto - 66);
    this.pista.style.wordWrapWidth = Math.min(900, ancho - 80);
    // Si el tablero encoge, las dianas a la vista se quedan dentro.
    for (const d of this.dianas) {
      if (!d.activa) continue;
      const m = d.radio + 10;
      d.x = Math.min(Math.max(d.x, this.limites.x0 + m), this.limites.x1 - m);
      d.y = Math.min(Math.max(d.y, this.limites.y0 + m), this.limites.y1 - m);
      d.caja.position.set(d.x, d.y);
    }
  }

  override resize(): void {
    this.disponer();
  }

  /** Dibuja una diana (anillos y centro) o un señuelo (cuadrado con aspa: otra forma, no solo otro color). */
  private vestir(d: Blanco): void {
    const g = d.g;
    const r = d.radio;
    g.clear();
    if (d.senuelo) {
      dibujarFigura(g, 'cuadrado', 0, 0, r, TENUE, 'tenue');
      dibujarMarca(g, 'mal', 0, 0, r * 0.4, TINTA, 0.9);
    } else {
      const color = this.ctx.color;
      g.circle(0, 0, r).fill({ color, alpha: 0.2 });
      g.circle(0, 0, r * 0.94).stroke({ width: Math.max(4, r * 0.1), color });
      g.circle(0, 0, r * 0.57).stroke({ width: Math.max(3, r * 0.07), color: TINTA, alpha: 0.85 });
      g.circle(0, 0, Math.max(6, r * 0.2)).fill({ color: TINTA });
    }
    d.aro.visible = !d.senuelo;
    if (d.etiqueta) d.etiqueta.position.set(0, r + 32);
  }

  /** ¿Esta diana no caduca? (en la práctica las dianas esperan al toque). */
  private sinPlazo(d: Blanco): boolean {
    return this.ctx.practica && !d.senuelo;
  }

  private aparecer(d: Blanco): void {
    const p = this.p;
    const practica = this.ctx.practica;
    // Como mucho un señuelo a la vez (y ninguno en la práctica).
    let senuelo = !practica && this.azar.probabilidad(p.senuelos);
    if (senuelo) {
      for (const o of this.dianas) {
        if (o.activa && o.senuelo) senuelo = false;
      }
    }
    d.senuelo = senuelo;
    d.radio = p.radio;
    // Un señuelo dura menos: basta con no caer en la tentación un momento.
    d.vida = (p.vida / 1000) * this.ctx.factorTiempo * (senuelo ? 0.65 : 1);
    d.muere = this.ctx.t + d.vida;

    // Un sitio libre: dentro del tablero y sin pisar a las demás.
    const L = this.limites;
    const m = d.radio + 34;
    let x = (L.x0 + L.x1) / 2;
    let y = (L.y0 + L.y1) / 2;
    for (let intento = 0; intento < 14; intento++) {
      x = this.azar.rango(L.x0 + m, L.x1 - m);
      y = this.azar.rango(L.y0 + m, L.y1 - m);
      let libre = true;
      for (const o of this.dianas) {
        if (o !== d && o.activa && Math.hypot(o.x - x, o.y - y) < o.radio + d.radio + 50) {
          libre = false;
          break;
        }
      }
      if (libre) break;
    }
    d.x = x;
    d.y = y;
    if (p.velocidad > 0 && !practica) {
      const rumbo = this.azar.rango(0, Math.PI * 2);
      d.vx = Math.cos(rumbo) * p.velocidad;
      d.vy = Math.sin(rumbo) * p.velocidad;
    } else {
      d.vx = 0;
      d.vy = 0;
    }

    this.vestir(d);
    d.caja.position.set(x, y);
    this.ctx.anim.parar(d.caja);
    d.caja.alpha = 0;
    d.caja.scale.set(0.6);
    d.caja.visible = true;
    this.animar(d.caja, { alpha: 1, escala: 1 }, 0.14, { curva: rebote });
    d.aro.scale.set((d.radio * 1.9) / RADIO_TEXTURA);
    d.aro.alpha = 0.35;
    d.activa = true;
    d.trVale = true;
    // Se pinta en el próximo fotograma: esa es su marca de aparición.
    d.nace = this.ctx.ahora + this.periodo;
    this.ctx.marcarEstimulo();
    if (!senuelo) this.ctx.sonido.efecto('aparece', { pan: this.ctx.sonido.pan(x) });
  }

  /** Quita una diana del tablero y deja su hueco libre para la siguiente. */
  private retirar(d: Blanco, acertada: boolean): void {
    d.activa = false;
    // Con el nivel, las dianas se suceden más deprisa.
    const ritmo = this.ctx.practica ? 1.6 : escalar(this.ctx.nivel, 1, 50, 1, 0.6);
    d.proximo = this.ctx.t + this.azar.rango(0.28, 0.6) * ritmo;
    this.ctx.anim.parar(d.caja);
    if (acertada) this.animar(d.caja, { escala: 1.3, alpha: 0 }, 0.18, { alTerminar: d.ocultar });
    else this.animar(d.caja, { alpha: 0 }, 0.22, { alTerminar: d.ocultar });
  }

  private caducar(d: Blanco): void {
    if (!d.senuelo) {
      this.tCaducidad = this.ctx.t;
      this.marcador.fallo({ tipo: 'omision', x: d.x, y: d.y });
    }
    this.retirar(d, false);
  }

  /**
   * Una pausa se nota porque el reloj real ha saltado mucho más que el del juego: los tiempos
   * de reacción de las dianas que estaban a la vista ya no valen.
   */
  private revisarPausa(): void {
    const ahora = this.ctx.ahora;
    if (this.ultimoAhora > 0 && ahora - this.ultimoAhora > 400) {
      for (let i = 0; i < MAX_DIANAS; i++) this.dianas[i]!.trVale = false;
    }
    this.ultimoAhora = ahora;
  }

  override update(dt: number): void {
    const ctx = this.ctx;
    if (dt > 0.002 && dt < 0.1) this.periodo += (dt * 1000 - this.periodo) * 0.1;
    this.revisarPausa();

    const t = ctx.t;
    const huecos = Math.min(MAX_DIANAS, this.p.simultaneas);
    const L = this.limites;
    for (let i = 0; i < MAX_DIANAS; i++) {
      const d = this.dianas[i]!;
      if (!d.activa) {
        if (i < huecos && t >= d.proximo && !ctx.agotado) this.aparecer(d);
        continue;
      }
      if (d.vx !== 0 || d.vy !== 0) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const m = d.radio + 6;
        if (d.x < L.x0 + m) {
          d.x = L.x0 + m;
          d.vx = Math.abs(d.vx);
        } else if (d.x > L.x1 - m) {
          d.x = L.x1 - m;
          d.vx = -Math.abs(d.vx);
        }
        if (d.y < L.y0 + m) {
          d.y = L.y0 + m;
          d.vy = Math.abs(d.vy);
        } else if (d.y > L.y1 - m) {
          d.y = L.y1 - m;
          d.vy = -Math.abs(d.vy);
        }
        d.caja.position.set(d.x, d.y);
      }
      if (this.sinPlazo(d)) continue;
      // El aro se va cerrando: enseña cuánto queda sin números ni colores.
      const queda = Math.max(0, (d.muere - t) / d.vida);
      d.aro.scale.set((d.radio * (1 + 0.9 * queda)) / RADIO_TEXTURA);
      d.aro.alpha = 0.35 + 0.5 * (1 - queda);
      if (t >= d.muere) this.caducar(d);
    }
  }

  onInput(e: Entrada): void {
    // Las entradas llegan antes que `update` en cada fotograma: la pausa se revisa también aquí.
    this.revisarPausa();
    if (e.tipo === 'abajo') {
      // La diana (o señuelo) más cercana de las que contienen el toque.
      let mejor: Blanco | null = null;
      let distancia = Infinity;
      for (const d of this.dianas) {
        if (!d.activa) continue;
        const dd = Math.hypot(d.x - e.x, d.y - e.y);
        if (dd <= d.radio + TOLERANCIA && dd < distancia) {
          mejor = d;
          distancia = dd;
        }
      }
      if (mejor) this.tocar(mejor, e, distancia);
      else this.alVacio(e.x, e.y);
      return;
    }
    if (e.tipo !== 'tecla' || e.caracter < '1' || e.caracter > '9') return;
    // Teclado: cada diana lleva su número. Acierta en el centro, sin premio de puntería.
    const k = Number(e.caracter) - 1;
    if (k >= MAX_DIANAS) return;
    const d = this.dianas[k]!;
    if (d.activa) this.tocar(d, e, -1);
    else this.alVacio(undefined, undefined);
  }

  /** Toque (o tecla) donde no hay nada. */
  private alVacio(x: number | undefined, y: number | undefined): void {
    // Si acaba de caducar una diana, es un toque tardío: ya ha contado como omisión.
    if (this.ctx.t - this.tCaducidad < 0.3) return;
    this.marcador.fallo({ tipo: 'error', x, y });
  }

  /** Toque sobre una diana o un señuelo. `distancia` al centro, o -1 si fue con el teclado. */
  private tocar(d: Blanco, e: Entrada, distancia: number): void {
    const tr = e.t - d.nace;
    if (tr < TR_MINIMO) {
      // Acababa de salir: nadie reacciona tan rápido. No cuenta ni a favor ni en contra.
      this.marcador.anticipada();
      return;
    }
    if (d.senuelo) {
      this.marcador.fallo({ tipo: 'comision', x: d.x, y: d.y });
      this.retirar(d, false);
      return;
    }
    let peso = 1;
    if (distancia >= 0) {
      const dentro = Math.min(distancia, d.radio);
      peso = pesoPunteria(dentro, d.radio);
      this.sumaError += dentro;
      this.nError++;
    }
    const vale = d.trVale && !this.marcador.trInvalido;
    if (vale) {
      this.sumaTr += tr;
      this.nTr++;
    }
    this.marcador.acierto({ tr: vale ? tr : undefined, limite: d.vida * 1000, peso: peso * VALOR_DIANA, x: d.x, y: d.y });
    this.retirar(d, true);
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.nError > 0) extra.errorMedio = this.sumaError / this.nError;
    if (this.nTr >= 3) extra.trMedio = this.sumaTr / this.nTr;
    return { extra };
  }
}
