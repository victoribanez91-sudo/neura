/**
 * Compositor de música adaptativa. Corre entero en el hilo de audio: compone y toca a la
 * vez, sin depender de temporizadores del hilo principal (por eso sigue sonando bien con
 * la ventana en segundo plano).
 *
 * La música es generativa —nunca se repite— y se organiza por capas que entran y salen
 * según tres parámetros que le manda el juego:
 *
 *   intensidad (0..1)  racha + dificultad: más capas, más brillo, más densidad.
 *   tension    (0..1)  últimos 10 segundos: pulso agudo, platos y un "riser" de ruido.
 *   bpm                tempo del perfil rítmico (sube con la dificultad).
 *
 * Perfiles (uno por familia de juegos):
 *   pads      Memoria: acordes cálidos y lentos, sin melodía.
 *   drone     Atención: tónica y quinta sostenidas, casi inmóviles.
 *   pulso     Velocidad: bombo, bajo, arpegio y platos sobre rejilla de semicorcheas.
 *   texturas  Flexibilidad: timbres que cambian de color poco a poco.
 *   piano     Razonamiento: piano eléctrico suave con frases generativas.
 *
 * Al terminar la partida, `final()` resuelve en el acorde de tónica.
 */
import { escalaDePerfil, grado, type PerfilMusica } from '../tonalidad';
import { Ruido, midiAHz } from './dsp';
import { ONDA_RUIDO, ONDA_SENO, ONDA_SIERRA, ONDA_TRIANGULO, Sinte, type Nota } from './sinte';

const VOCES = 44;
const MAX_BLOQUE = 2048;

type Transiciones = Record<number, readonly (readonly [number, number])[]>;

/** Hacia qué acorde (grado) se puede ir desde cada uno, con su probabilidad. */
const TRANSICION_MAYOR: Transiciones = {
  0: [[3, 0.4], [5, 0.3], [4, 0.3]],
  1: [[4, 0.6], [3, 0.4]],
  3: [[0, 0.5], [4, 0.3], [1, 0.2]],
  4: [[0, 0.5], [5, 0.3], [3, 0.2]],
  5: [[3, 0.5], [4, 0.3], [1, 0.2]],
};

const TRANSICION_MENOR: Transiciones = {
  0: [[3, 0.4], [6, 0.3], [4, 0.15], [2, 0.15]],
  2: [[3, 0.5], [6, 0.5]],
  3: [[0, 0.6], [6, 0.4]],
  4: [[0, 0.7], [3, 0.3]],
  6: [[0, 0.5], [3, 0.3], [2, 0.2]],
};

const PATRON_ARPEGIO = [0, 2, 4, 7, 4, 2, 5, 4];

/**
 * Ganancia de salida de cada perfil, calibrada midiendo el nivel medio (RMS) para que
 * todos queden en la misma zona al cambiar de juego (ver pruebas/audio).
 */
const GANANCIA_PERFIL: Record<PerfilMusica, number> = {
  ninguna: 1,
  pads: 1.6,
  drone: 0.7,
  pulso: 1,
  texturas: 2.6,
  piano: 1.3,
};

export class Compositor {
  private readonly fs: number;
  private readonly az: Ruido;
  private readonly sinte: Sinte;

  private perfil: PerfilMusica = 'ninguna';
  private escala: readonly number[] = escalaDePerfil('pads');
  private tonica = 50;
  private finalizado = false;

  private intObjetivo = 0.3;
  private tensObjetivo = 0;
  private bpmObjetivo = 110;
  private intens = 0.3;
  private tension = 0;
  private bpm = 110;

  /** Reloj propio, en muestras. */
  private muestra = 0;
  /** Muestra del suceso que se está programando ahora mismo. */
  private ahora = 0;
  private sigPaso = 0;
  private paso = 0;
  private acorde = 0;

  private tAcorde = 0;
  private tDrone = 0;
  private tTextura = 0;
  private tBrillo = 0;
  private tPulso = 0;
  private color = 0.5;
  private riser = false;

  private gradoMelodia = 9;
  private frase = 4;
  private silencio = 2;

