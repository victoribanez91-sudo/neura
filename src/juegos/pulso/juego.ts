/**
 * Pulso N-Back: lógica y escena. Ver `definicion.ts` para la tarea y los tramos de dificultad.
 */
import { Sprite, type Graphics, type Text } from 'pixi.js';
import { sonidoNBack } from '../../audio/efectos';
import { JuegoBase } from '../../motor/base';
import { repartir, rejillaCuadrada, type Rect } from '../../motor/disposicion';
import type { Boton } from '../../motor/kit';
import { TR_MINIMO } from '../../motor/marcador';
import { APAGADO, BORDE, PANEL, TENUE } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { dPrima } from '../../nucleo/estadistica';
import { TASA_OBJETIVOS, generarSerie, type ParamsPulso } from './definicion';

/** Las 8 casillas útiles de la rejilla 3×3 (la del centro no se usa). */
const CASILLAS = [0, 1, 2, 3, 5, 6, 7, 8];
const LONGITUD_SERIE = 90;

type Canal = 'posicion' | 'sonido';

interface EstadoCanal {
  serie: number[];
  objetivo: boolean;
  respondido: boolean;
  aciertos: number;
  omisiones: number;
  falsas: number;
  rechazos: number;
}

function canalNuevo(): EstadoCanal {
  return { serie: [], objetivo: false, respondido: false, aciertos: 0, omisiones: 0, falsas: 0, rechazos: 0 };
}

export default class Pulso extends JuegoBase<ParamsPulso> {
  private gRejilla!: Graphics;
  private gActiva!: Graphics;
  private halo!: Sprite;
  private textoN!: Text;
  private pista!: Text;
  private botonPosicion!: Boton;
  private botonSonido: Boton | null = null;
  private celdas: Rect[] = [];

  /** Parámetros de la partida: se fijan al empezar (el nivel no cambia a media serie). */
  private n = 1;
  private doble = false;
  private intervalo = 3;
  private indice = -1;
  private posicion = canalNuevo();
  private sonido = canalNuevo();
  private tAudio = 0;
  private ventanaAbierta = false;

