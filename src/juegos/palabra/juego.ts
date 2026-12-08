/**
 * Palabra exacta: lógica y escena. Ver `definicion.ts` para la tarea y la curva de
 * dificultad, y `banco.ts` para las preguntas y su reparto.
 */
import type { Container, Graphics, Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { rejilla, type Rect } from '../../motor/disposicion';
import { dibujarMarca } from '../../motor/figuras';
import type { BarraTiempo, Boton } from '../../motor/kit';
import { ACIERTO, AVISO, BORDE, FALLO, PANEL, PANEL_CLARO, TENUE, TINTA, mezclarColor } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { limitar } from '../../nucleo/estadistica';
import { BANCO, Baraja, MEMORIA_SESION, completarFrase, fraseConHueco, type Ronda } from './banco';
import { pesoDeTramo, plazoDe, type ParamsPalabra, type TipoPregunta } from './definicion';

const OPCIONES = 4;
const ANCHO_BARRA = 600;
const BORDE_TABLERO = 36;

/** Rótulo de cada tipo de pregunta: dice siempre, con palabras, qué se pide. */
const ROTULOS: Record<TipoPregunta, string> = {
  def: '¿QUÉ PALABRA ES?',
  hueco: 'COMPLETA LA FRASE',
  sin: 'SIGNIFICA LO MISMO QUE',
  ant: 'LO CONTRARIO DE',
};

/** Tamaños de letra (unidades del tablero): de partida y mínimo al que se encogen. */
const TAM_FRASE = 56;
const TAM_FRASE_MIN = 34;
const TAM_PALABRA = 112;
const TAM_PALABRA_MIN = 54;
const TAM_OPCION = 50;
const TAM_OPCION_MIN = 26;
const TAM_NOTA = 34;

const ALTO_PASTILLA = 58;
/**
 * Franja entre la tarjeta y las opciones: ahí se enseña la nota de matiz (o la pista de la
 * práctica) y por ahí suben los puntos de cada acierto.
 */
const ALTO_NOTA = 104;

/**
 * Segundos que se ve la solución antes de pasar a la pregunta siguiente: lo justo tras un
 * acierto y algo más tras un fallo, sobre todo si hay una nota que leer.
 */
const PAUSA_ACIERTO = 0.75;
const PAUSA_FALLO = 2;
const PAUSA_NOTA_BREVE = 2.4;
const PAUSA_CON_NOTA = 3.2;

/**
 * Las preguntas vistas hace poco se recuerdan también de un día para otro, para que tarden
 * semanas en repetirse. Es solo una ayuda (no forma parte del progreso): se guarda aparte,
 * en el almacenamiento local, y si no está disponible el juego funciona igual.
 */
const CLAVE_VISTAS = 'neura.palabra.vistas';
let vistasCargadas = false;

function cargarVistas(): void {
  if (vistasCargadas) return;
  vistasCargadas = true;
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(CLAVE_VISTAS) ?? '[]');
    if (Array.isArray(guardado)) MEMORIA_SESION.importar(guardado, BANCO.length);
  } catch {
    // Sin almacenamiento local o con un valor ilegible: se empieza sin memoria.
  }
}

function guardarVistas(): void {
  try {
    localStorage.setItem(CLAVE_VISTAS, JSON.stringify(MEMORIA_SESION.exportar()));
  } catch {
    // No se puede guardar: no pasa nada.
  }
}

/** Cambia el tamaño de un texto manteniendo proporcional su interlineado. */
function ponerTam(t: Text, tam: number): void {
  const estilo = t.style;
  if (estilo.fontSize === tam) return;
  estilo.fontSize = tam;
  estilo.lineHeight = Math.round(tam * 1.25);
}

export default class PalabraExacta extends JuegoBase<ParamsPalabra> {
  private gCarta!: Graphics;
  private contenido!: Container;
  private gPastilla!: Graphics;
  private rotulo!: Text;
  private enunciado!: Text;
  private nota!: Text;
  private barra!: BarraTiempo;
  private botones: Boton[] = [];
  private etiquetas: Text[] = [];
  private marcas: Graphics[] = [];
  /** Marca fija de cada opción una vez respondida la pregunta: 0 nada, 1 ✓, 2 ✗. */
  private estadoMarca: number[] = [0, 0, 0, 0];

