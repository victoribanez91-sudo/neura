/**
 * Punto de entrada del hilo de audio (AudioWorklet). Registra los cuatro procesadores:
 *
 *   neura-ambiente   capa de ambiente, con fundido cruzado entre ambientes.
 *   neura-musica     compositor de música adaptativa.
 *   neura-sinte      efectos de sonido y estímulos auditivos (inicio con precisión de muestra).
 *   neura-limitador  limitador maestro.
 *
 * Los tres primeros tienen dos salidas estéreo: la directa y el envío a la reverberación.
 * Este archivo no importa nada del hilo principal: solo DSP puro.
 */
import type { MensajeAmbiente, MensajeMusica, MensajeSinte } from '../tipos';
import { NIVEL_AMBIENTE, crearAmbiente } from './ambientes';
import type { Generador } from './ambientes1';
import { Compositor } from './compositor';
import { Limitador } from './limitador';
import { Sinte } from './sinte';

// Globales del ámbito del worklet (TypeScript no los trae en sus tipos del DOM).
interface ProcesadorBase {
  readonly port: MessagePort;
}
declare const AudioWorkletProcessor: { new (): ProcesadorBase };
declare function registerProcessor(nombre: string, clase: new () => ProcesadorBase): void;
declare const sampleRate: number;
declare const currentFrame: number;

const MAX = 2048;
const MEDIO_PI = Math.PI / 2;

function semillaDeArranque(): number {
  return (Math.floor(Math.random() * 0x7fffffff) | 1) >>> 0;
}

// ───────────────────────────── Ambiente ─────────────────────────────

interface Capa {
  gen: Generador;
  nivel: number;
  /** Avance del fundido 0..1 y hacia dónde va. */
  g: number;
  objetivo: 0 | 1;
  paso: number;
}

class ProcesadorAmbiente extends AudioWorkletProcessor {
  private capas: Capa[] = [];
  private tonica = 50;
  private readonly tL = new Float32Array(MAX);
  private readonly tR = new Float32Array(MAX);
  private readonly tEL = new Float32Array(MAX);
  private readonly tER = new Float32Array(MAX);

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<MensajeAmbiente>) => this.recibir(e.data);
  }

  private recibir(m: MensajeAmbiente): void {
    if (m.tipo === 'tonica') {
      this.tonica = m.nota;
      for (const c of this.capas) c.gen.tonica?.(m.nota);
      return;
    }
    const paso = 1 / Math.max(64, m.fundido * sampleRate);
    for (const c of this.capas) {
      c.objetivo = 0;
      c.paso = paso;
    }
    // Como mucho tres capas a la vez: si hay más cambios seguidos, cae la más apagada.
    while (this.capas.length > 2) {
      let menor = 0;
      for (let i = 1; i < this.capas.length; i++) if (this.capas[i]!.g < this.capas[menor]!.g) menor = i;
      this.capas.splice(menor, 1);
    }
    if (m.ambiente) {
      const gen = crearAmbiente(m.ambiente, sampleRate, m.semilla || semillaDeArranque());
      gen.tonica?.(this.tonica);
      this.capas.push({ gen, nivel: NIVEL_AMBIENTE[m.ambiente], g: 0, objetivo: 1, paso });
    }
  }

  process(_entradas: Float32Array[][], salidas: Float32Array[][]): boolean {
    if (this.capas.length === 0) return true;
    const L = salidas[0]![0]!;
    const R = salidas[0]![1] ?? L;
    const EL = salidas[1]?.[0];
    const ER = salidas[1]?.[1] ?? EL;
    const n = Math.min(L.length, MAX);
    const { tL, tR, tEL, tER } = this;

    for (let k = this.capas.length - 1; k >= 0; k--) {
      const c = this.capas[k]!;
      c.gen.procesar(tL, tR, tEL, tER, n);
      // Fundido de igual potencia, interpolado dentro del bloque.
      const g0 = Math.sin(c.g * MEDIO_PI) * c.nivel;
      let g = c.g + (c.objetivo === 1 ? c.paso : -c.paso) * n;
      g = g < 0 ? 0 : g > 1 ? 1 : g;
      c.g = g;
      const g1 = Math.sin(g * MEDIO_PI) * c.nivel;
      const dg = (g1 - g0) / n;
      let gan = g0;
      for (let i = 0; i < n; i++) {
        L[i] = L[i]! + tL[i]! * gan;
        if (R !== L) R[i] = R[i]! + tR[i]! * gan;
        if (EL) EL[i] = EL[i]! + tEL[i]! * gan;
        if (ER && ER !== EL) ER[i] = ER[i]! + tER[i]! * gan;
        gan += dg;
      }
      if (c.objetivo === 0 && g <= 0) this.capas.splice(k, 1);
    }
    return true;
  }
}

