/**
 * Anagramas: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad, y
 * `diccionario.ts` para las palabras.
 *
 * Las fichas salen de una reserva creada al empezar, y la ficha número i lleva siempre la
 * letra i de la palabra buscada. Cada una sabe en qué hueco de la bandeja vive y qué casilla
 * de la respuesta ocupa: ese es el estado del juego. Las animaciones solo lo acompañan (una
 * ficha que aún va de camino ya cuenta como colocada), de modo que se puede teclear tan
 * deprisa como se quiera.
 */
import { Graphics, type Container, type Text } from 'pixi.js';
import { elastica, rebote } from '../../motor/animacion';
import { JuegoBase } from '../../motor/base';
import { repartir } from '../../motor/disposicion';
import { dibujarMarca } from '../../motor/figuras';
import type { BarraTiempo, Boton } from '../../motor/kit';
import { ACIERTO, AVISO, BORDE, FALLO, PANEL, PANEL_CLARO, TENUE, TINTA, mezclarColor } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { limitar } from '../../nucleo/estadistica';
import {
  MAX_LETRAS,
  claveDe,
  desordenar,
  esLetra,
  normalizar,
  pesoDePalabra,
  pistasMaximas,
  type ParamsAnagramas,
} from './definicion';
import { elegirObjetivo, esProhibida, esSolucion, esVetada, formaEscrita, preparar } from './diccionario';

const ANCHO_BARRA = 620;
/** Segundos que puede durar como mucho la palabra en curso cuando el reloj de la partida ya se ha agotado. */
const PRORROGA = 12;
/** Segundos desde que aparece la palabra hasta que se puede pasar (así no se pasa sin querer). */
const ESPERA_PASAR = 4;
/** Segundos sin tocar nada antes de que la práctica señale la ficha que toca. */
const ESPERA_GUIA = 3.5;
/** Palabras de la práctica guiada: cortas y de todos los días. */
const PRACTICA: readonly string[] = ['gato', 'mesa', 'luna', 'pera'];

type Aspecto = 'normal' | 'fija' | 'acierto' | 'revelada';
type EstadoFila = 'normal' | 'fallo' | 'acierto' | 'revelada';

interface Ficha {
  caja: Container;
  fondo: Graphics;
  letra: Text;
  /** Su letra (minúscula, sin tilde). */
  c: string;
  /** Hueco de la bandeja en el que vive (−1 si salió ya colocada y no tiene). */
  hueco: number;
  /** Casilla de la respuesta que ocupa (−1 si está en la bandeja). */
  casilla: number;
  /** Fijada por el nivel o por una pista: no se puede quitar. */
  fija: boolean;
}

export default class Anagramas extends JuegoBase<ParamsAnagramas> {
  private gCasillas!: Graphics;
  private fichas: Ficha[] = [];
  private gMarca!: Graphics;
  private guia!: Graphics;
  private barra!: BarraTiempo;
  private info!: Text;
  private ayuda!: Text;
  private bPista!: Boton;
  private bBarajar!: Boton;
  private bBorrar!: Boton;
  private bPasar!: Boton;
  /** Azar de los barajados que pide el jugador: aparte, para que no altere qué palabras salen. */
  private azarFichas!: Azar;

  private fase: 'espera' | 'respuesta' | 'resuelto' = 'espera';
  /** Palabra buscada tal como se escribe (con su tilde) y sus letras sin tilde. */
  private objetivo = '';
  private letras = '';
  private n = 4;
  /** Huecos de la bandeja (las fichas que salen ya colocadas no tienen). */
  private huecos = 4;
  /** Qué ficha hay en cada casilla (−1 = vacía). */
  private enCasilla: number[] = [];
  private colocadas = 0;
  private estadoFila: EstadoFila = 'normal';
  private ensayo = 0;
  private pistas = 0;
  private pistasMax = 0;
  private intentos = 0;
  /** Claves de letras ya jugadas en la partida (tras AMOR no sale ROMA). */
  private usadas = new Set<string>();

  // Geometría (se recalcula en `disponer`).
  private xCasilla: number[] = [];
  private yCasilla = 0;
  private pasoCasilla = 100;
  private ladoCasilla = 90;
  private xHueco: number[] = [];
  private yHueco: number[] = [];
  private pasoFicha = 100;
  private ladoFicha = 90;
  private ladoPintado = 0;

  // Tiempo de la palabra en curso (segundos de juego).
  private inicio = 0;
  private fin = 0;
  private plazo = 1;
  private idLimite = 0;
  /** El reloj de la partida se agotó con esta palabra a medias. */
  private ultima = false;
  /** Instante del último gesto del jugador (para la guía de la práctica). */
  private gesto = 0;
  private guiando = false;