  // Eco estéreo cruzado.
  private readonly ecoL: Float32Array;
  private readonly ecoR: Float32Array;
  private readonly XL = new Float32Array(MAX_BLOQUE);
  private readonly XR = new Float32Array(MAX_BLOQUE);
  private posEco = 0;
  private retardoEco: number;
  private fbL = 0;
  private fbR = 0;
  private gan = 1;
  private ganObjetivo = 1;

  // Timbres: objetos reutilizados (tocar una nota no reserva memoria).
  private readonly tPad: Nota = { frec: 220, dur: 6, vel: 0.05, onda: ONDA_SIERRA, desafino: 9, corte: 900, corteIni: 320, tCorte: 2.5, q: 0.8, a: 2.2, d: 2, s: 0.8, r: 3.5, rev: 0.45, pan: 0 };
  private readonly tSub: Nota = { frec: 55, dur: 6, vel: 0.1, onda: ONDA_SENO, parcial: 0.25, parcialRazon: 2, a: 2, d: 1, s: 0.9, r: 3.5, rev: 0.1, pan: 0 };
  private readonly tBrillo2: Nota = { frec: 880, dur: 0.4, vel: 0.03, onda: ONDA_SENO, fm: 2.2, fmRazon: 3.01, fmCaida: 0.6, fmFinal: 0.08, a: 0.005, d: 2.6, s: 0, r: 2.6, rev: 0.9, eco: 0.4, pan: 0 };
  private readonly tBajo: Nota = { frec: 55, dur: 0.14, vel: 0.22, onda: ONDA_SIERRA, corte: 200, corteIni: 1400, tCorte: 0.09, q: 1.6, a: 0.004, d: 0.18, s: 0.25, r: 0.08, rev: 0.04, pan: 0 };
  private readonly tArp: Nota = { frec: 440, dur: 0.08, vel: 0.08, onda: ONDA_TRIANGULO, parcial: 0.22, parcialRazon: 2, a: 0.003, d: 0.13, s: 0, r: 0.1, rev: 0.22, eco: 0.5, pan: 0 };
  private readonly tBombo: Nota = { frec: 50, dur: 0.1, vel: 0.36, onda: ONDA_SENO, barrido: 30, tBarrido: 0.055, a: 0.002, d: 0.17, s: 0, r: 0.08, rev: 0.02, pan: 0 };
  private readonly tPlato: Nota = { frec: 7200, dur: 0.012, vel: 0.04, onda: ONDA_SENO, fm: 9, fmRazon: 1.483, fmCaida: 1, fmFinal: 1, a: 0.001, d: 0.028, s: 0, r: 0.02, rev: 0.08, pan: 0.3 };
  private readonly tPiano: Nota = { frec: 440, dur: 0.8, vel: 0.14, onda: ONDA_SENO, fm: 1.7, fmRazon: 1, fmCaida: 0.3, fmFinal: 0.12, parcial: 0.05, parcialRazon: 4, a: 0.003, d: 1.6, s: 0, r: 0.45, rev: 0.36, eco: 0.12, pan: 0 };
  private readonly tCampana: Nota = { frec: 660, dur: 0.6, vel: 0.05, onda: ONDA_SENO, fm: 3, fmRazon: 2.41, fmCaida: 1.2, fmFinal: 0.15, a: 0.02, d: 3, s: 0, r: 3, rev: 0.8, eco: 0.5, pan: 0 };
  private readonly tSoplo: Nota = { frec: 1, dur: 2.5, vel: 0.03, onda: ONDA_RUIDO, corte: 2600, corteIni: 300, tCorte: 2, q: 2.5, a: 1.6, d: 1, s: 0.7, r: 2.6, rev: 0.6, pan: 0 };
  private readonly tSuave: Nota = { frec: 440, dur: 3, vel: 0.05, onda: ONDA_TRIANGULO, desafino: 6, corte: 1800, corteIni: 600, tCorte: 1.5, q: 0.7, a: 1.4, d: 1.5, s: 0.7, r: 3, rev: 0.6, eco: 0.2, pan: 0 };
  private readonly tSubida: Nota = { frec: 1, dur: 9.2, vel: 0.05, onda: ONDA_RUIDO, corte: 7500, corteIni: 260, tCorte: 5.5, q: 3, a: 8.5, d: 0.5, s: 1, r: 0.35, rev: 0.3, pan: 0 };

