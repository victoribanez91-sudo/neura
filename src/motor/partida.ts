/**
 * Controlador de una partida. Es el «motor común» de los 24 juegos:
 *
 *   instrucciones → práctica guiada → cuenta atrás → JUGANDO ⇄ pausa → final → resultado
 *
 * Bucle (un `requestAnimationFrame` propio, con tiempo delta, válido para 60, 120 o 144 Hz):
 *   1. entradas pendientes, en orden y con su marca de tiempo original;
 *   2. temporizadores y lógica del juego (`update`);
 *   3. animaciones, efectos y `render` del juego;
 *   4. pintado; el instante de inicio de un estímulo es el de este fotograma.
 *
 * Rigor de medición:
 *  - El inicio de un estímulo visual es el instante en que se presenta el fotograma que lo
 *    pinta (marca del fotograma + un periodo de refresco), no cuando el código decide mostrarlo.
 *  - Las respuestas llevan la marca de tiempo del evento del sistema.
 *  - Los estímulos sonoros se programan en el reloj de audio y su instante real de salida
 *    (con la latencia compensada) lo da el motor de audio.
 *  - Si hay una pausa durante un ensayo, su tiempo de reacción se descarta.
 */
import { Container } from 'pixi.js';
import { tonoDeTecla } from '../audio/efectos';
import { audio } from '../audio/motor';
import { sonidoDeJuego, type SonidoElegido } from '../audio/seleccion';
import type { Ajustes, InfoDispositivo, ProgresoJuego } from '../datos/esquema';
import { INFO_AREA } from '../nucleo/areas';
import { Azar } from '../nucleo/azar';
import { limitar } from '../nucleo/estadistica';
import { NIVEL_DE_DIFICULTAD, NIVEL_MAX, NIVEL_MIN, type ModoJuego, type Variante } from '../nucleo/tipos';
import { Animador } from './animacion';
import { Efectos } from './efectos';
import { CapturaEntrada } from './entrada';
import { Escenario, type Texturas } from './escenario';
import { Kit } from './kit';
import { Marcador, type OyenteMarcador } from './marcador';
import { FALLO } from './paleta';
import { construirRegistro } from './registro';
import { Temporizadores } from './reloj';
import type {
  Contexto,
  Entrada,
  Fase,
  GameDefinition,
  Juego,
  ModuloJuego,
  OpcionesPartida,
  ResultadoPartida,
  SonidoJuego,
} from './tipos';
import { VistaPartida } from './vista';

export interface ConfigPartida<P> {
  definicion: GameDefinition<P>;
  opciones: OpcionesPartida;
  ajustes: Ajustes;
  progreso: ProgresoJuego | undefined;
  dispositivo: InfoDispositivo;
  version: string;
  /** «Reducir movimiento», ya resuelto entre el ajuste de la app y el del sistema. */
  movimientoReducido: boolean;
  /** El dispositivo es sobre todo táctil. */
  tactil: boolean;
  alTerminar(r: ResultadoPartida): void;
  alSalir(): void;
  alVerTutorial(): void;
}

/** Segundos por número de la cuenta atrás (al empezar y al volver de una pausa). */
const PASO_CUENTA = 0.72;
const PASO_CUENTA_PAUSA = 0.5;
/** Segundos que se ve el tablero congelado al terminar. */
const PAUSA_FINAL = 1.5;
/** Tope de la práctica guiada si no se consiguen los aciertos. */
const MAX_PRACTICA = 75;
/** Margen para terminar el ensayo en curso cuando se agota el reloj. */
const GRACIA_FINAL = 25;

class ContextoPartida<P> implements Contexto<P> {
  ancho = 1000;
  alto = 1000;
  cx = 500;
  cy = 500;
  vertical = false;
  params: P;
  nivel: number;
  t = 0;
  ahora = 0;
  restante = Infinity;
  agotado = false;

  readonly temporizadores = new Temporizadores();
  estimuloPendiente = false;
  inicioEstimulo = 0;