  // Listas de trabajo reutilizadas por `barajar`.
  private libres: number[] = [];
  private huecosLibres: number[] = [];

  // Métricas.
  private resueltas = 0;
  private limpias = 0;
  private sumaTiempo = 0;
  private sumaVelocidad = 0;
  private letrasMax = 0;

  init(): void {
    // El índice del diccionario se construye aquí, al cargar, y no con la primera palabra.
    preparar();
    this.azarFichas = this.azar.derivar();

    this.gCasillas = this.grafico();
    for (let i = 0; i < MAX_LETRAS; i++) {
      const caja = this.contenedor();
      const fondo = new Graphics();
      const letra = this.ctx.ui.texto('', { tam: 80, peso: '800' });
      caja.addChild(fondo, letra);
      caja.visible = false;
      this.fichas.push({ caja, fondo, letra, c: '', hueco: -1, casilla: -1, fija: false });
      this.enCasilla.push(-1);
      this.xCasilla.push(0);
      this.xHueco.push(0);
      this.yHueco.push(0);
    }
    this.gMarca = this.grafico();
    this.guia = this.grafico();
    this.barra = this.ctx.ui.barraTiempo(ANCHO_BARRA, this.ctx.color);
    this.barra.visible = false;
    this.info = this.texto('', { tam: 44, peso: '600', color: TINTA, anchoMax: 900 });
    this.ayuda = this.texto('', { tam: 38, peso: '500', color: TENUE, anchoMax: 900 });

    const color = this.ctx.color;
    this.bPista = this.boton({ id: 'pista', texto: 'Pista', teclas: ['Tab'], atajo: 'Tab', ancho: 200, alto: 120, tam: 38, color });
    this.bBarajar = this.boton({ id: 'barajar', texto: 'Barajar', teclas: ['Space'], atajo: 'Espacio', ancho: 200, alto: 120, tam: 38, color });
    this.bBorrar = this.boton({ id: 'borrar', texto: 'Borrar', teclas: ['Backspace'], atajo: 'Retroceso', ancho: 200, alto: 120, tam: 38, color });
    this.bPasar = this.boton({ id: 'pasar', texto: 'Pasar', teclas: ['ArrowRight'], atajo: '→', ancho: 200, alto: 120, tam: 38, color });

    this.disponer();
    this.actualizarBotones();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  // ───────────────────────────── Maquetación ─────────────────────────────

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    // En PC los botones son algo más altos: bajo el rótulo va el atajo de teclado.
    const { estimulo, botones } = repartir(ancho, alto, vertical ? 128 : 134, { anchoMaxBotones: 1000 });
    const hueco = 16;
    const w = (botones.w - 3 * hueco) / 4;
    const cyBotones = botones.y + botones.h / 2;
    this.bPista.colocar(botones.x + w / 2, cyBotones, w, botones.h);
    this.bBarajar.colocar(botones.x + w * 1.5 + hueco, cyBotones, w, botones.h);
    this.bBorrar.colocar(botones.x + w * 2.5 + hueco * 2, cyBotones, w, botones.h);
    this.bPasar.colocar(botones.x + w * 3.5 + hueco * 3, cyBotones, w, botones.h);

    // Casillas en una fila. La bandeja, en una fila o, en vertical con palabras largas, en dos:
    // así las fichas no bajan de un tamaño cómodo para el dedo.
    const n = this.n;
    const anchoUtil = Math.min(estimulo.w, vertical ? 940 : 1480);
    this.pasoCasilla = Math.min(vertical ? 150 : 138, anchoUtil / n);
    this.ladoCasilla = this.pasoCasilla * 0.84;
    const filas = vertical && this.huecos > 7 ? 2 : 1;
    const porFila = Math.ceil(this.huecos / filas);
    this.pasoFicha = Math.min(vertical ? 172 : 150, anchoUtil / Math.max(1, porFila));
    this.ladoFicha = this.pasoFicha * 0.88;

    // De arriba abajo: barra de tiempo, casillas, línea de información y bandeja. En vertical
    // el bloque va más bien abajo, con la bandeja cerca de los botones y al alcance del pulgar.
    const altoFila = this.ladoCasilla * 1.1;
    const altoBloque = 70 + altoFila + 110 + filas * this.pasoFicha;
    // Abajo se reservan 100 unidades para la línea de ayuda de la práctica.
    const libre = Math.max(0, estimulo.h - altoBloque - 100);
    const y0 = estimulo.y + libre * (vertical ? 0.78 : 0.4);
    const cx = ancho / 2;
    this.barra.position.set(cx, y0 + 6);
    this.barra.scale.x = limitar(n * this.pasoCasilla - 160, 180, ANCHO_BARRA) / ANCHO_BARRA;
    this.yCasilla = y0 + 70 + altoFila / 2;
    for (let k = 0; k < n; k++) this.xCasilla[k] = cx + (k - (n - 1) / 2) * this.pasoCasilla;
    this.info.position.set(cx, y0 + 70 + altoFila + 55);
    this.info.style.wordWrapWidth = Math.min(1200, ancho - 60);
    const yBandeja = y0 + 70 + altoFila + 110;
    for (let h = 0; h < this.huecos; h++) {
      const fila = Math.floor(h / porFila);
      const enFila = fila === filas - 1 ? this.huecos - porFila * (filas - 1) : porFila;
      const columna = h - fila * porFila;
      this.xHueco[h] = cx + (columna - (enFila - 1) / 2) * this.pasoFicha;
      this.yHueco[h] = yBandeja + (fila + 0.5) * this.pasoFicha;
    }
    this.ayuda.position.set(cx, estimulo.y + estimulo.h - 36);
    this.ayuda.style.wordWrapWidth = Math.min(1200, ancho - 60);
    this.recolocar();
  }