// ───────────────────────────── Música ─────────────────────────────

class ProcesadorMusica extends AudioWorkletProcessor {
  private readonly compositor = new Compositor(sampleRate, semillaDeArranque());
  private readonly tEL = new Float32Array(MAX);
  private readonly tER = new Float32Array(MAX);
  private readonly tR = new Float32Array(MAX);
  private activo = false;
  /** Bloques que quedan por procesar tras parar (para que las colas se apaguen solas). */
  private cola = 0;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<MensajeMusica>) => this.recibir(e.data);
  }

  private recibir(m: MensajeMusica): void {
    const c = this.compositor;
    switch (m.tipo) {
      case 'perfil':
        c.ponerPerfil(m.perfil);
        this.activo = m.perfil !== 'ninguna';
        this.cola = Math.ceil((8 * sampleRate) / 128);
        break;
      case 'parametros':
        c.parametros(m.intensidad, m.tension, m.bpm);
        break;
      case 'tonica':
        c.ponerTonica(m.nota);
        break;
      case 'final':
        c.final();
        break;
      case 'reiniciar':
        c.reiniciar();
        break;
      case 'color':
        c.cambioDeColor();
        break;
    }
  }

  process(_entradas: Float32Array[][], salidas: Float32Array[][]): boolean {
    if (!this.activo) {
      if (this.cola <= 0) return true;
      this.cola--;
    }
    const L = salidas[0]![0]!;
    const R = salidas[0]![1] ?? this.tR;
    const EL = salidas[1]?.[0] ?? this.tEL;
    const ER = salidas[1]?.[1] ?? this.tER;
    this.compositor.procesar(L, R, EL, ER, Math.min(L.length, MAX));
    return true;
  }
}

// ───────────────────────────── Efectos ─────────────────────────────

class ProcesadorSinte extends AudioWorkletProcessor {
  private readonly sinte = new Sinte(sampleRate, 28, semillaDeArranque());
  private readonly tEL = new Float32Array(MAX);
  private readonly tER = new Float32Array(MAX);
  private readonly tR = new Float32Array(MAX);

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<MensajeSinte>) => this.recibir(e.data);
  }

  private recibir(m: MensajeSinte): void {
    if (m.tipo === 'callar') {
      this.sinte.soltarTodo(m.r);
      return;
    }
    // `cuando` viene en segundos del reloj del contexto; aquí se pasa a muestras absolutas.
    const base = m.cuando > 0 ? Math.round(m.cuando * sampleRate) : currentFrame;
    for (const nota of m.notas) {
      const inicio = base + Math.round((nota.t ?? 0) * sampleRate);
      this.sinte.nota(nota, inicio > currentFrame ? inicio : currentFrame);
    }
  }

  process(_entradas: Float32Array[][], salidas: Float32Array[][]): boolean {
    if (this.sinte.sonando() === 0) return true;
    const L = salidas[0]![0]!;
    const R = salidas[0]![1] ?? this.tR;
    const EL = salidas[1]?.[0] ?? this.tEL;
    const ER = salidas[1]?.[1] ?? this.tER;
    this.sinte.procesar(L, R, EL, ER, Math.min(L.length, MAX), currentFrame);
    return true;
  }
}

// ───────────────────────────── Limitador ─────────────────────────────

class ProcesadorLimitador extends AudioWorkletProcessor {
  private readonly limitador = new Limitador(sampleRate);

  process(entradas: Float32Array[][], salidas: Float32Array[][]): boolean {
    const entrada = entradas[0];
    const salida = salidas[0]!;
    const L = salida[0]!;
    this.limitador.procesar(entrada?.[0], entrada?.[1], L, salida[1], L.length);
    return true;
  }
}

registerProcessor('neura-ambiente', ProcesadorAmbiente);
registerProcessor('neura-musica', ProcesadorMusica);
registerProcessor('neura-sinte', ProcesadorSinte);
registerProcessor('neura-limitador', ProcesadorLimitador);