  constructor(
    readonly definicion: GameDefinition<P>,
    readonly raiz: Container,
    readonly azar: Azar,
    readonly modo: ModoJuego,
    readonly variante: Variante,
    readonly practica: boolean,
    readonly daltonico: boolean,
    readonly movimientoReducido: boolean,
    readonly tactil: boolean,
    readonly color: number,
    readonly factorTiempo: number,
    readonly marcador: Marcador,
    readonly sonido: SonidoJuego,
    readonly fx: Efectos,
    readonly ui: Kit,
    readonly anim: Animador,
    readonly texturas: Texturas,
    private readonly alIndicar: (texto: string | null) => void,
    private readonly alTerminar: () => void,
  ) {
    this.nivel = marcador.nivelEntero;
    this.params = definicion.niveles(this.nivel);
  }

  despues(segundos: number, fn: () => void): number {
    return this.temporizadores.programar(this.t + Math.max(0, segundos), fn);
  }

  cancelar(id: number): void {
    this.temporizadores.cancelar(id);
  }

  marcarEstimulo(): void {
    this.estimuloPendiente = true;
    this.marcador.trInvalido = false;
  }

  marcarEstimuloEn(ms: number): void {
    this.estimuloPendiente = false;
    this.inicioEstimulo = ms;
    this.marcador.trInvalido = false;
  }

  tr(e: Entrada): number {
    if (this.estimuloPendiente || this.inicioEstimulo === 0) return -1;
    return e.t - this.inicioEstimulo;
  }

  indicacion(texto: string | null): void {
    this.alIndicar(texto);
  }

  seguir(retardo: number, fn: () => void): void {
    if (this.agotado) {
      this.alTerminar();
      return;
    }
    // El tiempo también puede agotarse durante la espera: se comprueba otra vez al cumplirse.
    this.despues(retardo, () => {
      if (this.agotado) this.alTerminar();
      else fn();
    });
  }

  terminar(): void {
    this.alTerminar();
  }
}

export class Partida<P> {
  readonly vista: VistaPartida;

  private escenario: Escenario | null = null;
  private modulo: ModuloJuego<P> | null = null;
  private captura: CapturaEntrada | null = null;
  private ctx: ContextoPartida<P> | null = null;
  private juego: Juego | null = null;
  private raizJuego: Container | null = null;
  private fx: Efectos | null = null;

  private fase: Fase = 'cargando';
  private reanudarEn: 'jugando' | 'practica' = 'jugando';
  private raf = 0;
  private ultimo = 0;
  /** Periodo de refresco estimado (ms), suavizado. */
  private periodo = 16.7;
  private destruida = false;

  private cuentaRestante = 0;
  private cuentaPaso = PASO_CUENTA;
  private cuentaNumero = -1;
  private yaRestante = 0;

  /** Referencia de la barra de tiempo (segundos que equivalen a la barra llena). */
  private total = 1;
  private jugado = 0;
  private inicio = 0;
  private enMarcha = false;
  private pausasLargas = 0;
  private inicioPausa = 0;
  private semilla = 0;
  private ultimoSegundo = -1;
  private finalRestante = 0;
  private resultado: ResultadoPartida | null = null;

  private practicaTiempo = 0;
  private practicaFin = -1;

  private sonido: SonidoElegido = { ambiente: 'silencio', musica: 'ninguna', personalizado: false };
  private cursor = '';

  private fpsFotogramas = 0;
  private fpsTiempo = 0;
  private segundosLentos = 0;
  private bajadas = 0;

  constructor(private readonly config: ConfigPartida<P>) {
    this.vista = new VistaPartida(config.opciones.modo, config.opciones.variante);
  }

  // ───────────────────────────── Arranque y cierre ─────────────────────────────