  override resize(): void {
    this.disponer();
  }

  private xDe(f: Ficha): number {
    return f.casilla >= 0 ? this.xCasilla[f.casilla]! : this.xHueco[Math.max(0, f.hueco)]!;
  }

  private yDe(f: Ficha): number {
    return f.casilla >= 0 ? this.yCasilla : this.yHueco[Math.max(0, f.hueco)]!;
  }

  /** Las fichas se dibujan al tamaño de la bandeja; en una casilla se ven a la escala de la casilla. */
  private escalaDe(f: Ficha): number {
    return f.casilla >= 0 ? this.ladoCasilla / this.ladoFicha : 1;
  }

  private aspectoDe(f: Ficha): Aspecto {
    if (this.estadoFila === 'acierto') return 'acierto';
    if (this.estadoFila === 'revelada') return 'revelada';
    return f.fija ? 'fija' : 'normal';
  }

  /** Deja cada ficha en su sitio sin animación (tras cambiar el tamaño del tablero). */
  private recolocar(): void {
    const repintar = Math.abs(this.ladoFicha - this.ladoPintado) > 0.5;
    if (repintar) this.ladoPintado = this.ladoFicha;
    for (let i = 0; i < this.n; i++) {
      const f = this.fichas[i]!;
      if (!f.caja.visible) continue;
      if (repintar) this.pintarFicha(f, this.aspectoDe(f));
      this.ctx.anim.parar(f.caja);
      f.caja.alpha = 1;
      f.caja.rotation = 0;
      f.caja.position.set(this.xDe(f), this.yDe(f));
      f.caja.scale.set(this.escalaDe(f));
    }
    this.pintarCasillas();
  }

  /** Lleva una ficha a su sitio con un pequeño muelle. */
  private llevar(f: Ficha, retardo = 0): void {
    const x = this.xDe(f);
    const y = this.yDe(f);
    const escala = this.escalaDe(f);
    if (this.ctx.movimientoReducido) {
      this.ctx.anim.parar(f.caja);
      f.caja.position.set(x, y);
      f.caja.scale.set(escala);
      return;
    }
    // La posición frena sin pasarse: en un recorrido largo, el rebote sacaría la ficha de su
    // casilla (y hasta del tablero) por un instante. El muelle se nota solo en el tamaño.
    this.animar(f.caja, { x, y }, 0.2, { retardo });
    this.animar(f.caja, { escala }, 0.2, { curva: rebote, retardo });
  }

  // ───────────────────────────── Dibujo ─────────────────────────────

  private pintarFicha(f: Ficha, aspecto: Aspecto): void {
    const s = this.ladoFicha;
    const r = s * 0.2;
    const color = this.ctx.color;
    let relleno = PANEL_CLARO;
    let borde = mezclarColor(BORDE, color, 0.6);
    let grosor = Math.max(3, s * 0.03);
    if (aspecto === 'fija') {
      relleno = mezclarColor(PANEL_CLARO, color, 0.3);
      borde = color;
    } else if (aspecto === 'acierto') {
      relleno = mezclarColor(PANEL_CLARO, ACIERTO, 0.28);
      borde = ACIERTO;
      grosor *= 1.3;
    } else if (aspecto === 'revelada') {
      relleno = mezclarColor(PANEL_CLARO, AVISO, 0.2);
      borde = AVISO;
    }
    const g = f.fondo;
    g.clear();
    g.roundRect(-s / 2, -s / 2, s, s, r).fill({ color: relleno, alpha: 0.98 });
    g.roundRect(-s / 2, -s / 2, s, s, r).stroke({ width: grosor, color: borde });
    // Filo de luz arriba: da volumen a la ficha.
    g.moveTo(-s / 2 + r, -s / 2 + grosor + 1)
      .lineTo(s / 2 - r, -s / 2 + grosor + 1)
      .stroke({ width: 2, color: 0xffffff, alpha: 0.1 });
    // Ficha fijada (letra de apoyo o pista): además del color, lleva una marca en la esquina.
    if (aspecto === 'fija') g.circle(s / 2 - s * 0.17, -s / 2 + s * 0.17, s * 0.055).fill({ color });
    const tam = Math.round(s * 0.56);
    if (f.letra.style.fontSize !== tam) f.letra.style.fontSize = tam;
  }