  constructor(fs: number, semilla: number) {
    this.fs = fs;
    this.az = new Ruido(semilla);
    this.sinte = new Sinte(fs, VOCES, semilla * 7 + 1);
    const tam = Math.ceil(fs * 1.2);
    this.ecoL = new Float32Array(tam);
    this.ecoR = new Float32Array(tam);
    this.retardoEco = Math.floor(fs * 0.4);
  }

  // ───────────────────────────── Órdenes ─────────────────────────────

  /** Cambia de perfil con transición suave (las notas que suenan se apagan solas). */
  ponerPerfil(perfil: PerfilMusica): void {
    if (perfil === this.perfil && !this.finalizado) return;
    this.sinte.soltarTodo(1.8);
    this.perfil = perfil;
    this.escala = escalaDePerfil(perfil);
    if (perfil !== 'ninguna') this.ganObjetivo = GANANCIA_PERFIL[perfil];
    this.reiniciarEstado();
    if (perfil === 'pulso') {
      this.bpm = this.bpmObjetivo;
      // Eco a corchea con puntillo del tempo de entrada.
      this.retardoEco = Math.min(this.ecoL.length - 1, Math.floor((this.fs * 60 * 0.75) / this.bpm));
    } else {
      this.retardoEco = Math.floor(this.fs * 0.42);
    }
  }

  /** Vuelve a empezar tras un `final()` sin cambiar de perfil (siguiente partida). */
  reiniciar(): void {
    if (!this.finalizado) return;
    this.reiniciarEstado();
  }

  private reiniciarEstado(): void {
    this.finalizado = false;
    this.paso = 0;
    this.acorde = 0;
    this.sigPaso = this.muestra + Math.floor(0.35 * this.fs);
    this.tAcorde = 0.3;
    this.tDrone = 0.2;
    this.tTextura = 0.6;
    this.tBrillo = 3;
    this.tPulso = 0;
    this.riser = false;
    this.gradoMelodia = 9;
    this.frase = 3 + this.az.indice(4);
    this.silencio = 2;
  }

  parametros(intensidad: number, tension: number, bpm: number): void {
    this.intObjetivo = intensidad < 0 ? 0 : intensidad > 1 ? 1 : intensidad;
    this.tensObjetivo = tension < 0 ? 0 : tension > 1 ? 1 : tension;
    this.bpmObjetivo = bpm < 60 ? 60 : bpm > 170 ? 170 : bpm;
  }

  ponerTonica(nota: number): void {
    this.tonica = nota;
  }

  /** Cambio de "color" (lo usa Flexibilidad cuando cambia la regla del juego). */
  cambioDeColor(): void {
    this.color = this.az.uni();
    if (this.perfil === 'texturas' && !this.finalizado) {
      this.ahora = this.muestra;
      this.campana(this.acorde + 4 + this.az.indice(5), 0.05, this.az.entre(-0.6, 0.6));
    }
  }

  /** Resolución musical: bajo en la tónica y arpegio ascendente del acorde de reposo. */
  final(): void {
    if (this.perfil === 'ninguna' || this.finalizado) return;
    this.finalizado = true;
    this.sinte.soltarTodo(1.1);
    this.ahora = this.muestra;
    const t = this.tSub;
    t.frec = this.hz(-12);
    t.dur = 1.6;
    t.vel = 0.16;
    this.tocar(t, 0);
    const grados = [0, 4, 7, 8, 9];
    for (let k = 0; k < grados.length; k++) {
      const b = this.tBrillo2;
      b.frec = this.hz(grado(this.escala, grados[k]!));
      b.vel = 0.085 - k * 0.008;
      b.pan = -0.5 + k * 0.25;
      b.dur = 0.5;
      this.tocar(b, 0.05 + k * 0.095);
    }
    const p = this.tPad;
    for (let k = 0; k < 3; k++) {
      p.frec = this.hz(grado(this.escala, k * 2));
      p.dur = 1.2;
      p.vel = 0.035;
      p.pan = -0.4 + k * 0.4;
      p.corte = 1400;
      this.tocar(p, 0.02);
    }
  }