  /**
   * Carga el escenario y el código del juego y arranca. No lanza: los fallos van a la vista.
   * `contenedor` ocupa toda la pantalla de juego (ahí va el lienzo); `tablero` delimita el
   * rectángulo de juego (bajo el marcador y dentro de las zonas seguras).
   */
  async iniciar(contenedor: HTMLElement, tablero: HTMLElement): Promise<void> {
    const c = this.config;
    try {
      const [escenario, modulo] = await Promise.all([Escenario.obtener(c.ajustes.calidad), c.definicion.cargar()]);
      if (this.destruida) return;
      this.escenario = escenario;
      this.modulo = modulo;
      escenario.fondoAnimado = !c.movimientoReducido && c.ajustes.calidad !== 'ahorro';
      escenario.ponerColorFondo(INFO_AREA[c.definicion.area].colorNum);
      escenario.montar(contenedor, tablero);
      escenario.alRedimensionar = () => this.redimensionar();
      this.captura = new CapturaEntrada(escenario.lienzo, escenario.aUnidades);
      this.captura.alPerderFoco = () => this.pausar();
      this.captura.conectar();
      document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
      this.ponerSonido();
      this.ultimo = performance.now();
      this.raf = requestAnimationFrame(this.fotograma);
      this.empezar();
    } catch (e) {
      console.error('No se ha podido iniciar la partida', e);
      this.fallar('No se ha podido cargar el juego. Vuelve a intentarlo.');
    }
  }

  destruir(): void {
    if (this.destruida) return;
    this.destruida = true;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
    this.captura?.desconectar();
    this.destruirInstancia();
    if (this.escenario) {
      this.escenario.lienzo.style.cursor = '';
      this.escenario.desmontar();
    }
    audio.callarEfectos();
  }

  private fallar(mensaje: string): void {
    cancelAnimationFrame(this.raf);
    this.fase = 'error';
    this.vista.cambiar({ fase: 'error', error: mensaje });
  }

  private ponerFase(fase: Fase): void {
    this.fase = fase;
    this.vista.cambiar({ fase });
  }

  private alCambiarVisibilidad = (): void => {
    if (document.visibilityState !== 'visible') this.pausar();
  };

  private ponerSonido(): void {
    const c = this.config;
    this.sonido = sonidoDeJuego(c.definicion, c.ajustes.sonido);
    audio.ponerAmbiente(this.sonido.ambiente, 1.5);
    audio.parametrosMusica({ intensidad: 0.2, tension: 0, bpm: 100 });
    audio.ponerMusica(this.sonido.musica);
  }

  // ───────────────────────────── Fases ─────────────────────────────

  private empezar(): void {
    const o = this.config.opciones;
    const conTutorial =
      o.soloTutorial === true ||
      o.tutorial === 'si' ||
      (o.tutorial !== 'no' && !this.config.progreso?.tutorialVisto);
    if (conTutorial) this.ponerFase('instrucciones');
    else this.nuevaPartida();
  }

  /** Desde la tarjeta de instrucciones: empieza la práctica guiada. */
  empezarPractica(): void {
    if (this.fase !== 'instrucciones') return;
    this.crearInstancia(true);
    this.practicaTiempo = 0;
    this.practicaFin = -1;
    this.ponerFase('practica');
  }

  /** Salta las instrucciones o la práctica. */
  saltarTutorial(): void {
    if (this.fase === 'instrucciones' || this.fase === 'practica') this.finPractica();
    else if (this.fase === 'pausa' && this.reanudarEn === 'practica') this.finPractica();
  }

  private finPractica(): void {
    this.config.alVerTutorial();
    if (this.config.opciones.soloTutorial) {
      this.ponerFase('terminada');
      this.config.alSalir();
      return;
    }
    this.nuevaPartida();
  }

  private nuevaPartida(): void {
    this.semilla = this.config.opciones.semilla ?? Azar.semillaNueva();
    this.crearInstancia(false);
    this.iniciarCuenta(false);
  }

  private iniciarCuenta(trasPausa: boolean): void {
    this.cuentaPaso = trasPausa ? PASO_CUENTA_PAUSA : PASO_CUENTA;
    this.cuentaRestante = this.cuentaPaso * 3;
    this.cuentaNumero = -1;
    this.ponerFase('cuenta');
  }