  private pintarCasillas(): void {
    const estado = this.estadoFila;
    const color = estado === 'fallo' ? FALLO : estado === 'acierto' ? ACIERTO : estado === 'revelada' ? AVISO : BORDE;
    const s = this.ladoCasilla * 1.1;
    const g = this.gCasillas;
    g.clear();
    for (let k = 0; k < this.n; k++) {
      const x = this.xCasilla[k]!;
      g.roundRect(x - s / 2, this.yCasilla - s / 2, s, s, s * 0.22).fill({ color: PANEL, alpha: 0.55 });
      g.roundRect(x - s / 2, this.yCasilla - s / 2, s, s, s * 0.22).stroke({ width: estado === 'normal' ? 2.5 : 4.5, color });
    }
    // El resultado no se dice solo con el color: una ✓ o una ✗ sobre el final de la fila.
    const m = this.gMarca;
    m.clear();
    if (estado === 'acierto' || estado === 'fallo') {
      const tam = Math.min(30, this.ladoCasilla * 0.3);
      const x = this.xCasilla[this.n - 1]! + s / 2 - tam * 0.8;
      dibujarMarca(m, estado === 'acierto' ? 'bien' : 'mal', x, this.yCasilla - s / 2 - tam * 1.25, tam, color);
    }
  }

  private actualizarBotones(): void {
    const jugando = this.fase === 'respuesta';
    const quedan = this.pistasMax - this.pistas;
    this.bPista.activo = jugando && quedan > 0;
    this.bPista.ponerTexto(jugando && quedan > 0 ? `Pista · ${quedan}` : 'Pista');
    this.bPasar.activo = jugando && (this.ctx.practica || this.ctx.t - this.inicio >= ESPERA_PASAR);
    // Con la palabra ya resuelta (o revelada) no hay nada que barajar ni que borrar.
    this.bBarajar.activo = jugando;
    this.bBorrar.activo = jugando;
  }

  // ───────────────────────────── Ensayos ─────────────────────────────

  private nuevoEnsayo(): void {
    const p = this.p;
    const practica = this.ctx.practica;
    this.ensayo++;
    this.objetivo = practica
      ? PRACTICA[(this.ensayo - 1) % PRACTICA.length]!
      : elegirObjetivo(this.azar, p.letras, p.rareza, this.usadas);
    this.letras = normalizar(this.objetivo);
    this.n = Math.min(MAX_LETRAS, this.letras.length);
    this.usadas.add(claveDe(this.letras));
    const inicial = !practica && p.inicial;
    this.huecos = this.n - (inicial ? 1 : 0);
    this.colocadas = 0;
    this.pistas = 0;
    this.intentos = 0;
    this.ultima = false;
    this.guiando = false;
    this.estadoFila = 'normal';
    this.pistasMax = practica ? 1 : pistasMaximas(this.n, inicial);
    this.guia.clear();
    this.info.text = '';
    for (let i = 0; i < MAX_LETRAS; i++) {
      const f = this.fichas[i]!;
      this.ctx.anim.parar(f.caja);
      f.caja.visible = false;
      f.caja.rotation = 0;
      f.casilla = -1;
      f.hueco = -1;
      f.fija = false;
      this.enCasilla[i] = -1;
    }
    this.disponer();

    // La bandeja nunca enseña una palabra ya formada (ni la buscada ni otra válida).
    const prefijo = inicial ? this.letras.charAt(0) : '';
    const resto = inicial ? this.letras.slice(1) : this.letras;
    const orden = desordenar(this.azar, resto, (texto) => esProhibida(this.objetivo, prefijo + texto));
    const desfase = inicial ? 1 : 0;
    for (let h = 0; h < orden.length; h++) this.fichas[orden[h]! + desfase]!.hueco = h;
    if (inicial) {
      const primera = this.fichas[0]!;
      primera.fija = true;
      primera.casilla = 0;
      this.enCasilla[0] = 0;
      this.colocadas = 1;
    }

    this.ladoPintado = this.ladoFicha;
    for (let i = 0; i < this.n; i++) {
      const f = this.fichas[i]!;
      f.c = this.letras.charAt(i);
      f.letra.text = f.c.toLocaleUpperCase('es');
      this.pintarFicha(f, f.fija ? 'fija' : 'normal');
      const escala = this.escalaDe(f);
      f.caja.position.set(this.xDe(f), this.yDe(f));
      f.caja.scale.set(escala);
      f.caja.alpha = 1;
      f.caja.visible = true;
      if (!this.ctx.movimientoReducido) {
        // Las fichas entran una tras otra, creciendo con un pequeño rebote.
        const retardo = Math.max(0, f.hueco) * 0.03;
        f.caja.scale.set(escala * 0.5);
        f.caja.alpha = 0;
        this.animar(f.caja, { escala }, 0.24, { curva: rebote, retardo });
        this.animar(f.caja, { alpha: 1 }, 0.12, { retardo });
      }
    }
    this.pintarCasillas();

    this.fase = 'respuesta';
    this.inicio = this.ctx.t;
    this.gesto = this.ctx.t;
    if (practica) {
      this.barra.visible = false;
      this.ayuda.text =
        this.ensayo > 1
          ? 'Si te atascas: «Pista» coloca una letra y «Barajar» las mueve'
          : this.ctx.tactil
            ? 'Toca las letras en orden hasta formar una palabra'
            : 'Teclea las letras (o haz clic en ellas) hasta formar una palabra';
    } else {
      this.plazo = (p.plazo / 1000) * this.ctx.factorTiempo;
      this.fin = this.ctx.t + this.plazo;
      this.idLimite = this.despues(this.plazo, () => this.revelar('tiempo'));
      this.barra.visible = true;
      this.barra.poner(1);
    }
    this.actualizarBotones();
    this.ctx.sonido.efecto('aparece', { volumen: 0.6 });
  }

