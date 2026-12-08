/**
 * Motor de audio (hilo principal). Monta el grafo de Web Audio y da a la app una interfaz
 * sencilla: ambiente, música adaptativa, efectos y mezclador.
 *
 *   [ambiente]──vol──atenuación─┐
 *   [música]────vol──atenuación─┤
 *   [efectos]───vol─────────────┼─► mezcla ─► maestro ─► silencio ─► LIMITADOR ─► salida
 *   [binaural]──vol─────────────┤                                        └─► analizador
 *   envíos ─► reverberación ────┘
 *
 * Todo el sonido se genera en un AudioWorklet (fuera del hilo principal): la interfaz puede
 * ir cargada sin que el audio se entrecorte.
 *
 * Particularidades de iPhone que se resuelven aquí:
 *  - El audio solo puede arrancar tras un toque: `desbloquear()` se llama en el primer gesto
 *    y, hasta entonces, se recuerda lo que debería sonar.
 *  - Interruptor de silencio: con la sesión de audio en modo "playback" la app suena aunque
 *    el interruptor esté activado (ajuste «Respetar el modo silencio» para lo contrario).
 *  - Llamadas, Siri y cambios de app suspenden el audio: al volver se reanuda y, si el
 *    sistema ha invalidado el contexto, se reconstruye el grafo entero.
 */
import type { AjustesSonido } from '../datos/esquema';
import { EFECTOS_DESTACADOS, notasDeEfecto, type NombreEfecto, type OpcionesEfecto } from './efectos';
import type { EleccionAmbiente, MensajeAmbiente, MensajeMusica, MensajeSinte, NotaProgramada } from './tipos';
import { MODO_DE_PERFIL, type Modo, type PerfilMusica } from './tonalidad';
import urlProcesadores from './worklet/procesadores.ts?worker&url';

export type EstadoAudio = 'bloqueado' | 'iniciando' | 'activo' | 'suspendido' | 'error';

export interface ParametrosMusica {
  /** 0..1: racha + dificultad. */
  intensidad: number;
  /** 0..1: últimos segundos de la partida. */
  tension: number;
  /** Tempo del perfil rítmico. */
  bpm: number;
}

interface Nodos {
  ctx: AudioContext;
  ambiente: AudioWorkletNode;
  musica: AudioWorkletNode;
  sinte: AudioWorkletNode;
  volAmbiente: GainNode;
  envAmbiente: GainNode;
  atenAmbiente: GainNode;
  volMusica: GainNode;
  envMusica: GainNode;
  atenMusica: GainNode;
  volEfectos: GainNode;
  envEfectos: GainNode;
  volBinaural: GainNode;
  maestro: GainNode;
  silencio: GainNode;
  limitador: AudioWorkletNode;
  analizador: AnalyserNode;
  /** Osciladores del tono binaural/isocrónico en curso. */
  binaural: { parar: () => void } | null;
}

const AJUSTES_POR_DEFECTO: AjustesSonido = {
  maestro: 0.9,
  ambiente: 0.7,
  musica: 0.6,
  efectos: 0.8,
  silencio: false,
  favoritos: [],
  porJuego: {},
  binaural: { activo: false, tipo: 'binaural', ritmo: 15, volumen: 0.25 },
  respetarSilencio: false,
};

/** Curva de volumen: el oído es logarítmico, así que el deslizador se eleva al cuadrado. */
function curva(v: number): number {
  const x = v < 0 ? 0 : v > 1 ? 1 : v;
  return x * x;
}

/**
 * Respuesta al impulso de la reverberación, generada por código: ruido con caída
 * exponencial, que pierde brillo con el tiempo (como una sala real), más unas pocas
 * primeras reflexiones. Los dos canales son distintos para que suene ancha.
 */
function crearRespuesta(ctx: BaseAudioContext, segundos: number): AudioBuffer {
  const fs = ctx.sampleRate;
  const n = Math.floor(fs * segundos);
  const buf = ctx.createBuffer(2, n, fs);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let semilla = c === 0 ? 0x1234567 : 0x7654321;
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / fs;
      semilla = (Math.imul(semilla, 1664525) + 1013904223) | 0;
      const ruido = (semilla >>> 8) / 8388608 - 1;
      const k = 0.07 + 0.75 * Math.exp(-t * 2.4);
      lp += (ruido - lp) * k;
      const env = Math.min(1, t / 0.012) * Math.exp((-6.9 * t) / (segundos * 0.85));
      d[i] = lp * env;
    }
    const reflexiones = c === 0 ? [11, 23, 37, 53] : [13, 29, 41, 59];
    reflexiones.forEach((ms, j) => {
      const i = Math.floor((ms / 1000) * fs);
      if (i < n) d[i] = d[i]! + 0.5 / (j + 1);
    });
  }
  return buf;
}