  pausar(): void {
    if (this.fase !== 'jugando' && this.fase !== 'practica' && this.fase !== 'cuenta') return;
    this.reanudarEn = this.fase === 'practica' ? 'practica' : 'jugando';
    this.inicioPausa = performance.now();
    if (this.ctx) this.ctx.marcador.trInvalido = true;
    this.captura?.descartar();
    audio.efecto('pausa');
    audio.parametrosMusica({ intensidad: 0.05, tension: 0 });
    this.vista.cambiar({ cuenta: null });
    this.ponerFase('pausa');
  }

  reanudar(): void {
    if (this.fase !== 'pausa') return;
    if (this.enMarcha && performance.now() - this.inicioPausa > 2000) this.pausasLargas++;
    audio.efecto('reanudar');
    this.ultimo = performance.now();
    if (this.reanudarEn === 'practica') {
      this.ponerFase('practica');
    } else {
      this.iniciarCuenta(this.enMarcha);
    }
  }

  /** Empieza de cero (misma configuración, semilla nueva salvo que venga fijada). */
  reiniciar(): void {
    if (this.fase === 'cargando' || this.fase === 'error' || !this.modulo) return;
    this.vista.cambiar({ cuenta: null, mensajeFinal: null });
    this.nuevaPartida();
  }

  /** Termina ahora y guarda lo jugado (zen: «Terminar» desde la pausa). */
  terminarYa(): void {
    if (this.fase === 'pausa' && this.reanudarEn === 'jugando' && this.enMarcha) {
      this.fase = 'jugando';
      this.finalizar();
    }
  }

  /** Sale sin guardar. */
  abandonar(): void {
    this.config.alSalir();
  }

  // ───────────────────────────── Instancia del juego ─────────────────────────────

  private nivelDeSalida(): number {
    const o = this.config.opciones;
    const guardado = this.config.progreso?.nivelAdaptativo;
    let n: number;
    switch (o.modo) {
      case 'fijo':
        n = NIVEL_DE_DIFICULTAD[o.dificultad ?? 'normal'];
        break;
      case 'adaptativo':
        n = (guardado && guardado > 0 && this.config.progreso!.fechaNivel > 0 ? guardado : (o.nivel ?? 1)) + (o.ajusteNivel ?? 0);
        break;
      case 'evaluacion':
        n = o.nivel ?? guardado ?? 6;
        break;
      default:
        n = o.nivel ?? 1;
    }
    return limitar(n, NIVEL_MIN, NIVEL_MAX);
  }

  private crearInstancia(practica: boolean): void {
    const c = this.config;
    const e = this.escenario;
    const modulo = this.modulo;
    if (!e || !modulo) return;
    this.destruirInstancia();

    const o = c.opciones;
    const def = c.definicion;
    const raiz = new Container();
    raiz.eventMode = 'none';
    const fx = new Efectos(e.texturas, {
      factor: e.factorEfectos,
      reducido: c.movimientoReducido,
      resolucionTexto: e.resolucionTexto,
    });
    e.mundo.addChild(raiz, fx.capa);
    const kit = new Kit(raiz, { tactil: c.tactil, reducido: c.movimientoReducido, resolucion: e.resolucionTexto });

    const adaptativo = o.modo === 'adaptativo' || o.modo === 'evaluacion';
    const escalera = !practica && adaptativo && def.adaptacion === 'ensayo';
    let nivel = practica ? 1 : this.nivelDeSalida();
    if (!escalera) nivel = Math.round(nivel);
    const marcador = new Marcador({ nivelInicial: nivel, escalera, techo: o.techo, paso: def.pasoEscalera, practica });
    marcador.entradaActual = c.tactil ? 'tactil' : 'raton';
    marcador.oyente = this.oyente;

    const ctx: ContextoPartida<P> = new ContextoPartida<P>(
      def,
      raiz,
      new Azar(practica ? Azar.semillaNueva() : this.semilla),
      o.modo,
      o.variante,
      practica,
      c.ajustes.daltonico,
      c.movimientoReducido,
      c.tactil,
      INFO_AREA[def.area].colorNum,
      practica ? 1.6 : o.variante === 'zen' ? 1.6 : 1,
      marcador,
      this.crearSonido(),
      fx,
      kit,
      new Animador(),
      e.texturas,
      (texto) => this.vista.cambiar({ indicacion: texto }),
      () => this.finalizar(),
    );
    this.aplicarGeometria(ctx);
    fx.redimensionar(ctx.ancho, ctx.alto, e.resolucionTexto);

    this.ctx = ctx;
    this.raizJuego = raiz;
    this.fx = fx;
    this.resultado = null;
    this.jugado = 0;
    this.enMarcha = false;
    this.pausasLargas = 0;
    this.ultimoSegundo = -1;

    if (practica || o.variante === 'zen') {
      ctx.restante = Infinity;
      this.total = 1;
    } else if (o.variante === 'contrarreloj') {
      ctx.restante = def.contrarreloj.inicio;
      this.total = def.contrarreloj.inicio * 1.5;
    } else {
      ctx.restante = o.duracion ?? def.duracion;
      this.total = ctx.restante;
    }

    this.vista.cambiar({
      puntos: 0,
      racha: 0,
      multiplicador: 1,
      nivel: ctx.nivel,
      cambiosNivel: 0,
      sentidoNivel: 0,
      indicacion: null,
      mensajeFinal: null,
      practica: practica ? { hechos: 0, total: def.aciertosTutorial ?? 3 } : null,
    });
    this.vista.ponerTiempo(ctx.restante === Infinity ? 1 : ctx.restante / this.total, ctx.restante);

    const juego = new modulo.default(ctx);
    this.juego = juego;
    juego.init();
  }