  /** Pone una ficha de la bandeja en la primera casilla libre. */
  private colocar(i: number): void {
    let k = -1;
    for (let c = 0; c < this.n; c++) {
      if (this.enCasilla[c] === -1) {
        k = c;
        break;
      }
    }
    if (k < 0) return;
    const f = this.fichas[i]!;
    this.enCasilla[k] = i;
    f.casilla = k;
    this.colocadas++;
    this.gesto = this.ctx.t;
    this.llevar(f);
    // Cada casilla suena un poco más aguda que la anterior: la palabra «sube» al formarse.
    this.ctx.sonido.tecla(k, this.xCasilla[k]);
    if (this.colocadas === this.n) this.comprobar();
  }

  /** Devuelve una ficha colocada a su hueco de la bandeja. */
  private devolver(i: number, conSonido: boolean): void {
    const f = this.fichas[i]!;
    if (f.casilla < 0 || f.fija) return;
    this.enCasilla[f.casilla] = -1;
    f.casilla = -1;
    this.colocadas--;
    this.gesto = this.ctx.t;
    this.llevar(f);
    if (conSonido) this.ctx.sonido.efecto('tic', { pan: this.ctx.sonido.pan(this.xDe(f)) });
    if (this.estadoFila === 'fallo') {
      this.estadoFila = 'normal';
      this.pintarCasillas();
    }
  }

  /** Toque sobre una ficha colocada: vuelve a la bandeja (las fijadas solo se menean). */
  private quitar(i: number): void {
    const f = this.fichas[i]!;
    if (!f.fija) {
      this.devolver(i, true);
      return;
    }
    this.ctx.sonido.efecto('tic', { volumen: 0.4 });
    if (this.ctx.movimientoReducido) return;
    f.caja.rotation = 0.12;
    this.animar(f.caja, { rot: 0 }, 0.35, { curva: elastica });
  }

  /** Retroceso: quita la última ficha colocada a mano. */
  private borrar(): void {
    for (let k = this.n - 1; k >= 0; k--) {
      const i = this.enCasilla[k]!;
      if (i >= 0 && !this.fichas[i]!.fija) {
        this.devolver(i, true);
        return;
      }
    }
  }

  /** Suprimir: devuelve a la bandeja todo lo colocado a mano. */
  private vaciar(): void {
    let alguna = false;
    for (let k = 0; k < this.n; k++) {
      const i = this.enCasilla[k]!;
      if (i >= 0 && !this.fichas[i]!.fija) {
        this.devolver(i, false);
        alguna = true;
      }
    }
    if (alguna) this.ctx.sonido.efecto('tic');
  }