  // ───────────────────────────── Utilidades ─────────────────────────────

  private hz(semitonos: number): number {
    return midiAHz(this.tonica + semitonos);
  }

  private tocar(n: Nota, retardo: number): void {
    this.sinte.nota(n, this.ahora + Math.floor(retardo * this.fs));
  }

  private cambiarAcorde(): void {
    const tabla = this.perfil === 'pulso' ? TRANSICION_MENOR : TRANSICION_MAYOR;
    const opciones = tabla[this.acorde] ?? tabla[0]!;
    let r = this.az.uni();
    for (let k = 0; k < opciones.length; k++) {
      const o = opciones[k]!;
      r -= o[1];
      if (r <= 0) {
        this.acorde = o[0];
        return;
      }
    }
    this.acorde = opciones[0]![0];
  }

  /** Acorde de colchón (tres notas) con el timbre de pad. */
  private colchon(dur: number, vel: number, brillo: number): void {
    const p = this.tPad;
    for (let k = 0; k < 3; k++) {
      p.frec = this.hz(grado(this.escala, this.acorde + k * 2));
      p.dur = dur;
      p.vel = vel * (k === 0 ? 1 : 0.8);
      p.pan = -0.45 + k * 0.45;
      p.corte = brillo;
      this.tocar(p, k * 0.05);
    }
  }

  private campana(g: number, vel: number, pan: number): void {
    const c = this.tCampana;
    c.frec = this.hz(grado(this.escala, g) + 12);
    c.vel = vel;
    c.pan = pan;
    c.fmRazon = 1.41 + this.color * 2.3;
    c.fm = 1.5 + this.color * 2.5;
    this.tocar(c, 0);
  }

  // ─────────────────────── Perfiles sin rejilla ───────────────────────