  private destruirInstancia(): void {
    const ctx = this.ctx;
    if (this.juego) {
      try {
        this.juego.destroy?.();
      } catch (e) {
        console.warn('Error al cerrar el juego', e);
      }
    }
    this.juego = null;
    if (ctx) {
      ctx.temporizadores.limpiar();
      ctx.anim.limpiar();
      ctx.ui.limpiar();
    }
    this.ctx = null;
    this.raizJuego?.destroy({ children: true });
    this.raizJuego = null;
    this.fx?.destruir();
    this.fx = null;
    this.escenario?.desplazar(0, 0);
  }

  private aplicarGeometria(ctx: ContextoPartida<P>): void {
    const e = this.escenario!;
    ctx.ancho = e.ancho;
    ctx.alto = e.alto;
    ctx.cx = e.ancho / 2;
    ctx.cy = e.alto / 2;
    ctx.vertical = e.alto > e.ancho * 1.05;
  }

  private redimensionar(): void {
    const ctx = this.ctx;
    const e = this.escenario;
    if (!ctx || !e) return;
    this.aplicarGeometria(ctx);
    ctx.ui.ponerResolucion(e.resolucionTexto);
    ctx.fx.redimensionar(ctx.ancho, ctx.alto, e.resolucionTexto);
    this.juego?.resize?.();
  }

  private crearSonido(): SonidoJuego {
    const pan = (x: number): number => {
      const ancho = this.ctx?.ancho ?? 1000;
      return limitar((x / ancho) * 2 - 1, -1, 1) * 0.7;
    };
    return {
      get tonalidad() {
        return audio.tonalidad;
      },
      efecto: (nombre, opciones) => audio.efecto(nombre, opciones),
      pan,
      tecla: (indice, x, volumen = 1) => {
        audio.estimulo(tonoDeTecla(audio.tonalidad, indice, x === undefined ? 0 : pan(x), 0.3 * volumen), 0);
      },
      notas: (notas) => {
        audio.estimulo(notas, 0);
      },
      estimulo: (notas) => audio.estimulo(notas),
      color: () => audio.cambioDeColor(),
    };
  }

  // ───────────────────────────── Marcador ─────────────────────────────