  /** Reparte de otra manera las fichas que quedan en la bandeja. */
  private barajar(): void {
    const libres = this.libres;
    const huecos = this.huecosLibres;
    libres.length = 0;
    huecos.length = 0;
    for (let i = 0; i < this.n; i++) if (this.fichas[i]!.casilla < 0) libres.push(i);
    if (libres.length < 2) return;
    libres.sort((a, b) => this.fichas[a]!.hueco - this.fichas[b]!.hueco);
    let antes = '';
    for (const i of libres) {
      huecos.push(this.fichas[i]!.hueco);
      antes += this.fichas[i]!.c;
    }
    // Se insiste hasta que lo que se ve cambie (con letras repetidas puede salir lo mismo).
    for (let intento = 0; intento < 8; intento++) {
      this.azarFichas.barajar(libres);
      let ahora = '';
      for (const i of libres) ahora += this.fichas[i]!.c;
      if (ahora !== antes) break;
    }
    for (let k = 0; k < libres.length; k++) {
      const f = this.fichas[libres[k]!]!;
      f.hueco = huecos[k]!;
      this.llevar(f, k * 0.015);
    }
    this.gesto = this.ctx.t;
    this.ctx.sonido.efecto('girar', { volumen: 0.7 });
  }

  /**
   * Pista: fija en su sitio la primera letra que falte de la palabra buscada. Cuesta parte
   * de los puntos, y la palabra resuelta con pistas no hace subir el nivel.
   */
  private pista(): void {
    if (this.pistas >= this.pistasMax) return;
    let k = 0;
    while (k < this.n && this.enCasilla[k]! >= 0 && this.fichas[this.enCasilla[k]!]!.fija) k++;
    if (k >= this.n) return;
    const letra = this.letras.charAt(k);
    let i = this.enCasilla[k]!;
    if (i >= 0 && this.fichas[i]!.c !== letra) {
      // La casilla está ocupada por otra letra: esa ficha vuelve a la bandeja.
      this.devolver(i, false);
      i = -1;
    }
    if (i < 0) {
      // Una ficha con esa letra: mejor de la bandeja; si no queda, una colocada a mano en otra casilla.
      let colocada = -1;
      for (let j = 0; j < this.n; j++) {
        const f = this.fichas[j]!;
        if (f.c !== letra || f.fija) continue;
        if (f.casilla < 0) {
          if (i < 0 || f.hueco < this.fichas[i]!.hueco) i = j;
        } else if (colocada < 0) colocada = j;
      }
      if (i < 0) {
        if (colocada < 0) return;
        i = colocada;
        this.enCasilla[this.fichas[i]!.casilla] = -1;
        this.colocadas--;
      }
      this.enCasilla[k] = i;
      this.fichas[i]!.casilla = k;
      this.colocadas++;
    }
    const f = this.fichas[i]!;
    f.fija = true;
    this.pistas++;
    this.gesto = this.ctx.t;
    this.pintarFicha(f, 'fija');
    this.llevar(f);
    this.ctx.sonido.efecto('campana', { volumen: 0.5, pan: this.ctx.sonido.pan(this.xCasilla[k]!) });
    this.ctx.fx.anillo(this.xCasilla[k]!, this.yCasilla, this.ctx.color, this.ladoCasilla * 1.3, 0.4);
    if (this.estadoFila === 'fallo') this.estadoFila = 'normal';
    this.pintarCasillas();
    this.actualizarBotones();
    if (this.colocadas === this.n) this.comprobar();
  }

  /** Con todas las casillas llenas: ¿es la palabra buscada u otra palabra válida con esas letras? */
  private comprobar(): void {
    let intento = '';
    for (let k = 0; k < this.n; k++) intento += this.fichas[this.enCasilla[k]!]!.c;
    if (esSolucion(this.objetivo, intento)) this.resolver(intento);
    else this.intentoFallido();
  }

  /** No es una palabra: las fichas se quedan donde están para poder corregir solo lo que falla. */
  private intentoFallido(): void {
    this.intentos++;
    this.estadoFila = 'fallo';
    this.pintarCasillas();
    this.ctx.sonido.efecto('fallo', { volumen: 0.75 });
    this.ctx.fx.sacudir(0.35);
    if (!this.ctx.movimientoReducido) {
      for (let k = 0; k < this.n; k++) {
        const caja = this.fichas[this.enCasilla[k]!]!.caja;
        this.ctx.anim.parar(caja);
        caja.scale.set(this.ladoCasilla / this.ladoFicha);
        caja.position.set(this.xCasilla[k]! + 14, this.yCasilla);
        this.animar(caja, { x: this.xCasilla[k]! }, 0.4, { curva: elastica });
      }
    }
    if (this.ctx.practica) {
      this.ayuda.text = this.ctx.tactil
        ? 'Esa no es una palabra: toca una letra colocada para quitarla'
        : 'Esa no es una palabra: borra con Retroceso y prueba otro orden';
    }
    this.despues(0.6, () => {
      if (this.fase === 'respuesta' && this.estadoFila === 'fallo') {
        this.estadoFila = 'normal';
        this.pintarCasillas();
      }
    });
  }