  private libre(dt: number): void {
    const I = this.intens;
    const az = this.az;

    if (this.perfil === 'pads') {
      this.tAcorde -= dt;
      if (this.tAcorde <= 0) {
        const periodo = az.entre(6.5, 9.5);
        this.tAcorde = periodo;
        if (this.paso++ > 0) this.cambiarAcorde();
        this.colchon(periodo + 1.5, 0.05 + 0.03 * I, 600 + 1100 * I);
        if (I > 0.7) {
          const s = this.tSub;
          s.frec = this.hz(grado(this.escala, this.acorde) - 12);
          s.dur = periodo;
          s.vel = 0.06 + 0.06 * (I - 0.7);
          this.tocar(s, 0);
        }
      }
      this.tBrillo -= dt;
      if (this.tBrillo <= 0) {
        this.tBrillo = az.entre(2.5, 7) / (0.4 + I);
        if (I > 0.35) {
          const b = this.tBrillo2;
          b.frec = this.hz(grado(this.escala, this.acorde + 2 * az.indice(4)) + 12);
          b.vel = 0.018 + 0.03 * I;
          b.pan = az.entre(-0.7, 0.7);
          b.dur = 0.4;
          this.tocar(b, 0);
        }
      }
    } else if (this.perfil === 'drone') {
      this.tDrone -= dt;
      if (this.tDrone <= 0) {
        // Notas largas que se solapan: suena continuo, pero respira.
        this.tDrone = 6;
        const s = this.tSub;
        s.frec = this.hz(-12);
        s.dur = 7.5;
        s.vel = 0.12;
        this.tocar(s, 0);
        s.frec = this.hz(-5);
        s.vel = 0.07;
        this.tocar(s, 1.2);
        if (I > 0.45) {
          s.frec = this.hz(0);
          s.vel = 0.05 * (I - 0.45) * 2;
          this.tocar(s, 2.4);
        }
        if (I > 0.75) {
          const p = this.tSuave;
          p.frec = this.hz(7);
          p.dur = 5;
          p.vel = 0.025;
          p.pan = az.entre(-0.5, 0.5);
          this.tocar(p, 0.8);
        }
      }
    } else if (this.perfil === 'texturas') {
      // El color deriva despacio por sí solo.
      this.color += (az.uni() - 0.5) * dt * 0.06;
      if (this.color < 0) this.color = 0;
      else if (this.color > 1) this.color = 1;

      this.tAcorde -= dt;
      if (this.tAcorde <= 0) {
        this.tAcorde = az.entre(9, 14);
        if (this.paso++ > 0) this.cambiarAcorde();
        const s = this.tSuave;
        s.frec = this.hz(grado(this.escala, this.acorde) - 12);
        s.dur = this.tAcorde;
        s.vel = 0.05;
        s.pan = 0;
        s.corte = 700 + 1800 * this.color;
        this.tocar(s, 0);
      }
      this.tTextura -= dt;
      if (this.tTextura <= 0) {
        this.tTextura = az.entre(2.2, 5) / (0.55 + I);
        const tipo = az.uni();
        const pan = az.entre(-0.75, 0.75);
        if (tipo < 0.45) {
          this.campana(this.acorde + 2 * az.indice(5), 0.03 + 0.03 * I, pan);
        } else if (tipo < 0.7) {
          const s = this.tSoplo;
          s.corte = 1200 + 4200 * this.color;
          s.vel = 0.018 + 0.02 * I;
          s.pan = pan;
          this.tocar(s, 0);
        } else {
          const s = this.tSuave;
          const g = this.acorde + 2 * az.indice(4) + 2;
          s.corte = 900 + 2600 * this.color;
          s.dur = 2.8;
          s.vel = 0.035;
          s.frec = this.hz(grado(this.escala, g));
          s.pan = pan;
          this.tocar(s, 0);
          s.frec = this.hz(grado(this.escala, g + (this.color > 0.5 ? 4 : 2)));
          s.pan = -pan;
          this.tocar(s, 0.35);
        }
      }
    }

    // Tensión: un pulso agudo sobre la quinta, cada vez más rápido.
    if (this.tension > 0.04) {
      this.tPulso -= dt;
      if (this.tPulso <= 0) {
        this.tPulso = 0.5 - 0.25 * this.tension;
        const a = this.tArp;
        a.frec = this.hz(grado(this.escala, 4) + 12);
        a.vel = 0.02 + 0.06 * this.tension;
        a.pan = this.tPulso > 0.37 ? -0.3 : 0.3;
        a.dur = 0.08;
        this.tocar(a, 0);
      }
    }
  }

  // ─────────────────────────── Perfil "pulso" ───────────────────────────