  init(): void {
    const p = this.p;
    this.n = p.n;
    this.doble = p.doble && !this.ctx.practica;
    this.intervalo = (p.intervalo / 1000) * (this.ctx.practica ? 1.15 : 1);
    const objetivos = this.ctx.practica ? 0.5 : TASA_OBJETIVOS;
    this.posicion.serie = generarSerie(this.azar, LONGITUD_SERIE, this.n, objetivos, p.senuelos);
    this.sonido.serie = generarSerie(this.azar, LONGITUD_SERIE, this.n, objetivos, p.senuelos);

    this.gRejilla = this.grafico();
    this.halo = new Sprite(this.ctx.texturas.brillo);
    this.halo.anchor.set(0.5);
    this.halo.blendMode = 'add';
    this.halo.tint = this.ctx.color;
    this.halo.alpha = 0;
    this.raiz.addChild(this.halo);
    this.gActiva = this.grafico();
    this.gActiva.alpha = 0;
    this.textoN = this.texto(String(this.n), { tam: 120, peso: '800', color: APAGADO });
    this.pista = this.texto('', { tam: 38, peso: '500', color: TENUE, anchoMax: 900 });

    this.botonPosicion = this.boton({
      id: 'posicion',
      texto: 'Posición',
      teclas: ['KeyA'],
      atajo: 'A',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
    });
    if (this.doble) {
      this.botonSonido = this.boton({
        id: 'sonido',
        texto: 'Sonido',
        teclas: ['KeyL'],
        atajo: 'L',
        ancho: 100,
        alto: 100,
        color: this.ctx.color,
      });
    }
    this.disponer();
    this.ctx.indicacion(`${this.n} atrás · ${this.doble ? 'posición y sonido' : 'posición'}`);
    this.despues(0.9, () => this.pulso());
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const { estimulo, botones } = repartir(ancho, alto, vertical ? 200 : 160, { anchoMaxBotones: 1000 });
    const hueco = 28;
    if (this.botonSonido) {
      const w = (botones.w - hueco) / 2;
      this.botonPosicion.colocar(botones.x + w / 2, botones.y + botones.h / 2, w, botones.h);
      this.botonSonido.colocar(botones.x + w + hueco + w / 2, botones.y + botones.h / 2, w, botones.h);
    } else {
      const w = Math.min(botones.w, 620);
      this.botonPosicion.colocar(botones.x + botones.w / 2, botones.y + botones.h / 2, w, botones.h);
    }
    // La rejilla deja sitio arriba para el cartel y abajo para la pista.
    const zona: Rect = { x: estimulo.x, y: estimulo.y + 70, w: estimulo.w, h: estimulo.h - 150 };
    const lado = Math.min(zona.w, zona.h, 720);
    const area: Rect = { x: zona.x + (zona.w - lado) / 2, y: zona.y + (zona.h - lado) / 2, w: lado, h: lado };
    this.celdas = rejillaCuadrada(area, 3, 3, lado * 0.035);
    const g = this.gRejilla;
    g.clear();
    this.celdas.forEach((c, i) => {
      if (i === 4) return;
      g.roundRect(c.x, c.y, c.w, c.h, c.w * 0.16).fill({ color: PANEL, alpha: 0.75 });
      g.roundRect(c.x, c.y, c.w, c.h, c.w * 0.16).stroke({ width: 2.5, color: BORDE, alpha: 0.9 });
    });
    const centro = this.celdas[4]!;
    this.textoN.position.set(centro.x + centro.w / 2, centro.y + centro.h / 2);
    this.textoN.style.fontSize = centro.w * 0.5;
    this.pista.position.set(ancho / 2, area.y + lado + 48);
    this.pista.style.wordWrapWidth = Math.min(900, ancho - 80);
    if (this.indice >= 0) this.dibujarActiva();
  }

  override resize(): void {
    this.disponer();
  }

  private dibujarActiva(): void {
    const valor = this.posicion.serie[this.indice];
    if (valor === undefined) return;
    const c = this.celdas[CASILLAS[valor]!]!;
    this.gActiva.clear().roundRect(c.x, c.y, c.w, c.h, c.w * 0.16).fill({ color: this.ctx.color });
    this.gActiva.roundRect(c.x, c.y, c.w, c.h, c.w * 0.16).stroke({ width: 4, color: 0xffffff, alpha: 0.55 });
    this.halo.position.set(c.x + c.w / 2, c.y + c.h / 2);
    this.halo.scale.set((c.w * 2.3) / 256);
  }

  /** Un pulso: cierra la ventana anterior y presenta el estímulo siguiente. */
  private pulso(): void {
    this.cerrarVentana();
    this.indice++;
    if (this.indice >= LONGITUD_SERIE) {
      this.ctx.terminar();
      return;
    }
    const i = this.indice;
    const comparable = i >= this.n;
    this.posicion.objetivo = comparable && this.posicion.serie[i] === this.posicion.serie[i - this.n];
    this.posicion.respondido = false;
    this.sonido.objetivo = this.doble && comparable && this.sonido.serie[i] === this.sonido.serie[i - this.n];
    this.sonido.respondido = false;

    // El sonido se programa en el reloj de audio; la casilla se enciende en ese mismo instante.
    let retraso = 0;
    this.tAudio = 0;
    if (this.doble) {
      const cuando = this.ctx.sonido.estimulo(sonidoNBack(this.ctx.sonido.tonalidad, this.sonido.serie[i]!, 0.34));
      if (cuando !== null) {
        this.tAudio = cuando;
        retraso = Math.max(0, (cuando - this.ctx.ahora) / 1000);
      }
    }
    this.despues(retraso, () => this.encender());
    this.despues(this.intervalo, () => this.pulso());
  }