  private rCarta: Rect = { x: 0, y: 0, w: 100, h: 100 };
  private xPuntos = 0;
  private yPuntos = 0;

  private baraja!: Baraja;
  private fase: 'espera' | 'respuesta' | 'resuelto' = 'espera';
  private ronda: Ronda | null = null;
  private limite = 0;
  private finPlazo = 0;
  private idLimite = 0;
  private idPista = 0;

  private sumaTR = 0;
  private cuentaTR = 0;
  private aciertos = 0;
  private sumaTramo = 0;
  private tramoMax = 0;

  init(): void {
    // Los retos llevan semilla fija y deben ser idénticos para todo el mundo: sin memoria de
    // lo visto. En el resto de partidas se procura no repetir preguntas recientes.
    cargarVistas();
    this.baraja = new Baraja(this.azar, this.ctx.modo === 'reto' ? null : MEMORIA_SESION);

    this.gCarta = this.grafico();
    this.contenido = this.contenedor();
    this.gPastilla = this.grafico(this.contenido);
    this.rotulo = this.texto('', { tam: 30, peso: '700', espaciado: 2 }, this.contenido);
    this.enunciado = this.texto('', { tam: TAM_FRASE, peso: '600', anchoMax: 800 }, this.contenido);
    this.nota = this.texto('', { tam: TAM_NOTA, peso: '500', color: TENUE, anchoMax: 800 }, this.contenido);
    this.contenido.alpha = 0;

    for (let i = 0; i < OPCIONES; i++) {
      const numero = String(i + 1);
      const boton = this.boton({
        id: `opcion${i}`,
        teclas: [`Digit${numero}`, `Numpad${numero}`],
        atajo: numero,
        ancho: 100,
        alto: 100,
        color: this.ctx.color,
      });
      boton.activo = false;
      boton.visible = false;
      // La palabra y la marca fija de ✓/✗ cuelgan del botón: se mueven y se encogen con él.
      const etiqueta = this.ctx.ui.texto('', { tam: TAM_OPCION, peso: '600' });
      etiqueta.alpha = 0;
      boton.addChild(etiqueta);
      this.botones.push(boton);
      this.etiquetas.push(etiqueta);
      this.marcas.push(this.grafico(boton));
    }

    this.barra = this.ctx.ui.barraTiempo(ANCHO_BARRA, this.ctx.color);
    this.barra.visible = false;
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  // ───────────────────────────── Maquetación ─────────────────────────────

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const b = BORDE_TABLERO;
    const anchoUtil = ancho - 2 * b;

    // Opciones, abajo: cuatro filas en vertical (o si dos columnas quedarían estrechas para
    // las palabras largas) y, si hay sitio, una rejilla de 2 × 2.
    const hueco = 18;
    const anchoOpciones = Math.min(anchoUtil, vertical ? 1000 : 1240);
    const dosColumnas = !vertical && (anchoOpciones - hueco) / 2 >= 520;
    const columnas = dosColumnas ? 2 : 1;
    const filas = OPCIONES / columnas;
    const altoBoton = limitar(
      (alto * (dosColumnas ? 0.34 : 0.42) - (filas - 1) * hueco) / filas,
      104,
      dosColumnas ? 160 : 168,
    );
    const altoOpciones = filas * altoBoton + (filas - 1) * hueco;
    const yOpciones = alto - b - altoOpciones;
    const celdas = rejilla({ x: (ancho - anchoOpciones) / 2, y: yOpciones, w: anchoOpciones, h: altoOpciones }, columnas, filas, hueco);
    for (let i = 0; i < OPCIONES; i++) {
      const c = celdas[i]!;
      this.botones[i]!.colocar(c.x + c.w / 2, c.y + c.h / 2, c.w, c.h);
    }

    // Encima de las opciones, la tarjeta de la pregunta con su barra de tiempo. En pantallas
    // muy altas la tarjeta no se estira del todo: queda centrada en el espacio libre.
    const anchoCarta = Math.min(anchoUtil, 1320);
    const yCarta = b + 40;
    const altoLibre = Math.max(200, yOpciones - ALTO_NOTA - yCarta);
    const altoCarta = Math.min(altoLibre, vertical ? 640 : 520);
    this.rCarta = {
      x: (ancho - anchoCarta) / 2,
      y: yCarta + (altoLibre - altoCarta) / 2,
      w: anchoCarta,
      h: altoCarta,
    };
    this.barra.position.set(ancho / 2, this.rCarta.y - 30);
    this.barra.scale.x = Math.min(anchoCarta - 60, 900) / ANCHO_BARRA;
    // Los puntos ganados salen justo encima de las opciones y suben hacia la tarjeta.
    this.xPuntos = ancho / 2;
    this.yPuntos = yOpciones - 20;

    this.pintarCarta();
    this.colocarContenido();
    this.ajustarOpciones();
    this.pintarMarcas();
  }