  private pasoPulso(): void {
    const s = this.paso % 16;
    const compas = Math.floor(this.paso / 16);
    const I = this.intens;
    const T = this.tension;
    const az = this.az;
    const durPaso = 60 / this.bpm / 4;

    if (s === 0 && compas % 2 === 0) {
      if (this.paso > 0) this.cambiarAcorde();
      this.colchon(durPaso * 32, 0.028 + 0.012 * I, 700 + 900 * I);
    }
    const raiz = grado(this.escala, this.acorde);

    // Bombo: a negras con intensidad; con poca, solo en los tiempos 1 y 3.
    if (I > 0.1 && s % 4 === 0 && (I > 0.3 || s % 8 === 0)) {
      const b = this.tBombo;
      b.vel = 0.26 + 0.2 * I;
      this.tocar(b, 0);
    }
    // Bajo a contratiempo.
    if (I > 0.18 && s % 4 === 2) {
      const b = this.tBajo;
      b.frec = this.hz(raiz - 24 + (s === 14 && az.uni() < 0.4 ? 12 : 0));
      b.vel = 0.18 + 0.1 * I;
      b.corteIni = 700 + 1900 * I;
      this.tocar(b, 0);
    }
    // Arpegio: corcheas y, con más intensidad, semicorcheas.
    const cada = I > 0.5 ? 1 : 2;
    if (I > 0.3 && s % cada === 0) {
      const a = this.tArp;
      const g = this.acorde + PATRON_ARPEGIO[Math.floor(this.paso / cada) % PATRON_ARPEGIO.length]!;
      a.frec = this.hz(grado(this.escala, g) + 12);
      a.vel = (0.055 + 0.07 * I) * (s % 4 === 0 ? 1.25 : 1);
      a.pan = s % 2 === 0 ? -0.45 : 0.45;
      a.dur = 0.08;
      this.tocar(a, 0);
    }
    // Platos a contratiempo de semicorchea.
    if (I > 0.6 && s % 2 === 1) {
      const p = this.tPlato;
      p.vel = 0.03 + 0.06 * (I - 0.6);
      p.pan = 0.3;
      this.tocar(p, 0);
    }
    // Frase aguda con mucha intensidad.
    if (I > 0.8 && s === 0 && compas % 4 === 2) {
      let g = this.acorde + 7 + az.indice(3);
      for (let k = 0; k < 4; k++) {
        const a = this.tArp;
        a.frec = this.hz(grado(this.escala, g) + 12);
        a.vel = 0.07;
        a.pan = 0;
        a.dur = 0.16;
        this.tocar(a, k * durPaso * 3);
        g += az.indice(3) - 1;
      }
    }
    // Tensión: platos en todas las semicorcheas y pedal agudo.
    if (T > 0.04) {
      if (s % 2 === 0 || T > 0.5) {
        const p = this.tPlato;
        p.vel = 0.02 + 0.07 * T;
        p.pan = -0.3;
        this.tocar(p, 0);
      }
      if (s % 2 === 0) {
        const a = this.tArp;
        a.frec = this.hz(grado(this.escala, 4) + 24);
        a.vel = 0.02 + 0.05 * T;
        a.pan = 0;
        a.dur = 0.06;
        this.tocar(a, 0);
      }
    }
    // El tempo se acerca poco a poco al objetivo.
    this.bpm += (this.bpmObjetivo - this.bpm) * 0.08;
  }

  // ─────────────────────────── Perfil "piano" ───────────────────────────

  private pasoPiano(): void {
    const s = this.paso % 8;
    const compas = Math.floor(this.paso / 8);
    const I = this.intens;
    const T = this.tension;
    const az = this.az;
    const p = this.tPiano;

    if (s === 0 && compas % 2 === 0) {
      if (this.paso > 0) this.cambiarAcorde();
      this.colchon((60 / this.bpm) * 8.5, 0.018, 700);
    }
    const ac = this.acorde;

    // Mano izquierda: fundamental, quinta y, a veces, décima.
    if (s === 0) {
      p.frec = this.hz(grado(this.escala, ac) - 12);
      p.vel = 0.15;
      p.dur = 1.6;
      p.pan = -0.25;
      this.tocar(p, 0);
    } else if (s === 3) {
      p.frec = this.hz(grado(this.escala, ac + 4) - 12);
      p.vel = 0.1;
      p.dur = 1.2;
      p.pan = -0.2;
      this.tocar(p, 0);
    } else if (s === 5 && az.uni() < 0.6) {
      p.frec = this.hz(grado(this.escala, ac + 9) - 12);
      p.vel = 0.09;
      p.dur = 1;
      p.pan = -0.1;
      this.tocar(p, 0);
    }

    // Mano derecha: frases por grados conjuntos con silencios entre medias.
    if (this.silencio > 0) {
      this.silencio--;
    } else if (az.uni() < 0.45 + 0.4 * I) {
      let salto = az.indice(5) - 2;
      if (salto === 0) salto = az.uni() < 0.5 ? 1 : -1;
      let g = this.gradoMelodia + salto;
      if (g < 5) g = 5 + (5 - g);
      if (g > 16) g = 16 - (g - 16);
      // En los tiempos fuertes, la melodía cae en una nota del acorde.
      if (s % 4 === 0) {
        const rel = (((g - ac) % 7) + 7) % 7;
        if (rel === 1 || rel === 3 || rel === 5) g -= 1;
        else if (rel === 6) g += 1;
      }
      this.gradoMelodia = g;
      p.frec = this.hz(grado(this.escala, g));
      p.vel = (0.1 + 0.08 * I) * az.entre(0.75, 1.1);
      p.dur = az.entre(0.5, 1.2);
      p.pan = 0.22;
      this.tocar(p, az.uni() * 0.012);
      if (--this.frase <= 0) {
        this.frase = 3 + az.indice(5);
        this.silencio = 2 + az.indice(4);
      }
    }

    if (T > 0.04) {
      p.frec = this.hz(grado(this.escala, 4) + 12);
      p.vel = 0.04 + 0.07 * T;
      p.dur = 0.2;
      p.pan = 0;
      this.tocar(p, 0);
      if (T > 0.6) this.tocar(p, 60 / this.bpm / 4);
    }
    // Tempo tranquilo, algo más vivo con la intensidad.
    this.bpm = 62 + 22 * I;
  }