  private oyente: OyenteMarcador = {
    acierto: (puntos, o) => {
      const ctx = this.ctx;
      if (!ctx) return;
      const m = ctx.marcador;
      if (!o.callado) {
        audio.efecto('acierto', { racha: m.racha - 1, pan: o.x === undefined ? 0 : ctx.sonido.pan(o.x) });
        if (o.x !== undefined && o.y !== undefined) {
          ctx.fx.particulas(o.x, o.y, ctx.color, 8 + Math.min(m.racha, 12));
          if (puntos > 0) ctx.fx.texto(o.x, o.y - 70, '+' + puntos);
        }
      }
      this.trasEnsayo(true);
    },
    fallo: (tipo, o) => {
      const ctx = this.ctx;
      if (!ctx) return;
      if (!o.callado) {
        audio.efecto(tipo === 'omision' ? 'omision' : 'fallo', {
          pan: o.x === undefined ? 0 : ctx.sonido.pan(o.x),
        });
        ctx.fx.sacudir(tipo === 'omision' ? 0.4 : 0.8);
        if (o.x !== undefined && o.y !== undefined) ctx.fx.anillo(o.x, o.y, FALLO, 90, 0.4);
      }
      this.trasEnsayo(false);
    },
    anticipada: () => {
      audio.efecto('baja', { volumen: 0.7 });
      this.avisar('Demasiado pronto');
    },
    nivel: (nuevo, anterior) => {
      const ctx = this.ctx;
      if (!ctx) return;
      ctx.nivel = nuevo;
      ctx.params = ctx.definicion.niveles(nuevo);
      this.vista.cambiar({
        nivel: nuevo,
        cambiosNivel: this.vista.estado.cambiosNivel + 1,
        sentidoNivel: nuevo > anterior ? 1 : -1,
      });
    },
  };

  private avisar(texto: string): void {
    this.vista.cambiar({ aviso: texto, avisos: this.vista.estado.avisos + 1 });
  }

  private trasEnsayo(acierto: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const m = ctx.marcador;
    const def = ctx.definicion;
    const o = this.config.opciones;
    this.vista.cambiar({ puntos: m.puntos, racha: m.racha, multiplicador: m.multiplicador });

    if (m.practica) {
      const total = def.aciertosTutorial ?? 3;
      this.vista.cambiar({ practica: { hechos: Math.min(m.aciertos, total), total } });
      if (m.aciertos >= total && this.practicaFin < 0) this.practicaFin = ctx.t + 1;
      return;
    }
    if (this.fase !== 'jugando') return;

    if (o.variante === 'contrarreloj') {
      const r = def.contrarreloj;
      ctx.restante = acierto ? Math.min(ctx.restante + r.premio, this.total) : Math.max(0, ctx.restante - r.castigo);
    } else if (o.variante === 'zen') {
      const cupo = def.ensayosZen;
      this.vista.ponerTiempo(limitar(1 - m.ensayos / cupo, 0, 1), Infinity);
      if (m.ensayos >= cupo && !ctx.agotado) this.agotar(0.8);
    }
    this.actualizarMusica();
  }

  /** La música sigue al juego: intensidad con la racha y el nivel, tensión en los últimos 10 s. */
  private actualizarMusica(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const m = ctx.marcador;
    const racha = Math.min(m.racha, 20);
    const intensidad = limitar(0.2 + 0.5 * (Math.min(racha, 15) / 15) + 0.3 * ((ctx.nivel - 1) / 49), 0, 1);
    const tension = ctx.restante < 10 ? limitar(1 - ctx.restante / 10, 0, 1) : 0;
    audio.parametrosMusica({ intensidad, tension, bpm: Math.round(94 + ctx.nivel * 0.9 + racha * 1.2) });
  }

  // ───────────────────────────── Bucle ─────────────────────────────

  private fotograma = (ms: number): void => {
    if (this.destruida || this.fase === 'error') return;
    this.raf = requestAnimationFrame(this.fotograma);
    try {
      this.paso(ms);
    } catch (e) {
      console.error('Error en el bucle del juego', e);
      this.fallar('El juego ha tenido un problema. Tus datos están a salvo.');
    }
  };