  override resize(): void {
    this.disponer();
  }

  /**
   * Coloca el rótulo y el enunciado dentro de la tarjeta (el enunciado, centrado en lo que
   * queda bajo el rótulo y ajustado de tamaño) y la nota, justo debajo de ella.
   */
  private colocarContenido(): void {
    const r = this.rCarta;
    const cx = r.x + r.w / 2;
    const anchoTexto = Math.max(200, r.w - 120);
    const arriba = r.y + 30 + ALTO_PASTILLA + 18;
    const abajo = r.y + r.h - 34;
    this.enunciado.position.set(cx, (arriba + abajo) / 2);
    this.nota.position.set(cx, r.y + r.h + ALTO_NOTA / 2);
    this.nota.style.wordWrapWidth = Math.max(200, r.w - 60);
    this.ajustarEnunciado(anchoTexto, Math.max(60, abajo - arriba));
    this.pintarPastilla();
  }

  /**
   * Encoge el enunciado hasta que quepa. Las frases se parten en líneas; la palabra suelta
   * de sinónimos y antónimos va en grande y en una sola línea.
   */
  private ajustarEnunciado(anchoMax: number, altoMax: number): void {
    const tipo = this.ronda?.pregunta.tipo ?? 'def';
    const suelta = tipo === 'sin' || tipo === 'ant';
    const t = this.enunciado;
    const estilo = t.style;
    estilo.wordWrap = !suelta;
    estilo.wordWrapWidth = anchoMax;
    estilo.fontWeight = suelta ? '800' : '600';
    estilo.letterSpacing = suelta ? 3 : 0;
    const minimo = suelta ? TAM_PALABRA_MIN : TAM_FRASE_MIN;
    let tam = suelta ? Math.min(TAM_PALABRA, altoMax * 0.7) : TAM_FRASE;
    for (;;) {
      ponerTam(t, Math.round(tam));
      if (tam <= minimo || (t.width <= anchoMax && t.height <= altoMax)) break;
      tam -= suelta ? 6 : 2;
    }
  }

  /** Lado de la marca ✓/✗ de un botón (la misma medida que usa el kit para la suya). */
  private ladoMarca(boton: Boton): number {
    return Math.min(boton.alto * 0.2, 26);
  }

  /** Las cuatro palabras, con el mismo tamaño: el que necesite la más larga para caber. */
  private ajustarOpciones(): void {
    const boton = this.botones[0]!;
    // A los lados quedan libres la esquina de la marca y la del atajo de teclado.
    const anchoMax = Math.max(120, boton.ancho - 2 * (this.ladoMarca(boton) * 2.6 + 12));
    const base = Math.round(Math.min(TAM_OPCION, boton.alto * 0.36));
    let ancho = 0;
    for (const etiqueta of this.etiquetas) {
      ponerTam(etiqueta, base);
      if (etiqueta.text !== '' && etiqueta.width > ancho) ancho = etiqueta.width;
    }
    if (ancho <= anchoMax) return;
    const tam = Math.max(TAM_OPCION_MIN, Math.floor((base * anchoMax) / ancho));
    for (const etiqueta of this.etiquetas) ponerTam(etiqueta, tam);
  }