  private resolver(intento: string): void {
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.barra.visible = false;
    this.guia.clear();
    const practica = this.ctx.practica;
    const tiempo = this.ctx.t - this.inicio;
    const velocidad = practica ? 0.5 : limitar(1 - tiempo / this.plazo, 0, 1);
    if (!practica) {
      this.resueltas++;
      this.sumaTiempo += tiempo;
      this.sumaVelocidad += velocidad;
      if (this.pistas === 0 && this.intentos === 0) this.limpias++;
      if (this.pistas === 0 && this.n > this.letrasMax) this.letrasMax = this.n;
    }

    this.estadoFila = 'acierto';
    this.pintarCasillas();
    const reducido = this.ctx.movimientoReducido;
    for (let k = 0; k < this.n; k++) {
      const f = this.fichas[this.enCasilla[k]!]!;
      this.pintarFicha(f, 'acierto');
      if (reducido) continue;
      // Las fichas saltan una tras otra, como una ola.
      const caja = f.caja;
      const y = this.yCasilla;
      this.animar(caja, { y: y - 20 }, 0.09, {
        retardo: 0.12 + k * 0.035,
        alTerminar: () => this.animar(caja, { y }, 0.26, { curva: rebote }),
      });
    }

    // La palabra, bien escrita. Si se ha formado otra palabra válida, se dice cuál se buscaba.
    if (intento === this.letras) this.info.text = `«${this.objetivo}»`;
    else {
      const propia = esVetada(intento) ? null : formaEscrita(intento);
      this.info.text = propia
        ? `«${propia}» también vale. Buscábamos «${this.objetivo}»`
        : `También vale. Buscábamos «${this.objetivo}»`;
    }
    this.info.style.fill = TINTA;
    if (practica) this.ayuda.text = '';

    // Puntos: más por las palabras largas y por la rapidez; menos con pistas e intentos fallidos.
    const peso = Math.max(
      0.3,
      pesoDePalabra(this.n) * (1 + 0.5 * velocidad) * Math.pow(0.65, this.pistas) * Math.pow(0.85, this.intentos),
    );
    this.marcador.acierto({
      peso,
      x: this.ctx.ancho / 2,
      y: this.yCasilla - this.ladoCasilla * 0.55,
      // Con pistas, la palabra cuenta pero no hace subir el nivel.
      fijo: this.pistas > 0,
    });
    this.actualizarBotones();
    this.ctx.seguir(intento === this.letras ? 1.2 : 2, () => this.nuevoEnsayo());
  }

  /** Se acabó el plazo (o el jugador ha pasado): se enseña la palabra y cuenta como omisión. */
  private revelar(motivo: 'tiempo' | 'pasada'): void {
    if (this.fase !== 'respuesta') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.barra.visible = false;
    this.guia.clear();
    this.estadoFila = 'revelada';
    // La ficha i lleva la letra i de la palabra: cada una va a su casilla.
    for (let i = 0; i < this.n; i++) {
      const f = this.fichas[i]!;
      f.casilla = i;
      this.enCasilla[i] = i;
      this.pintarFicha(f, 'revelada');
      this.llevar(f, i * 0.03);
    }
    this.colocadas = this.n;
    this.pintarCasillas();
    this.info.text = motivo === 'tiempo' ? `Se acabó el plazo: era «${this.objetivo}»` : `Era «${this.objetivo}»`;
    this.info.style.fill = AVISO;
    if (this.ctx.practica) this.ayuda.text = '';
    this.marcador.fallo({ tipo: 'omision', x: this.ctx.ancho / 2, y: this.yCasilla });
    this.actualizarBotones();
    this.ctx.seguir(2, () => this.nuevoEnsayo());
  }

  override update(): void {
    if (this.fase !== 'respuesta') return;
    const t = this.ctx.t;
    if (!this.bPasar.activo && (this.ctx.practica || t - this.inicio >= ESPERA_PASAR)) this.bPasar.activo = true;
    if (this.ctx.practica) {
      this.guiar(t);
      return;
    }
    if (this.ctx.agotado && !this.ultima) {
      // El reloj de la partida se ha agotado: se deja terminar esta palabra, con un tope.
      this.ultima = true;
      this.ctx.indicacion('Última palabra');
      if (this.fin - t > PRORROGA) {
        this.ctx.cancelar(this.idLimite);
        this.fin = t + PRORROGA;
        this.idLimite = this.despues(PRORROGA, () => this.revelar('tiempo'));
      }
    }
    this.barra.poner((this.fin - t) / this.plazo);
  }