  private paso(ms: number): void {
    const e = this.escenario!;
    let dtReal = (ms - this.ultimo) / 1000;
    this.ultimo = ms;
    if (dtReal < 0) dtReal = 0;
    if (dtReal > 0.002 && dtReal < 0.1) this.periodo += (dtReal * 1000 - this.periodo) * 0.08;
    // Un salto largo (pestaña dormida, equipo bloqueado) no debe avanzar el juego de golpe.
    if (dtReal > 2) this.pausar();
    const dt = Math.min(dtReal, 0.05);

    e.comprobarMedida();
    const captura = this.captura!;
    if (this.ctx) this.ctx.ahora = ms;
    captura.vaciar(this.alEvento);

    switch (this.fase) {
      case 'cuenta':
        this.pasoCuenta(dt);
        break;
      case 'jugando':
      case 'practica':
        this.pasoJuego(dt);
        break;
      case 'final':
        this.pasoFinal(dt);
        break;
      default:
        break;
    }
    if (this.yaRestante > 0) {
      this.yaRestante -= dt;
      if (this.yaRestante <= 0 && this.vista.estado.cuenta === 0) this.vista.cambiar({ cuenta: null });
    }

    const ctx = this.ctx;
    if (ctx && this.fase !== 'pausa') {
      ctx.anim.actualizar(dt);
      ctx.fx.actualizar(dt);
      ctx.ui.actualizar(dt, captura.punteroX, captura.punteroY);
      e.desplazar(ctx.fx.dx, ctx.fx.dy);
      this.juego?.render();
      const cursor = ctx.ui.zonaEn(captura.punteroX, captura.punteroY) ? 'pointer' : '';
      if (cursor !== this.cursor) {
        this.cursor = cursor;
        e.lienzo.style.cursor = cursor;
      }
    }

    e.actualizarFondo(dt, audio.nivel());
    e.dibujar();

    // El estímulo marcado en este paso se presenta con este fotograma: un periodo después.
    if (ctx && ctx.estimuloPendiente) {
      ctx.estimuloPendiente = false;
      ctx.inicioEstimulo = ms + this.periodo;
    }
    this.medirRitmo(dtReal);
  }

  private alEvento = (ev: Entrada): void => {
    if (ev.tipo === 'tecla' && ev.codigo === 'Escape') {
      if (this.fase === 'pausa') this.reanudar();
      else this.pausar();
      return;
    }
    const ctx = this.ctx;
    const juego = this.juego;
    if (!ctx || !juego || (this.fase !== 'jugando' && this.fase !== 'practica')) return;
    if (ev.tipo === 'abajo') {
      ctx.marcador.entradaActual = ev.entrada;
      const b = ctx.ui.zonaEn(ev.x, ev.y);
      ev.zona = b ? b.id : null;
      b?.pulsar();
    } else if (ev.tipo === 'tecla') {
      ctx.marcador.entradaActual = ev.entrada;
      const b = ctx.ui.zonaDeTecla(ev.codigo, ev.caracter);
      ev.zona = b ? b.id : null;
      b?.pulsar();
    }
    juego.onInput(ev);
  };

  private pasoCuenta(dt: number): void {
    this.cuentaRestante -= dt;
    if (this.cuentaRestante <= 0) {
      audio.efecto('ya');
      this.yaRestante = 0.55;
      this.vista.cambiar({ cuenta: 0 });
      if (!this.enMarcha) {
        this.enMarcha = true;
        this.inicio = Date.now();
      }
      this.actualizarMusica();
      this.ponerFase('jugando');
      return;
    }
    const numero = Math.ceil(this.cuentaRestante / this.cuentaPaso);
    if (numero !== this.cuentaNumero) {
      this.cuentaNumero = numero;
      audio.efecto('cuenta');
      this.vista.cambiar({ cuenta: numero });
    }
  }