  // ───────────────────────────── Dibujo ─────────────────────────────

  private pintarCarta(): void {
    const r = this.rCarta;
    const g = this.gCarta;
    const radio = Math.min(38, r.h * 0.12);
    const antonimo = this.fase !== 'espera' && this.ronda?.pregunta.tipo === 'ant';
    g.clear();
    g.roundRect(r.x, r.y, r.w, r.h, radio).fill({ color: PANEL, alpha: 0.9 });
    g.roundRect(r.x, r.y, r.w, r.h, radio).stroke({
      width: 2.5,
      color: antonimo ? mezclarColor(BORDE, AVISO, 0.55) : BORDE,
    });
    // Filo de luz en el borde superior, como en los botones.
    g.moveTo(r.x + radio, r.y + 2)
      .lineTo(r.x + r.w - radio, r.y + 2)
      .stroke({ width: 2, color: 0xffffff, alpha: 0.06 });
  }

  /**
   * Pastilla con el icono y el nombre del tipo de pregunta. El antónimo, que pide justo lo
   * contrario que las demás, va además en otro color y con el signo «≠» (y la tarjeta, con
   * el borde de ese color): nunca se distingue solo por el color.
   */
  private pintarPastilla(): void {
    const tipo = this.ronda?.pregunta.tipo ?? 'def';
    const r = this.rCarta;
    const g = this.gPastilla;
    const color = tipo === 'ant' ? AVISO : this.ctx.color;
    const y = r.y + 30 + ALTO_PASTILLA / 2;
    const icono = 40;
    const separacion = 14;
    const margen = 26;
    const anchoRotulo = this.rotulo.width;
    const w = margen + icono + separacion + anchoRotulo + margen;
    const x0 = r.x + r.w / 2 - w / 2;
    g.clear();
    if (!this.ronda) return;
    g.roundRect(x0, y - ALTO_PASTILLA / 2, w, ALTO_PASTILLA, ALTO_PASTILLA / 2).fill({ color: PANEL_CLARO, alpha: 0.96 });
    g.roundRect(x0, y - ALTO_PASTILLA / 2, w, ALTO_PASTILLA, ALTO_PASTILLA / 2).stroke({ width: 2.5, color, alpha: 0.9 });
    this.rotulo.position.set(x0 + margen + icono + separacion + anchoRotulo / 2, y);
    this.rotulo.style.fill = tipo === 'ant' ? AVISO : TINTA;

    // Icono, centrado en (ix, y).
    const ix = x0 + margen + icono / 2;
    const trazo = { width: 4, color, cap: 'round' as const };
    if (tipo === 'def') {
      // Tres renglones: una definición.
      g.moveTo(ix - 15, y - 10).lineTo(ix + 15, y - 10);
      g.moveTo(ix - 15, y).lineTo(ix + 15, y);
      g.moveTo(ix - 15, y + 10).lineTo(ix + 3, y + 10);
      g.stroke(trazo);
    } else if (tipo === 'hueco') {
      // Un renglón con un hueco en medio.
      g.moveTo(ix - 18, y - 2).lineTo(ix - 9, y - 2);
      g.moveTo(ix + 9, y - 2).lineTo(ix + 18, y - 2);
      g.stroke(trazo);
      g.moveTo(ix - 5, y + 9).lineTo(ix + 5, y + 9).stroke({ width: 4, color: TINTA, cap: 'round' });
    } else {
      // «=» para el sinónimo y «≠» para el antónimo.
      g.moveTo(ix - 12, y - 6).lineTo(ix + 12, y - 6);
      g.moveTo(ix - 12, y + 6).lineTo(ix + 12, y + 6);
      if (tipo === 'ant') g.moveTo(ix - 7, y + 14).lineTo(ix + 7, y - 14);
      g.stroke(trazo);
    }
  }