  /** Práctica: si el jugador se queda parado, un halo señala la ficha que toca mover. */
  private guiar(t: number): void {
    if (t - this.gesto < ESPERA_GUIA) {
      if (this.guiando) {
        this.guia.clear();
        this.guiando = false;
      }
      return;
    }
    this.guiando = true;
    // Primero, una ficha mal colocada (hay que quitarla); si no hay, la que pide la primera casilla libre.
    let i = -1;
    let libre = -1;
    for (let k = 0; k < this.n; k++) {
      const en = this.enCasilla[k]!;
      if (en === -1) {
        if (libre < 0) libre = k;
      } else if (this.fichas[en]!.c !== this.letras.charAt(k)) {
        i = en;
        break;
      }
    }
    if (i < 0 && libre >= 0) {
      const letra = this.letras.charAt(libre);
      for (let j = 0; j < this.n; j++) {
        const f = this.fichas[j]!;
        if (f.casilla < 0 && f.c === letra && (i < 0 || f.hueco < this.fichas[i]!.hueco)) i = j;
      }
    }
    this.guia.clear();
    if (i < 0) return;
    const f = this.fichas[i]!;
    const pulso = 0.5 + 0.5 * Math.sin(t * 5);
    const lado = (f.casilla >= 0 ? this.ladoCasilla : this.ladoFicha) + 22 + 10 * pulso;
    this.guia
      .roundRect(this.xDe(f) - lado / 2, this.yDe(f) - lado / 2, lado, lado, lado * 0.24)
      .stroke({ width: 5, color: this.ctx.color, alpha: 0.35 + 0.5 * pulso });
  }

  // ───────────────────────────── Entrada ─────────────────────────────

  /** Lo que hay escrito ahora mismo en las casillas («_» en las vacías). Para depurar y para las pruebas automáticas. */
  get escrito(): string {
    let texto = '';
    for (let k = 0; k < this.n; k++) {
      const i = this.enCasilla[k]!;
      texto += i >= 0 ? this.fichas[i]!.c : '_';
    }
    return texto;
  }

  /** Ficha que hay bajo un punto del tablero (o −1). Cuenta dónde está, no dónde se está pintando. */
  private fichaEn(x: number, y: number): number {
    let mejor = -1;
    let distancia = Infinity;
    for (let i = 0; i < this.n; i++) {
      const f = this.fichas[i]!;
      const colocada = f.casilla >= 0;
      const medio = (colocada ? this.pasoCasilla : this.pasoFicha) / 2 + 2;
      const dx = Math.abs(x - this.xDe(f));
      const dy = Math.abs(y - this.yDe(f));
      // Las casillas pueden ser estrechas en el móvil: se deja más margen por arriba y por abajo.
      if (dx > medio || dy > medio + (colocada ? 26 : 0)) continue;
      if (dx + dy < distancia) {
        distancia = dx + dy;
        mejor = i;
      }
    }
    return mejor;
  }

  /** Tecla de letra: coloca la primera ficha de la bandeja (de izquierda a derecha) que la lleve. */
  private teclear(letra: string): void {
    let i = -1;
    for (let j = 0; j < this.n; j++) {
      const f = this.fichas[j]!;
      if (f.casilla < 0 && f.c === letra && (i < 0 || f.hueco < this.fichas[i]!.hueco)) i = j;
    }
    if (i >= 0) this.colocar(i);
    else this.ctx.sonido.efecto('tic', { volumen: 0.3 });
  }

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    if (this.fase !== 'respuesta') return;
    const zona = e.zona;
    if (zona === 'pista') this.pista();
    else if (zona === 'barajar') this.barajar();
    else if (zona === 'borrar') this.borrar();
    else if (zona === 'pasar') this.revelar('pasada');
    else if (e.tipo === 'abajo') {
      const i = this.fichaEn(e.x, e.y);
      if (i < 0) return;
      if (this.fichas[i]!.casilla >= 0) this.quitar(i);
      else this.colocar(i);
    } else if (e.codigo === 'Enter' || e.codigo === 'NumpadEnter') {
      // Lo normal es que se compruebe solo al colocar la última letra; Intro lo repite.
      if (this.colocadas === this.n) this.comprobar();
    } else if (e.codigo === 'Delete') this.vaciar();
    else if (e.caracter !== '' && !e.repetida) {
      const letra = normalizar(e.caracter);
      if (esLetra(letra)) this.teclear(letra);
    }
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (this.ctx.t > 5) extra.porMinuto = (this.resueltas / this.ctx.t) * 60;
    if (this.letrasMax > 0) extra.letrasMax = this.letrasMax;
    if (this.resueltas === 0) return { extra };
    extra.segundosPalabra = this.sumaTiempo / this.resueltas;
    extra.aLaPrimera = this.limpias / this.resueltas;
    // La velocidad (para las estrellas) es cuánto plazo sobra de media al resolver.
    return { extra, velocidad: this.sumaVelocidad / this.resueltas };
  }
}