  private encender(): void {
    this.dibujarActiva();
    this.ctx.anim.parar(this.gActiva);
    this.ctx.anim.parar(this.halo);
    this.gActiva.alpha = 1;
    this.halo.alpha = 0.5;
    this.ctx.marcarEstimulo();
    this.ventanaAbierta = true;
    // La casilla se apaga a media ventana: entre dos pulsos iguales siempre hay un parpadeo.
    this.animar(this.gActiva, { alpha: 0 }, 0.18, { retardo: this.intervalo * 0.5 });
    this.animar(this.halo, { alpha: 0 }, 0.3, { retardo: this.intervalo * 0.5 });

    this.botonPosicion.resaltar(false);
    if (this.ctx.practica) {
      this.pista.text =
        this.indice < this.n
          ? 'Recuerda esta casilla'
          : this.posicion.objetivo
            ? `¡Es la misma que hace ${this.n === 1 ? 'un pulso' : `${this.n} pulsos`}! Pulsa «Posición»`
            : 'No coincide: no pulses nada';
      this.botonPosicion.resaltar(this.posicion.objetivo);
    }
  }

  /** Al acabar la ventana de respuesta se anotan las omisiones y los rechazos correctos. */
  private cerrarVentana(): void {
    if (!this.ventanaAbierta || this.indice < this.n) return;
    this.ventanaAbierta = false;
    const canales: Array<[EstadoCanal, Boton | null]> = [[this.posicion, this.botonPosicion]];
    if (this.doble) canales.push([this.sonido, this.botonSonido]);
    for (const [canal, boton] of canales) {
      if (canal.respondido) continue;
      if (canal.objetivo) {
        canal.omisiones++;
        boton?.marcar('fallo');
        this.marcador.fallo({ tipo: 'omision', callado: this.doble });
      } else {
        canal.rechazos++;
      }
    }
  }

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    const nombre: Canal | null = e.zona === 'posicion' ? 'posicion' : e.zona === 'sonido' ? 'sonido' : null;
    if (!nombre || !this.ventanaAbierta || this.indice < this.n) return;
    const canal = nombre === 'posicion' ? this.posicion : this.sonido;
    const boton = nombre === 'posicion' ? this.botonPosicion : this.botonSonido;
    if (canal.respondido) return;
    canal.respondido = true;

    // Cada canal mide su tiempo de reacción desde SU estímulo (casilla o sonido).
    const tr = nombre === 'sonido' && this.tAudio > 0 ? e.t - this.tAudio : this.ctx.tr(e);
    if (canal.objetivo) {
      canal.aciertos++;
      boton?.marcar('acierto');
      this.marcador.acierto({
        tr: tr >= TR_MINIMO ? tr : undefined,
        limite: this.intervalo * 1000,
        x: boton?.position.x,
        y: boton ? boton.position.y - boton.alto / 2 : undefined,
        // En los niveles dobles el marcador calla: los sonidos son parte de la tarea.
        callado: this.doble,
      });
      if (this.doble && boton) this.ctx.fx.anillo(boton.position.x, boton.position.y, this.ctx.color, 120, 0.35);
    } else {
      canal.falsas++;
      boton?.marcar('fallo');
      this.marcador.fallo({ tipo: 'comision', callado: this.doble });
    }
    if (this.ctx.practica) this.botonPosicion.resaltar(false);
  }

  override getResult(): ResultadoJuego {
    const pos = this.posicion;
    const son = this.sonido;
    const extra: Record<string, number> = { n: this.n };
    extra.dPrima = dPrima(
      pos.aciertos + son.aciertos,
      pos.omisiones + son.omisiones,
      pos.falsas + son.falsas,
      pos.rechazos + son.rechazos,
    );
    if (pos.aciertos + pos.omisiones > 0) extra.aciertosPosicion = pos.aciertos / (pos.aciertos + pos.omisiones);
    if (this.doble && son.aciertos + son.omisiones > 0) extra.aciertosSonido = son.aciertos / (son.aciertos + son.omisiones);
    return { extra };
  }
}