  /** Marcas fijas de ✓/✗ (las del kit se desvanecen enseguida; estas duran lo que la solución). */
  private pintarMarcas(): void {
    for (let i = 0; i < OPCIONES; i++) {
      const g = this.marcas[i]!;
      const estado = this.estadoMarca[i]!;
      g.clear();
      if (estado === 0) continue;
      const boton = this.botones[i]!;
      const lado = this.ladoMarca(boton);
      dibujarMarca(
        g,
        estado === 1 ? 'bien' : 'mal',
        -boton.ancho / 2 + lado * 1.6,
        -boton.alto / 2 + lado * 1.6,
        lado,
        estado === 1 ? ACIERTO : FALLO,
      );
    }
  }

  /**
   * Enseña (o esconde) el contenido de la tarjeta y las palabras de los botones. Al entrar,
   * la pregunta sube unas unidades mientras aparece; con «reducir movimiento», cambia sin más.
   */
  private mostrar(visible: boolean): void {
    const alfa = visible ? 1 : 0;
    const dur = visible ? 0.2 : 0.14;
    const quieto = this.ctx.movimientoReducido;
    const anim = this.ctx.anim;
    anim.parar(this.contenido);
    if (quieto) {
      this.contenido.alpha = alfa;
      this.contenido.y = 0;
    } else if (visible) {
      this.contenido.y = 14;
      this.animar(this.contenido, { alpha: 1, y: 0 }, dur);
    } else {
      this.animar(this.contenido, { alpha: 0 }, dur);
    }
    for (const etiqueta of this.etiquetas) {
      anim.parar(etiqueta);
      if (quieto) etiqueta.alpha = alfa;
      else this.animar(etiqueta, { alpha: alfa }, dur);
    }
  }

  /** Lo que se cuenta al fallar: el matiz de la pregunta o, al menos, la pareja correcta. */
  private notaDe(ronda: Ronda, agotada: boolean): string {
    const q = ronda.pregunta;
    if (q.nota) return q.nota;
    const palabra = q.enunciado.charAt(0).toLocaleUpperCase('es') + q.enunciado.slice(1);
    if (q.tipo === 'sin') return `«${palabra}» significa lo mismo que «${q.correcta}».`;
    if (q.tipo === 'ant') return `«${palabra}» es lo contrario de «${q.correcta}».`;
    return agotada ? 'Se acabó el tiempo' : '';
  }

  // ───────────────────────────── Preguntas ─────────────────────────────