type AudioSesion = { type: string };

export class MotorAudio {
  estado: EstadoAudio = 'bloqueado';

  private nodos: Nodos | null = null;
  private construyendo: Promise<void> | null = null;
  private ajustes: AjustesSonido = AJUSTES_POR_DEFECTO;

  // Lo que debe sonar (se recuerda aunque el audio aún no haya arrancado).
  private ambienteActual: EleccionAmbiente = 'silencio';
  private musicaActual: PerfilMusica = 'ninguna';
  private parametros: ParametrosMusica = { intensidad: 0.3, tension: 0, bpm: 110 };
  private tonica = 50;
  private modo: Modo = 'mayor';

  private oyentes = new Set<() => void>();
  private version = 0;

  private finTemporizador: number | null = null;
  private relojTemporizador: ReturnType<typeof setInterval> | null = null;

  private muestras: Float32Array<ArrayBuffer> | null = null;
  private nivelSuave = 0;
  private escuchasPuestas = false;
  private audioFondo: HTMLAudioElement | null = null;
  /** Lo que ya está aplicado (para no rehacerlo en cada `configurar`). */
  private sesionAplicada: boolean | null = null;
  private binauralAplicado = '';

  // ───────────────────────────── Suscripción ─────────────────────────────

  suscribir = (oyente: () => void): (() => void) => {
    this.oyentes.add(oyente);
    return () => {
      this.oyentes.delete(oyente);
    };
  };

  leerVersion = (): number => this.version;

  private notificar(): void {
    this.version++;
    for (const o of this.oyentes) o();
  }

  private ponerEstado(e: EstadoAudio): void {
    if (this.estado === e) return;
    this.estado = e;
    this.notificar();
  }

  get ambiente(): EleccionAmbiente {
    return this.ambienteActual;
  }

  get musica(): PerfilMusica {
    return this.musicaActual;
  }

  get tonalidad(): { tonica: number; modo: Modo } {
    return { tonica: this.tonica, modo: this.modo };
  }

  // ───────────────────────────── Arranque ─────────────────────────────

  /**
   * Arranca (o reanuda) el audio. Debe llamarse dentro de un gesto del usuario la primera
   * vez; después se puede llamar cuantas veces se quiera (es barato si ya está activo).
   */
  desbloquear(): Promise<void> {
    this.ponerEscuchas();
    const n = this.nodos;
    if (n) {
      if (n.ctx.state === 'closed') return this.reconstruir();
      if (n.ctx.state !== 'running') {
        return n.ctx.resume().then(
          () => this.ponerEstado('activo'),
          () => this.reconstruir(),
        );
      }
      return Promise.resolve();
    }
    if (!this.construyendo) {
      this.construyendo = this.construir()
        .catch((e) => {
          console.error('No se ha podido iniciar el audio', e);
          this.ponerEstado('error');
        })
        .finally(() => {
          this.construyendo = null;
        });
    }
    return this.construyendo;
  }