  // ──────────────────────────── Procesado ────────────────────────────

  /** ESCRIBE n muestras (n ≤ 2048) en las salidas. */
  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const fs = this.fs;
    const dt = n / fs;
    for (let i = 0; i < n; i++) {
      L[i] = 0;
      R[i] = 0;
      EL[i] = 0;
      ER[i] = 0;
    }

    // Suavizado de los parámetros (≈1,2 s).
    const k = 1 - Math.exp(-dt / 1.2);
    this.intens += (this.intObjetivo - this.intens) * k;
    this.tension += (this.tensObjetivo - this.tension) * (1 - Math.exp(-dt / 0.5));

    if (this.perfil !== 'ninguna' && !this.finalizado) {
      // Subida de ruido cuando empieza la tensión final.
      if (this.tensObjetivo > 0.02 && !this.riser) {
        this.riser = true;
        this.ahora = this.muestra;
        this.tocar(this.tSubida, 0);
      } else if (this.tensObjetivo < 0.01 && this.tension < 0.02) {
        this.riser = false;
      }

      if (this.perfil === 'pulso' || this.perfil === 'piano') {
        const fin = this.muestra + n;
        while (this.sigPaso < fin) {
          this.ahora = this.sigPaso;
          if (this.perfil === 'pulso') {
            this.pasoPulso();
            this.sigPaso += (60 / this.bpm / 4) * fs;
          } else {
            this.pasoPiano();
            this.sigPaso += (60 / this.bpm / 2) * fs;
          }
          this.paso++;
        }
      } else {
        this.ahora = this.muestra;
        this.libre(dt);
      }
    }

    this.sinte.procesar(L, R, EL, ER, n, this.muestra, this.XL, this.XR);

    // Eco cruzado (ping-pong) con la realimentación suavizada.
    const tam = this.ecoL.length;
    const retardo = this.retardoEco;
    let pos = this.posEco;
    let fbL = this.fbL;
    let fbR = this.fbR;
    // La ganancia del perfil cambia con una rampa (≈0,4 s) para que no se note el salto.
    let gan = this.gan;
    const ganFinal = gan + (this.ganObjetivo - gan) * (1 - Math.exp(-dt / 0.4));
    const dGan = (ganFinal - gan) / n;
    this.gan = ganFinal;
    for (let i = 0; i < n; i++) {
      let lectura = pos - retardo;
      if (lectura < 0) lectura += tam;
      const dl = this.ecoL[lectura]!;
      const dr = this.ecoR[lectura]!;
      fbL += 0.35 * (dl - fbL);
      fbR += 0.35 * (dr - fbR);
      this.ecoL[pos] = this.XL[i]! + fbR * 0.38;
      this.ecoR[pos] = this.XR[i]! + fbL * 0.38;
      this.XL[i] = 0;
      this.XR[i] = 0;
      L[i] = (L[i]! + dl * 0.55) * gan;
      R[i] = (R[i]! + dr * 0.55) * gan;
      EL[i] = (EL[i]! + dl * 0.12) * gan;
      ER[i] = (ER[i]! + dr * 0.12) * gan;
      gan += dGan;
      if (++pos >= tam) pos = 0;
    }
    this.posEco = pos;
    this.fbL = fbL;
    this.fbR = fbR;

    this.muestra += n;
  }

  /** Voces sonando (pruebas). */
  sonando(): number {
    return this.sinte.sonando();
  }
}