  private nuevoEnsayo(): void {
    // Si el reloj se agotó durante la pausa entre preguntas, no se empieza otra.
    if (this.ctx.agotado) {
      this.ctx.terminar();
      return;
    }
    const practica = this.ctx.practica;
    // Práctica: primero una definición sencilla y después una frase con hueco.
    const ronda = practica
      ? this.baraja.siguiente(this.p, { tramo: 1, tipo: this.marcador.aciertos === 0 ? 'def' : 'hueco' })
      : this.baraja.siguiente(this.p);
    const q = ronda.pregunta;
    this.ronda = ronda;
    this.fase = 'respuesta';

    this.estadoMarca.fill(0);
    this.rotulo.text = ROTULOS[q.tipo];
    this.enunciado.text =
      q.tipo === 'hueco' ? fraseConHueco(q.enunciado) : q.tipo === 'def' ? q.enunciado : q.enunciado.toLocaleUpperCase('es');
    this.nota.text = !practica
      ? ''
      : q.tipo === 'hueco'
        ? 'Elige la palabra que mejor completa la frase'
        : 'Lee la definición y elige la palabra que significa justo eso';
    for (let i = 0; i < OPCIONES; i++) {
      const boton = this.botones[i]!;
      this.etiquetas[i]!.text = ronda.opciones[i]!;
      boton.visible = true;
      boton.activo = true;
      boton.resaltar(false);
    }
    this.pintarCarta();
    this.colocarContenido();
    this.ajustarOpciones();
    this.pintarMarcas();
    this.mostrar(true);
    this.ctx.marcarEstimulo();

    // El plazo depende de lo que haya que leer; la palabra suelta da menos tiempo.
    const letras = q.tipo === 'def' || q.tipo === 'hueco' ? q.enunciado.length : 0;
    this.limite = plazoDe(this.p.limite, letras) * this.ctx.factorTiempo;
    this.finPlazo = this.ctx.t + this.limite / 1000;
    this.barra.visible = !practica;
    this.barra.poner(1);
    if (practica) {
      // Sin plazo; si tarda, se señala la palabra exacta.
      this.idPista = this.despues(7, () => this.botones[ronda.correcta]!.resaltar(true));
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

  /** Cierra la pregunta: `elegida` −1 = se agotó el plazo. */
  private resolver(elegida: number, tr: number | null): void {
    const ronda = this.ronda;
    if (this.fase !== 'respuesta' || !ronda) return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.ctx.cancelar(this.idPista);
    this.barra.visible = false;

    const q = ronda.pregunta;
    const correcta = this.botones[ronda.correcta]!;
    // Quedan a la vista la palabra exacta y la elegida; las otras se atenúan.
    for (let i = 0; i < OPCIONES; i++) {
      this.botones[i]!.activo = i === ronda.correcta || i === elegida;
      this.botones[i]!.resaltar(false);
    }
    this.estadoMarca[ronda.correcta] = 1;

    let pausa = PAUSA_ACIERTO;
    if (elegida === ronda.correcta) {
      correcta.marcar('acierto');
      if (tr !== null && !this.marcador.trInvalido) {
        this.sumaTR += tr;
        this.cuentaTR++;
      }
      this.aciertos++;
      this.sumaTramo += q.tramo;
      if (q.tramo > this.tramoMax) this.tramoMax = q.tramo;
      // Sin posición vertical: el sonido sale por su lado, pero las partículas y los puntos
      // los pone el juego donde no tapan ninguna palabra.
      const puntos = this.marcador.acierto({
        tr: tr ?? undefined,
        limite: this.limite,
        peso: pesoDeTramo(q.tramo),
        x: correcta.position.x,
      });
      const lado = this.ladoMarca(correcta);
      this.ctx.fx.particulas(
        correcta.position.x - correcta.ancho / 2 + lado * 1.6,
        correcta.position.y - correcta.alto / 2 + lado * 1.6,
        this.ctx.color,
        8 + Math.min(this.marcador.racha, 12),
      );
      if (puntos > 0) this.ctx.fx.texto(this.xPuntos, this.yPuntos, `+${puntos}`);
    } else {
      if (elegida >= 0) {
        this.botones[elegida]!.marcar('fallo');
        this.estadoMarca[elegida] = 2;
        this.marcador.fallo({ x: this.botones[elegida]!.position.x });
      } else {
        this.marcador.fallo({ tipo: 'omision' });
      }
      // Se señala la palabra exacta y, debajo de la tarjeta, se explica el matiz (si la
      // pregunta trae nota) o se recuerda la pareja de sinónimos o antónimos.
      correcta.resaltar(true);
      const nota = this.notaDe(ronda, elegida < 0);
      if (nota !== '' || !this.ctx.practica) this.nota.text = nota;
      pausa = q.nota ? PAUSA_CON_NOTA : nota !== '' ? PAUSA_NOTA_BREVE : PAUSA_FALLO;
    }
    this.pintarMarcas();

    // La frase queda completa, con la palabra exacta en su sitio.
    if (q.tipo === 'hueco') {
      this.enunciado.text = completarFrase(q.enunciado, q.correcta);
      this.colocarContenido();
    }
    // Con el reloj ya agotado no se alarga la despedida.
    if (this.ctx.agotado) pausa = Math.min(pausa, 1.2);

    this.despues(pausa, () => {
      correcta.resaltar(false);
      this.mostrar(false);
      this.fase = 'espera';
      this.ctx.seguir(0.22, () => this.nuevoEnsayo());
    });
  }

  override getResult(): ResultadoJuego {
    if (this.ctx.modo !== 'reto') guardarVistas();
    const extra: Record<string, number> = {};
    if (this.cuentaTR >= 2) extra.trMedio = this.sumaTR / this.cuentaTR;
    if (this.aciertos >= 3) extra.tramoMedio = this.sumaTramo / this.aciertos;
    if (this.tramoMax > 0) extra.tramoMax = this.tramoMax;
    return { extra };
  }
}