  private ponerEscuchas(): void {
    if (this.escuchasPuestas || typeof document === 'undefined') return;
    this.escuchasPuestas = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.nodos) void this.desbloquear();
    });
  }

  private aplicarSesion(): void {
    this.sesionAplicada = this.ajustes.respetarSilencio;
    // iOS 17+: "playback" suena aunque el interruptor lateral esté en silencio.
    try {
      const sesion = (navigator as Navigator & { audioSession?: AudioSesion }).audioSession;
      if (sesion) sesion.type = this.ajustes.respetarSilencio ? 'ambient' : 'playback';
    } catch {
      // Sin API de sesión de audio: se queda el comportamiento por defecto del sistema.
    }
  }

  private async construir(): Promise<void> {
    this.ponerEstado('iniciando');
    this.aplicarSesion();
    const Clase =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Clase) throw new Error('Este navegador no tiene Web Audio.');
    const ctx = new Clase({ latencyHint: 'interactive' });
    // En iOS hay que pedir la reanudación dentro del propio gesto, antes de cualquier espera.
    void ctx.resume().catch(() => undefined);
    if (!ctx.audioWorklet) throw new Error('Este navegador no tiene AudioWorklet.');
    await ctx.audioWorklet.addModule(urlProcesadores);

    const fuente = { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [2, 2] };
    const ambiente = new AudioWorkletNode(ctx, 'neura-ambiente', fuente);
    const musica = new AudioWorkletNode(ctx, 'neura-musica', fuente);
    const sinte = new AudioWorkletNode(ctx, 'neura-sinte', fuente);
    const limitador = new AudioWorkletNode(ctx, 'neura-limitador', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
    });

    const g = (valor = 1): GainNode => {
      const nodo = ctx.createGain();
      nodo.gain.value = valor;
      return nodo;
    };
    const mezcla = g();
    const maestro = g(0);
    const silencio = g(1);
    const reverb = ctx.createConvolver();
    reverb.buffer = crearRespuesta(ctx, 2.8);
    const retornoReverb = g(0.9);
    const analizador = ctx.createAnalyser();
    analizador.fftSize = 512;

    const volAmbiente = g(0);
    const envAmbiente = g(0);
    const atenAmbiente = g();
    const volMusica = g(0);
    const envMusica = g(0);
    const atenMusica = g();
    const volEfectos = g(0);
    const envEfectos = g(0);
    const volBinaural = g(0);

    ambiente.connect(volAmbiente, 0).connect(atenAmbiente).connect(mezcla);
    ambiente.connect(envAmbiente, 1).connect(reverb);
    musica.connect(volMusica, 0).connect(atenMusica).connect(mezcla);
    musica.connect(envMusica, 1).connect(reverb);
    sinte.connect(volEfectos, 0).connect(mezcla);
    sinte.connect(envEfectos, 1).connect(reverb);
    volBinaural.connect(mezcla);
    reverb.connect(retornoReverb).connect(mezcla);
    mezcla.connect(maestro).connect(silencio).connect(limitador);
    limitador.connect(analizador);
    limitador.connect(ctx.destination);

    this.nodos = {
      ctx,
      ambiente,
      musica,
      sinte,
      volAmbiente,
      envAmbiente,
      atenAmbiente,
      volMusica,
      envMusica,
      atenMusica,
      volEfectos,
      envEfectos,
      volBinaural,
      maestro,
      silencio,
      limitador,
      analizador,
      binaural: null,
    };

    ctx.onstatechange = () => {
      if (!this.nodos || this.nodos.ctx !== ctx) return;
      this.ponerEstado(ctx.state === 'running' ? 'activo' : 'suspendido');
    };

    // Restaura lo que debía estar sonando.
    this.aplicarVolumenes(0.4);
    this.enviarAmbiente({ tipo: 'tonica', nota: this.tonica });
    this.enviarMusica({ tipo: 'tonica', nota: this.tonica });
    this.enviarMusica({ tipo: 'parametros', ...this.parametros });
    if (this.ambienteActual !== 'silencio') {
      this.enviarAmbiente({ tipo: 'cambiar', ambiente: this.ambienteActual, semilla: 0, fundido: 1.5 });
    }
    if (this.musicaActual !== 'ninguna') this.enviarMusica({ tipo: 'perfil', perfil: this.musicaActual });
    this.aplicarBinaural();
    this.ponerEstado(ctx.state === 'running' ? 'activo' : 'suspendido');
  }

  /** Tira el grafo y lo vuelve a montar (cuando iOS deja el contexto inservible). */
  private async reconstruir(): Promise<void> {
    const viejo = this.nodos;
    this.nodos = null;
    if (viejo) {
      viejo.binaural?.parar();
      try {
        await viejo.ctx.close();
      } catch {
        // Ya estaba cerrado.
      }
    }
    this.estado = 'bloqueado';
    return this.desbloquear();
  }

  // ───────────────────────────── Mezclador ─────────────────────────────

  /**
   * Aplica los ajustes de sonido (volúmenes, silencio, binaural). Se puede llamar a menudo
   * (p. ej. al arrastrar un volumen): solo se rehace lo que de verdad ha cambiado. El objeto
   * de ajustes puede ser siempre el mismo y mutar, por eso se compara con lo ya aplicado.
   */
  configurar(ajustes: AjustesSonido): void {
    this.ajustes = ajustes;
    if (ajustes.respetarSilencio !== this.sesionAplicada) this.aplicarSesion();
    this.aplicarVolumenes(0.04);
    if (this.claveBinaural(ajustes) !== this.binauralAplicado) {
      this.aplicarBinaural();
    } else if (this.nodos && ajustes.binaural.activo) {
      this.nodos.volBinaural.gain.setTargetAtTime(curva(ajustes.binaural.volumen) * 0.35, this.nodos.ctx.currentTime, 0.08);
    }
  }

  private claveBinaural(a: AjustesSonido): string {
    const b = a.binaural;
    return b.activo ? `${b.tipo}|${b.ritmo}` : 'no';
  }

  private aplicarVolumenes(constante: number): void {
    const n = this.nodos;
    if (!n) return;
    const t = n.ctx.currentTime;
    const a = this.ajustes;
    const poner = (nodo: GainNode, valor: number): void => {
      nodo.gain.setTargetAtTime(valor, t, constante);
    };
    const amb = curva(a.ambiente);
    const mus = curva(a.musica) * 0.9;
    const efe = curva(a.efectos);
    poner(n.volAmbiente, amb);
    poner(n.envAmbiente, amb);
    poner(n.volMusica, mus);
    poner(n.envMusica, mus);
    poner(n.volEfectos, efe);
    poner(n.envEfectos, efe);
    poner(n.maestro, a.silencio ? 0 : curva(a.maestro));
  }

  /** Baja un momento la música y el ambiente para que destaque un efecto importante. */
  private atenuar(cantidad = 0.45, segundos = 0.9): void {
    const n = this.nodos;
    if (!n) return;
    const t = n.ctx.currentTime;
    for (const [nodo, fondo] of [
      [n.atenMusica, cantidad],
      [n.atenAmbiente, 0.5 + cantidad / 2],
    ] as const) {
      nodo.gain.cancelScheduledValues(t);
      nodo.gain.setTargetAtTime(fondo, t, 0.03);
      nodo.gain.setTargetAtTime(1, t + segundos * 0.5, segundos * 0.35);
    }
  }

  // ───────────────────────────── Ambiente ─────────────────────────────

  private enviarAmbiente(m: MensajeAmbiente): void {
    this.nodos?.ambiente.port.postMessage(m);
  }

  /** Cambia el ambiente con un fundido cruzado. */
  ponerAmbiente(ambiente: EleccionAmbiente, fundido = 2): void {
    if (ambiente === this.ambienteActual) return;
    this.ambienteActual = ambiente;
    this.enviarAmbiente({
      tipo: 'cambiar',
      ambiente: ambiente === 'silencio' ? null : ambiente,
      semilla: 0,
      fundido,
    });
    this.notificar();
  }

  // ───────────────────────────── Música ─────────────────────────────

  private enviarMusica(m: MensajeMusica): void {
    this.nodos?.musica.port.postMessage(m);
  }

  /** Cambia el perfil de música ('ninguna' la apaga con suavidad). */
  ponerMusica(perfil: PerfilMusica): void {
    this.modo = MODO_DE_PERFIL[perfil];
    if (perfil === this.musicaActual) {
      // Mismo perfil (p. ej. siguiente partida): solo se asegura de que vuelve a sonar.
      this.enviarMusica({ tipo: 'reiniciar' });
      return;
    }
    this.musicaActual = perfil;
    this.enviarMusica({ tipo: 'perfil', perfil });
    this.notificar();
  }

  /** Actualiza intensidad, tensión y tempo (se suavizan dentro del compositor). */
  parametrosMusica(p: Partial<ParametrosMusica>): void {
    this.parametros = { ...this.parametros, ...p };
    this.enviarMusica({ tipo: 'parametros', ...this.parametros });
  }

  /** Resolución musical al terminar la partida. */
  finalMusica(): void {
    this.enviarMusica({ tipo: 'final' });
  }

  /** Cambio de color tímbrico (lo usa Flexibilidad al cambiar la regla). */
  cambioDeColor(): void {
    this.enviarMusica({ tipo: 'color' });
  }

  /** Fija la tónica común de música, ambientes tonales y efectos. */
  ponerTonica(nota: number): void {
    this.tonica = nota;
    this.enviarAmbiente({ tipo: 'tonica', nota });
    this.enviarMusica({ tipo: 'tonica', nota });
  }

  // ───────────────────────────── Efectos ─────────────────────────────

  private enviarSinte(m: MensajeSinte): void {
    this.nodos?.sinte.port.postMessage(m);
  }

  /** Reproduce un efecto de sonido ya. */
  efecto(nombre: NombreEfecto, opciones?: OpcionesEfecto): void {
    if (!this.nodos || this.estado !== 'activo') return;
    this.enviarSinte({ tipo: 'notas', notas: notasDeEfecto(nombre, this.tonalidad, opciones), cuando: 0 });
    if (EFECTOS_DESTACADOS.has(nombre)) this.atenuar();
  }

  /**
   * Programa un estímulo auditivo con precisión de muestra y devuelve el instante (en el
   * reloj de `performance.now()`) en el que el sonido sale de verdad por el altavoz, ya
   * compensada la latencia de salida. Con eso se mide el tiempo de reacción a un sonido.
   * Devuelve null si el audio no está activo.
   */
  estimulo(notas: NotaProgramada[], retardo = 0.06): number | null {
    const n = this.nodos;
    if (!n || this.estado !== 'activo') return null;
    const cuando = n.ctx.currentTime + retardo;
    this.enviarSinte({ tipo: 'notas', notas, cuando });
    return this.relojDe(cuando);
  }

  /** Corta los efectos que estén sonando (al salir de una partida). */
  callarEfectos(): void {
    this.enviarSinte({ tipo: 'callar', r: 0.08 });
  }

  /** Convierte un instante del reloj de audio al reloj de `performance.now()`. */
  private relojDe(tAudio: number): number {
    const ctx = this.nodos!.ctx;
    try {
      const marca = ctx.getOutputTimestamp();
      if (marca.performanceTime && marca.contextTime) {
        // `contextTime` es la muestra que está saliendo ahora por el dispositivo.
        return marca.performanceTime + (tAudio - marca.contextTime) * 1000;
      }
    } catch {
      // Navegador sin getOutputTimestamp: se estima con la latencia declarada.
    }
    const latencia = (ctx as AudioContext & { outputLatency?: number }).outputLatency || ctx.baseLatency || 0.02;
    return performance.now() + (tAudio - ctx.currentTime + latencia) * 1000;
  }

  /** Latencia de salida estimada, en milisegundos (informativa). */
  latenciaMs(): number {
    const ctx = this.nodos?.ctx;
    if (!ctx) return 0;
    return ((ctx as AudioContext & { outputLatency?: number }).outputLatency || ctx.baseLatency || 0) * 1000;
  }

  // ───────────────────────── Binaural / isocrónico ─────────────────────────

  private aplicarBinaural(): void {
    const n = this.nodos;
    if (!n) return;
    const b = this.ajustes.binaural;
    this.binauralAplicado = this.claveBinaural(this.ajustes);
    n.binaural?.parar();
    n.binaural = null;
    const t = n.ctx.currentTime;
    if (!b.activo) {
      n.volBinaural.gain.setTargetAtTime(0, t, 0.2);
      return;
    }
    const ctx = n.ctx;
    const nodos: AudioScheduledSourceNode[] = [];
    const sueltos: AudioNode[] = [];
    const ritmo = Math.min(40, Math.max(1, b.ritmo));
    if (b.tipo === 'binaural') {
      // Dos tonos puros, uno por oído, separados `ritmo` Hz: el batido lo "crea" el cerebro.
      const union = ctx.createChannelMerger(2);
      [200 - ritmo / 2, 200 + ritmo / 2].forEach((frec, canal) => {
        const osc = ctx.createOscillator();
        osc.frequency.value = frec;
        osc.connect(union, 0, canal);
        osc.start();
        nodos.push(osc);
      });
      union.connect(n.volBinaural);
      sueltos.push(union);
    } else {
      // Isocrónico: un tono que se enciende y se apaga `ritmo` veces por segundo (vale sin auriculares).
      const osc = ctx.createOscillator();
      osc.frequency.value = 180;
      const puerta = ctx.createGain();
      puerta.gain.value = 0.5;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = ritmo;
      const profundidad = ctx.createGain();
      profundidad.gain.value = 0.5;
      lfo.connect(profundidad).connect(puerta.gain);
      osc.connect(puerta).connect(n.volBinaural);
      osc.start();
      lfo.start();
      nodos.push(osc, lfo);
      sueltos.push(puerta, profundidad);
    }
    n.volBinaural.gain.setTargetAtTime(curva(b.volumen) * 0.35, t, 0.6);
    n.binaural = {
      parar: () => {
        for (const o of nodos) {
          try {
            o.stop();
          } catch {
            // Ya parado.
          }
          o.disconnect();
        }
        for (const s of sueltos) s.disconnect();
      },
    };
  }

  // ───────────────────────── Temporizador de apagado ─────────────────────────

  /** Programa el apagado del ambiente y la música (null lo cancela). */
  temporizador(minutos: number | null): void {
    if (this.relojTemporizador) clearInterval(this.relojTemporizador);
    this.relojTemporizador = null;
    this.finTemporizador = null;
    const n = this.nodos;
    if (n) n.silencio.gain.setTargetAtTime(1, n.ctx.currentTime, 0.3);
    if (minutos !== null && minutos > 0) {
      this.finTemporizador = Date.now() + minutos * 60_000;
      this.relojTemporizador = setInterval(() => this.pasoTemporizador(), 1000);
    }
    this.notificar();
  }

  /** Segundos que faltan para el apagado (null si no hay temporizador). */
  restanteTemporizador(): number | null {
    if (this.finTemporizador === null) return null;
    return Math.max(0, Math.round((this.finTemporizador - Date.now()) / 1000));
  }

  private pasoTemporizador(): void {
    const resta = this.restanteTemporizador();
    if (resta === null) return;
    const n = this.nodos;
    // Últimos 20 segundos: fundido de salida; al llegar a cero, se apaga todo.
    if (resta <= 20 && n) n.silencio.gain.setTargetAtTime(0, n.ctx.currentTime, 6);
    if (resta <= 0) {
      this.ponerAmbiente('silencio', 1);
      this.ponerMusica('ninguna');
      this.temporizador(null);
      return;
    }
    this.notificar();
  }

  // ───────────────────────────── Medidor ─────────────────────────────

  /** Nivel de la mezcla (0..1, suavizado) para que los fondos reaccionen al sonido. */
  nivel(): number {
    const n = this.nodos;
    if (!n || this.estado !== 'activo') {
      this.nivelSuave *= 0.9;
      return this.nivelSuave;
    }
    if (!this.muestras) this.muestras = new Float32Array(n.analizador.fftSize);
    const m = this.muestras;
    n.analizador.getFloatTimeDomainData(m);
    let s = 0;
    for (let i = 0; i < m.length; i++) s += m[i]! * m[i]!;
    const rms = Math.sqrt(s / m.length);
    const objetivo = Math.min(1, rms * 5);
    this.nivelSuave += (objetivo - this.nivelSuave) * (objetivo > this.nivelSuave ? 0.25 : 0.06);
    return this.nivelSuave;
  }

  // ───────────────────────── Audio con la pantalla bloqueada ─────────────────────────

  /**
   * iPhone, modo Enfoque: encamina la salida por un elemento <audio>, que el sistema trata
   * como reproducción multimedia y deja sonar con la pantalla bloqueada. Añade algo de
   * latencia, así que solo se activa fuera de las partidas.
   */
  modoFondo(activo: boolean): void {
    const n = this.nodos;
    if (!n) return;
    try {
      if (activo && !this.audioFondo) {
        const destino = n.ctx.createMediaStreamDestination();
        n.limitador.disconnect(n.ctx.destination);
        n.limitador.connect(destino);
        const audio = new Audio();
        audio.srcObject = destino.stream;
        audio.setAttribute('playsinline', '');
        void audio.play().catch(() => undefined);
        this.audioFondo = audio;
      } else if (!activo && this.audioFondo) {
        this.audioFondo.pause();
        this.audioFondo.srcObject = null;
        this.audioFondo = null;
        n.limitador.disconnect();
        n.limitador.connect(n.analizador);
        n.limitador.connect(n.ctx.destination);
      }
    } catch (e) {
      console.warn('No se ha podido cambiar el modo de audio en segundo plano', e);
    }
  }
}

/** Instancia única del motor de audio. */
export const audio = new MotorAudio();