  private pasoJuego(dt: number): void {
    const ctx = this.ctx;
    const juego = this.juego;
    if (!ctx || !juego) return;
    ctx.t += dt;
    ctx.temporizadores.actualizar(ctx.t, this.periodo / 2000);
    if (this.fase !== 'jugando' && this.fase !== 'practica') return;
    juego.update(dt);

    if (this.fase === 'practica') {
      this.practicaTiempo += dt;
      if ((this.practicaFin >= 0 && ctx.t >= this.practicaFin) || this.practicaTiempo > MAX_PRACTICA) this.finPractica();
      return;
    }
    if (this.fase !== 'jugando') return;

    this.jugado += dt;
    if (ctx.restante !== Infinity) {
      ctx.restante -= dt;
      if (ctx.restante <= 0) {
        ctx.restante = 0;
        if (!ctx.agotado) this.agotar(0);
      }
      this.vista.ponerTiempo(limitar(ctx.restante / this.total, 0, 1), ctx.restante);
      const segundo = Math.ceil(ctx.restante);
      if (segundo !== this.ultimoSegundo) {
        this.ultimoSegundo = segundo;
        if (segundo <= 10) this.actualizarMusica();
      }
    }
  }

  /** El reloj (o el cupo de ensayos) se ha agotado. */
  private agotar(retardo: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.agotado) return;
    ctx.agotado = true;
    if (ctx.definicion.alAgotar === 'cortar') {
      if (retardo <= 0) this.finalizar();
      else ctx.temporizadores.programar(ctx.t + retardo, () => this.finalizar());
    } else {
      // El juego terminará su ensayo y llamará a `terminar()`; si no, se corta tras un margen.
      ctx.temporizadores.programar(ctx.t + GRACIA_FINAL, () => this.finalizar());
    }
  }

  private finalizar(): void {
    const ctx = this.ctx;
    const juego = this.juego;
    if (!ctx || !juego || this.fase !== 'jugando' || ctx.marcador.practica) return;
    const c = this.config;
    const propio = juego.getResult();
    const registro = construirRegistro({
      juego: c.definicion.id,
      adaptacion: c.definicion.adaptacion,
      opciones: c.opciones,
      marcador: ctx.marcador,
      propio,
      inicio: this.inicio || Date.now(),
      duracion: this.jugado,
      dispositivo: c.dispositivo,
      ambiente: this.sonido.ambiente,
      musica: this.sonido.musica,
      semilla: this.semilla,
      pausasLargas: this.pausasLargas,
      version: c.version,
    });
    this.resultado = { registro, opciones: c.opciones };
    ctx.temporizadores.limpiar();
    audio.finalMusica();
    audio.efecto('fin');
    this.finalRestante = PAUSA_FINAL;
    this.vista.cambiar({
      indicacion: null,
      cuenta: null,
      mensajeFinal: c.opciones.variante === 'zen' ? 'Sesión completada' : '¡Tiempo!',
    });
    this.ponerFase('final');
  }

  private pasoFinal(dt: number): void {
    this.finalRestante -= dt;
    if (this.finalRestante > 0) return;
    this.ponerFase('terminada');
    if (this.resultado) this.config.alTerminar(this.resultado);
  }

  /** Fotogramas por segundo y, en calidad automática, ajuste de la densidad del lienzo. */
  private medirRitmo(dtReal: number): void {
    this.fpsFotogramas++;
    this.fpsTiempo += dtReal;
    if (this.fpsTiempo < 1) return;
    const fps = this.fpsFotogramas / this.fpsTiempo;
    this.fpsFotogramas = 0;
    this.fpsTiempo = 0;
    if (this.config.ajustes.mostrarFps) this.vista.cambiar({ fps: Math.round(fps) });
    const e = this.escenario;
    if (!e || this.fase !== 'jugando') {
      this.segundosLentos = 0;
      return;
    }
    // Solo tiene sentido bajar densidad en lienzos grandes: en uno pequeño, un ritmo bajo
    // suele ser un límite del sistema (ahorro de batería), no falta de potencia gráfica.
    const pixeles = e.anchoPx * e.altoPx * e.resolucion * e.resolucion;
    if (fps < 48 && pixeles > 4_000_000 && this.bajadas < 2) {
      if (++this.segundosLentos >= 2 && e.bajarResolucion()) {
        this.bajadas++;
        this.segundosLentos = 0;
      }
    } else {
      this.segundosLentos = 0;
    }
  }
}
