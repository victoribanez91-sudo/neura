/**
 * Ambientes de concentración (2/2): bosque con pájaros, cafetería, biblioteca, estación
 * espacial y "flujo profundo" (pad cálido). Ver `ambientes1.ts` para la interfaz común.
 */
import { BLOQUE, type Generador } from './ambientes1';
import { Marron, Rosa, Ruido, Svf, UnPolo, Vagabundo, midiAHz, panDer, panIzq, seno } from './dsp';

// ─────────────────────────────── Bosque ───────────────────────────────

interface Especie {
  fMin: number;
  fMax: number;
  /** Barrido de tono por nota (fracción de la frecuencia). */
  barrido: number;
  durMin: number;
  durMax: number;
  huecoMin: number;
  huecoMax: number;
  notasMin: number;
  notasMax: number;
  pausaMin: number;
  pausaMax: number;
  /** 0 = gorjeo libre, 1 = trino (misma nota muy rápida), 2 = dos tonos alternos. */
  tipo: 0 | 1 | 2;
  vibrato: number;
  ganancia: number;
  reverb: number;
}

const ESPECIES: readonly Especie[] = [
  // Canto melodioso y pausado (tipo mirlo).
  { fMin: 1800, fMax: 2900, barrido: 0.3, durMin: 0.12, durMax: 0.28, huecoMin: 0.04, huecoMax: 0.16, notasMin: 3, notasMax: 7, pausaMin: 4, pausaMax: 11, tipo: 0, vibrato: 0.012, ganancia: 0.5, reverb: 0.35 },
  // Dos notas alternas, insistente (tipo carbonero).
  { fMin: 3300, fMax: 4500, barrido: 0.04, durMin: 0.09, durMax: 0.13, huecoMin: 0.05, huecoMax: 0.08, notasMin: 4, notasMax: 8, pausaMin: 5, pausaMax: 14, tipo: 2, vibrato: 0, ganancia: 0.34, reverb: 0.3 },
  // Píos cortos e irregulares (tipo gorrión).
  { fMin: 2800, fMax: 4200, barrido: 0.35, durMin: 0.035, durMax: 0.07, huecoMin: 0.05, huecoMax: 0.3, notasMin: 2, notasMax: 6, pausaMin: 2, pausaMax: 7, tipo: 0, vibrato: 0, ganancia: 0.3, reverb: 0.25 },
  // Trino agudo y veloz (tipo chochín).
  { fMin: 5200, fMax: 6600, barrido: 0.08, durMin: 0.025, durMax: 0.04, huecoMin: 0.02, huecoMax: 0.035, notasMin: 9, notasMax: 20, pausaMin: 8, pausaMax: 20, tipo: 1, vibrato: 0, ganancia: 0.2, reverb: 0.3 },
  // Dos tonos graves a lo lejos (tipo cuco).
  { fMin: 640, fMax: 700, barrido: 0.02, durMin: 0.22, durMax: 0.27, huecoMin: 0.12, huecoMax: 0.16, notasMin: 2, notasMax: 2, pausaMin: 14, pausaMax: 40, tipo: 2, vibrato: 0, ganancia: 0.3, reverb: 0.7 },
];

/** Un pájaro: máquina de estados pausa → nota → hueco → nota… */
class Pajaro {
  readonly pL: number;
  readonly pR: number;
  readonly ganancia: number;
  readonly reverb: number;
  private estado = 0;
  private cuenta: number;
  private notas = 0;
  private idx = 0;
  private fase = 0;
  private faseVib = 0;
  private fIni = 0;
  private fFin = 0;
  private durNota = 1;
  private pos = 0;
  private fBase = 0;
  private fAlt = 0;
  private amp = 1;

  constructor(
    private readonly fs: number,
    private readonly az: Ruido,
    private readonly e: Especie,
    pan: number,
  ) {
    this.pL = panIzq(pan);
    this.pR = panDer(pan);
    this.ganancia = e.ganancia;
    this.reverb = e.reverb;
    this.cuenta = Math.floor(az.entre(0.5, e.pausaMax) * fs);
  }

  private frase(): void {
    const e = this.e;
    this.notas = e.notasMin + this.az.indice(e.notasMax - e.notasMin + 1);
    this.idx = 0;
    this.fBase = this.az.entre(e.fMin, e.fMax);
    this.fAlt = this.fBase * (e.tipo === 2 ? this.az.entre(0.76, 0.84) : 1);
    this.nota();
  }

  private nota(): void {
    const e = this.e;
    const az = this.az;
    let f = this.fBase;
    if (e.tipo === 0) f = this.fBase * az.entre(0.8, 1.25);
    else if (e.tipo === 2) f = this.idx % 2 === 0 ? this.fBase : this.fAlt;
    const b = e.barrido * az.entre(-1, 1);
    this.fIni = f * (1 - b * 0.5);
    this.fFin = f * (1 + b * 0.5);
    this.durNota = Math.max(8, Math.floor(az.entre(e.durMin, e.durMax) * this.fs));
    this.pos = 0;
    this.amp = az.entre(0.6, 1);
    this.estado = 1;
  }

  sig(): number {
    if (this.estado === 1) {
      const p = this.pos / this.durNota;
      let f = this.fIni + (this.fFin - this.fIni) * p;
      if (this.e.vibrato > 0) {
        this.faseVib += 32 / this.fs;
        f *= 1 + this.e.vibrato * seno(this.faseVib);
      }
      this.fase += f / this.fs;
      if (this.fase > 1024) this.fase -= 1024;
      const ventana = seno(p * 0.5);
      const y = (seno(this.fase) + 0.18 * seno(this.fase * 2)) * ventana * this.amp;
      if (++this.pos >= this.durNota) {
        this.idx++;
        if (this.idx >= this.notas) {
          this.estado = 0;
          this.cuenta = Math.floor(this.az.entre(this.e.pausaMin, this.e.pausaMax) * this.fs);
        } else {
          this.estado = 2;
          this.cuenta = Math.floor(this.az.entre(this.e.huecoMin, this.e.huecoMax) * this.fs);
        }
      }
      return y;
    }
    if (--this.cuenta <= 0) {
      if (this.estado === 0) this.frase();
      else this.nota();
    }
    return 0;
  }
}

/** Pájaro carpintero a lo lejos: ráfagas de golpes secos sobre un resonador. */
class Carpintero {
  private readonly res = new Svf();
  private espera: number;
  private golpes = 0;
  private intervalo = 1;
  private cuenta = 0;
  pL = 0.7;
  pR = 0.7;

  constructor(
    private readonly fs: number,
    private readonly az: Ruido,
  ) {
    this.res.ajustar(1150, 6, fs);
    this.espera = Math.floor(az.entre(20, 60) * fs);
  }

  sig(): number {
    let impulso = 0;
    if (this.golpes > 0) {
      if (--this.cuenta <= 0) {
        impulso = this.az.entre(0.6, 1);
        this.golpes--;
        this.cuenta = this.intervalo;
      }
    } else if (--this.espera <= 0) {
      this.espera = Math.floor(this.az.entre(35, 90) * this.fs);
      this.golpes = 8 + this.az.indice(7);
      this.intervalo = Math.floor(this.fs / this.az.entre(17, 22));
      this.cuenta = 1;
      const pan = this.az.entre(-0.8, 0.8);
      this.pL = panIzq(pan);
      this.pR = panDer(pan);
      this.res.ajustar(this.az.entre(950, 1400), 6, this.fs);
    }
    return this.res.banda(impulso);
  }
}

/** Bosque: brisa entre las hojas y varios pájaros repartidos por el espacio. */
export class Bosque implements Generador {
  private readonly az: Ruido;
  private readonly rosaL = new Rosa();
  private readonly rosaR = new Rosa();
  private readonly hojasL = new Svf();
  private readonly hojasR = new Svf();
  private readonly mL = new Marron();
  private readonly mR = new Marron();
  private readonly brisaL = new Svf();
  private readonly brisaR = new Svf();
  private readonly rafaga: Vagabundo;
  private readonly pajaros: Pajaro[] = [];
  private readonly carpintero: Carpintero;
  private g = 0.5;

  constructor(fs: number, semilla: number) {
    this.az = new Ruido(semilla);
    this.hojasL.ajustar(2100, 0.5, fs);
    this.hojasR.ajustar(2500, 0.5, fs);
    this.brisaL.ajustar(280, 0.7, fs);
    this.brisaR.ajustar(310, 0.7, fs);
    this.rafaga = new Vagabundo(this.az, 0.2, 1, 4, 12, fs / BLOQUE);
    const panes = [-0.55, 0.65, 0.15, -0.85, 0.4, -0.2, 0.85];
    // Siete voces: las cinco especies y dos repetidas en otro punto del estéreo.
    const reparto = [0, 1, 2, 3, 4, 2, 0];
    for (let k = 0; k < reparto.length; k++) {
      this.pajaros.push(new Pajaro(fs, new Ruido(semilla * (k + 3) + 101 * k), ESPECIES[reparto[k]!]!, panes[k]!));
    }
    this.carpintero = new Carpintero(fs, new Ruido(semilla * 53 + 9));
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const gDestino = this.rafaga.paso();
    let g = this.g;
    const dg = (gDestino - g) / n;
    const pajaros = this.pajaros;
    for (let i = 0; i < n; i++) {
      const wl = this.az.sig();
      const wr = this.az.sig();
      g += dg;
      let l = this.hojasL.banda(this.rosaL.proc(wl)) * g * 0.75 + this.brisaL.bajo(this.mL.proc(wl)) * 0.7;
      let r = this.hojasR.banda(this.rosaR.proc(wr)) * g * 0.75 + this.brisaR.bajo(this.mR.proc(wr)) * 0.7;
      let el = 0;
      let er = 0;
      for (let k = 0; k < pajaros.length; k++) {
        const p = pajaros[k]!;
        const y = p.sig();
        if (y !== 0) {
          const s = y * p.ganancia * 0.16;
          l += s * p.pL;
          r += s * p.pR;
          el += s * p.pL * p.reverb;
          er += s * p.pR * p.reverb;
        }
      }
      const c = this.carpintero.sig() * 0.1;
      l += c * this.carpintero.pL;
      r += c * this.carpintero.pR;
      el += c * this.carpintero.pL * 0.5;
      er += c * this.carpintero.pR * 0.5;

      L[i] = l * 0.6;
      R[i] = r * 0.6;
      EL[i] = el * 0.6;
      ER[i] = er * 0.6;
    }
    this.g = g;
  }
}

// ────────────────────────────── Cafetería ─────────────────────────────

/** Formantes (Hz) de las cinco vocales del español. */
const VOCALES: readonly (readonly [number, number, number])[] = [
  [750, 1300, 2500],
  [450, 1900, 2550],
  [300, 2250, 3000],
  [500, 950, 2500],
  [320, 800, 2400],
];

/**
 * Una persona hablando a lo lejos: fuente glotal (diente de sierra suavizado) por tres
 * filtros de formantes que saltan de vocal en vocal, con ritmo de sílabas, frases y
 * pausas. No dice nada inteligible: de varias a la vez sale el murmullo de fondo.
 */
class Hablante {
  private readonly f1 = new Svf();
  private readonly f2 = new Svf();
  private readonly f3 = new Svf();
  private readonly fuente: UnPolo;
  private readonly lejos: UnPolo;
  private fase = 0;
  private f0 = 120;
  private estado = 0;
  private cuenta: number;
  private silabas = 0;
  private total = 1;
  private env = 0;
  private envDestino = 0;
  private readonly kEnv: number;

  constructor(
    private readonly fs: number,
    private readonly az: Ruido,
    private readonly f0Base: number,
    private readonly escala: number,
    readonly pL: number,
    readonly pR: number,
    readonly ganancia: number,
  ) {
    this.fuente = new UnPolo(900, fs);
    this.lejos = new UnPolo(2300, fs);
    this.kEnv = 1 - Math.exp(-1 / (0.018 * fs));
    this.cuenta = Math.floor(az.entre(0.2, 4) * fs);
  }

  private silaba(): void {
    const az = this.az;
    const v = VOCALES[az.indice(VOCALES.length)]!;
    this.f1.ajustar(v[0] * this.escala, 6, this.fs);
    this.f2.ajustar(v[1] * this.escala, 9, this.fs);
    this.f3.ajustar(v[2] * this.escala, 10, this.fs);
    const progreso = 1 - this.silabas / this.total;
    this.f0 = this.f0Base * (1.08 - 0.16 * progreso) * az.entre(0.95, 1.07);
    this.envDestino = az.entre(0.55, 1);
    this.cuenta = Math.floor(az.entre(0.09, 0.19) * this.fs);
    this.estado = 1;
  }

  sig(): number {
    if (--this.cuenta <= 0) {
      if (this.estado === 0) {
        this.total = 4 + this.az.indice(13);
        this.silabas = this.total;
        this.silaba();
      } else if (this.estado === 1) {
        // Cierre breve entre sílabas (la consonante).
        this.silabas--;
        this.envDestino = this.silabas > 0 ? 0.1 : 0;
        this.cuenta = Math.floor(this.az.entre(0.03, 0.075) * this.fs);
        this.estado = 2;
      } else if (this.silabas > 0) {
        this.silaba();
      } else {
        this.estado = 0;
        this.envDestino = 0;
        this.cuenta = Math.floor(this.az.entre(0.5, 3.6) * this.fs);
      }
    }
    this.env += (this.envDestino - this.env) * this.kEnv;
    if (this.env < 1e-4 && this.estado === 0) return 0;

    this.fase += this.f0 / this.fs;
    if (this.fase >= 1) this.fase -= 1;
    const x = (this.fuente.proc(2 * this.fase - 1) + this.az.sig() * 0.04) * this.env;
    const y = this.f1.banda(x) + this.f2.banda(x) * 0.55 + this.f3.banda(x) * 0.22;
    return this.lejos.proc(y) * 0.11;
  }
}

/** Tintineo de taza o cucharilla: tres parciales inarmónicos que se apagan rápido. */
class Tintineo {
  private readonly fase = new Float32Array(3);
  private readonly frec = new Float32Array(3);
  private readonly amp = new Float32Array(3);
  private readonly cae = new Float32Array(3);
  pL = 0.7;
  pR = 0.7;

  constructor(
    private readonly fs: number,
    private readonly az: Ruido,
  ) {}

  golpear(fuerza: number): void {
    const f = this.az.entre(1700, 3400);
    const razones = [1, 2.76, 5.4];
    const taus = [0.09, 0.05, 0.028];
    for (let k = 0; k < 3; k++) {
      this.fase[k] = 0;
      this.frec[k] = (f * razones[k]!) / this.fs;
      this.amp[k] = (fuerza * (k === 0 ? 1 : 0.5)) / (k + 1);
      this.cae[k] = Math.exp(-1 / (taus[k]! * this.az.entre(0.8, 1.6) * this.fs));
    }
    const pan = this.az.entre(-0.8, 0.8);
    this.pL = panIzq(pan);
    this.pR = panDer(pan);
  }

  sig(): number {
    if (this.amp[0]! < 1e-4) return 0;
    let y = 0;
    for (let k = 0; k < 3; k++) {
      const fase = this.fase[k]! + this.frec[k]!;
      this.fase[k] = fase;
      y += seno(fase) * this.amp[k]!;
      this.amp[k] = this.amp[k]! * this.cae[k]!;
    }
    return y;
  }
}

/** Cafetería tranquila: murmullo de conversaciones, tazas y, a ratos, la cafetera. */
export class Cafeteria implements Generador {
  private readonly az: Ruido;
  private readonly hablantes: Hablante[] = [];
  private readonly tintineos: Tintineo[] = [];
  private readonly mL = new Marron();
  private readonly mR = new Marron();
  private readonly salaL = new Svf();
  private readonly salaR = new Svf();
  private readonly vapor = new Svf();
  private readonly envVapor: UnPolo;
  private vaporDestino = 0;
  private esperaVapor: number;
  private duraVapor = 0;
  private esperaTaza: number;
  private segundaTaza = 0;

  constructor(
    private readonly fs: number,
    semilla: number,
  ) {
    this.az = new Ruido(semilla);
    this.salaL.ajustar(260, 0.7, fs);
    this.salaR.ajustar(300, 0.7, fs);
    this.vapor.ajustar(3600, 0.9, fs);
    this.envVapor = new UnPolo(1.2, fs);
    this.esperaVapor = this.az.entre(25, 70);
    this.esperaTaza = this.az.entre(2, 7);

    // Ocho personas: cuatro voces graves y cuatro agudas, a distintas distancias.
    const f0 = [102, 118, 96, 131, 188, 205, 176, 221];
    const pan = [-0.75, 0.6, 0.2, -0.3, 0.85, -0.55, 0.05, -0.9];
    const dist = [1, 0.55, 0.38, 0.6, 0.9, 0.4, 0.5, 0.34];
    for (let k = 0; k < f0.length; k++) {
      this.hablantes.push(
        new Hablante(
          fs,
          new Ruido(semilla * (k + 5) + 977 * (k + 1)),
          f0[k]!,
          k < 4 ? 1 : 1.16,
          panIzq(pan[k]!),
          panDer(pan[k]!),
          dist[k]!,
        ),
      );
    }
    this.tintineos.push(new Tintineo(fs, new Ruido(semilla * 7 + 11)));
    this.tintineos.push(new Tintineo(fs, new Ruido(semilla * 11 + 13)));
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const az = this.az;
    const dt = n / this.fs;

    this.esperaTaza -= dt;
    if (this.esperaTaza <= 0) {
      this.tintineos[0]!.golpear(az.entre(0.25, 0.8));
      this.esperaTaza = az.entre(3, 12);
      this.segundaTaza = az.uni() < 0.45 ? az.entre(0.09, 0.2) : 0;
    }
    if (this.segundaTaza > 0) {
      this.segundaTaza -= dt;
      if (this.segundaTaza <= 0) this.tintineos[1]!.golpear(az.entre(0.2, 0.6));
    }

    if (this.duraVapor > 0) {
      this.duraVapor -= dt;
      if (this.duraVapor <= 0) this.vaporDestino = 0;
    } else {
      this.esperaVapor -= dt;
      if (this.esperaVapor <= 0) {
        this.esperaVapor = az.entre(50, 130);
        this.duraVapor = az.entre(1.8, 4);
        this.vaporDestino = az.entre(0.5, 1);
      }
    }

    const hablantes = this.hablantes;
    for (let i = 0; i < n; i++) {
      const wl = az.sig();
      const wr = az.sig();
      let l = this.salaL.bajo(this.mL.proc(wl)) * 0.9;
      let r = this.salaR.bajo(this.mR.proc(wr)) * 0.9;
      let vl = 0;
      let vr = 0;
      for (let k = 0; k < hablantes.length; k++) {
        const h = hablantes[k]!;
        const y = h.sig();
        if (y !== 0) {
          vl += y * h.pL * h.ganancia;
          vr += y * h.pR * h.ganancia;
        }
      }
      const t0 = this.tintineos[0]!;
      const t1 = this.tintineos[1]!;
      const c0 = t0.sig() * 0.09;
      const c1 = t1.sig() * 0.09;
      const cl = c0 * t0.pL + c1 * t1.pL;
      const cr = c0 * t0.pR + c1 * t1.pR;
      const ev = this.envVapor.proc(this.vaporDestino);
      const vap = ev > 1e-4 ? this.vapor.banda(wl) * ev * 0.05 : 0;

      l += vl * 0.55 + cl + vap * 0.8;
      r += vr * 0.55 + cr + vap * 0.5;
      L[i] = l * 0.55;
      R[i] = r * 0.55;
      EL[i] = (vl * 0.5 + cl * 0.5 + vap * 0.4) * 0.55;
      ER[i] = (vr * 0.5 + cr * 0.5 + vap * 0.4) * 0.55;
    }
  }
}

// ────────────────────────────── Biblioteca ────────────────────────────

/**
 * Biblioteca: casi silencio. Un tono de sala muy bajo y, de tarde en tarde, una página
 * que pasa, alguien que escribe, pasos amortiguados o un libro que se apoya.
 */
export class Biblioteca implements Generador {
  private readonly az: Ruido;
  private readonly mL = new Marron();
  private readonly mR = new Marron();
  private readonly salaL = new Svf();
  private readonly salaR = new Svf();
  private readonly rosa = new Rosa();
  private readonly aire = new Svf();
  private readonly gAire: Vagabundo;
  // Página
  private readonly pagina = new Svf();
  private readonly envPagina: UnPolo;
  private esperaPagina: number;
  private tPagina = -1;
  private duraPagina = 0.4;
  private fuerzaPagina = 1;
  private pagL = 0.7;
  private pagR = 0.7;
  private rugosidad = 1;
  // Escritura
  private readonly lapiz = new Svf();
  private readonly envLapiz: UnPolo;
  private esperaLapiz: number;
  private trazos = 0;
  private cuentaTrazo = 0;
  private trazando = false;
  private lapL = 0.7;
  private lapR = 0.7;
  // Pasos
  private readonly tacon = new Svf();
  private esperaPasos: number;
  private pasos = 0;
  private totalPasos = 1;
  private cuentaPaso = 0;
  private intervaloPaso = 1;
  private fasePaso = 0;
  private frecPaso = 0;
  private ampPaso = 0;
  private panPaso0 = 0;
  private panPaso1 = 0;
  private pasL = 0.7;
  private pasR = 0.7;
  // Golpe lejano (un libro, una puerta)
  private esperaGolpe: number;
  private faseGolpe = 0;
  private ampGolpe = 0;

  constructor(
    private readonly fs: number,
    semilla: number,
  ) {
    const az = new Ruido(semilla);
    this.az = az;
    this.salaL.ajustar(190, 0.7, fs);
    this.salaR.ajustar(215, 0.7, fs);
    this.aire.ajustar(620, 0.5, fs);
    this.gAire = new Vagabundo(az, 0.5, 1, 10, 30, fs / BLOQUE);
    this.pagina.ajustar(3000, 1.2, fs);
    this.envPagina = new UnPolo(40, fs);
    this.lapiz.ajustar(4600, 2, fs);
    this.envLapiz = new UnPolo(60, fs);
    this.tacon.ajustar(900, 4, fs);
    this.esperaPagina = az.entre(4, 14);
    this.esperaLapiz = az.entre(12, 40);
    this.esperaPasos = az.entre(20, 60);
    this.esperaGolpe = az.entre(60, 140);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const az = this.az;
    const fs = this.fs;
    const dt = n / fs;
    const gAire = this.gAire.paso() * 0.05;

    // Página: un barrido de ruido de medio segundo con textura irregular.
    let envPag = 0;
    if (this.tPagina >= 0) {
      this.tPagina += dt;
      const p = this.tPagina / this.duraPagina;
      if (p >= 1) this.tPagina = -1;
      else {
        this.pagina.ajustar(1700 + 3600 * p, 1.2, fs);
        if (az.uni() < 0.35) this.rugosidad = az.entre(0.35, 1);
        envPag = Math.sin(Math.PI * p) * this.rugosidad * this.fuerzaPagina;
      }
    } else {
      this.esperaPagina -= dt;
      if (this.esperaPagina <= 0) {
        this.esperaPagina = az.entre(9, 26);
        this.tPagina = 0;
        this.duraPagina = az.entre(0.28, 0.5);
        this.fuerzaPagina = az.entre(0.5, 1);
        const pan = az.entre(-0.8, 0.8);
        this.pagL = panIzq(pan);
        this.pagR = panDer(pan);
      }
    }

    // Escritura: una serie de trazos cortos.
    let envLap = 0;
    if (this.trazos > 0) {
      this.cuentaTrazo -= dt;
      if (this.cuentaTrazo <= 0) {
        this.trazando = !this.trazando;
        if (this.trazando) this.cuentaTrazo = az.entre(0.05, 0.13);
        else {
          this.trazos--;
          this.cuentaTrazo = az.entre(0.04, 0.12);
        }
      }
      envLap = this.trazando ? 1 : 0;
    } else {
      this.esperaLapiz -= dt;
      if (this.esperaLapiz <= 0) {
        this.esperaLapiz = az.entre(25, 70);
        this.trazos = 5 + az.indice(8);
        this.trazando = false;
        this.cuentaTrazo = 0;
        const pan = az.entre(-0.7, 0.7);
        this.lapL = panIzq(pan);
        this.lapR = panDer(pan);
      }
    }

    // Pasos: golpes graves y amortiguados que cruzan la sala.
    let impulsoPaso = 0;
    if (this.pasos > 0) {
      this.cuentaPaso -= dt;
      if (this.cuentaPaso <= 0) {
        this.cuentaPaso = this.intervaloPaso * az.entre(0.94, 1.06);
        this.pasos--;
        const p = 1 - this.pasos / this.totalPasos;
        const pan = this.panPaso0 + (this.panPaso1 - this.panPaso0) * p;
        this.pasL = panIzq(pan);
        this.pasR = panDer(pan);
        this.fasePaso = 0;
        this.frecPaso = az.entre(85, 105) / fs;
        this.ampPaso = az.entre(0.6, 1);
        impulsoPaso = 0.5;
      }
    } else {
      this.esperaPasos -= dt;
      if (this.esperaPasos <= 0) {
        this.esperaPasos = az.entre(35, 100);
        this.totalPasos = 4 + az.indice(6);
        this.pasos = this.totalPasos;
        this.intervaloPaso = az.entre(0.5, 0.65);
        this.cuentaPaso = 0;
        this.panPaso0 = az.entre(-0.9, 0.9);
        this.panPaso1 = -this.panPaso0 * az.entre(0.4, 1);
      }
    }

    this.esperaGolpe -= dt;
    if (this.esperaGolpe <= 0) {
      this.esperaGolpe = az.entre(90, 200);
      this.faseGolpe = 0;
      this.ampGolpe = az.entre(0.5, 1);
    }
    const caePaso = Math.exp(-1 / (0.06 * fs));
    const caeGolpe = Math.exp(-1 / (0.14 * fs));

    for (let i = 0; i < n; i++) {
      const wl = az.sig();
      const wr = az.sig();
      const fondo = this.aire.banda(this.rosa.proc(wl)) * gAire;
      let l = this.salaL.bajo(this.mL.proc(wl)) * 0.55 + fondo;
      let r = this.salaR.bajo(this.mR.proc(wr)) * 0.55 + fondo;
      let el = 0;
      let er = 0;

      const ep = this.envPagina.proc(envPag);
      if (ep > 1e-4) {
        const y = this.pagina.banda(wr) * ep * 0.06;
        l += y * this.pagL;
        r += y * this.pagR;
        el += y * this.pagL * 0.3;
        er += y * this.pagR * 0.3;
      }
      const elp = this.envLapiz.proc(envLap);
      if (elp > 1e-4) {
        const y = this.lapiz.banda(wl) * elp * 0.012;
        l += y * this.lapL;
        r += y * this.lapR;
      }
      if (this.ampPaso > 1e-4 || impulsoPaso !== 0) {
        this.fasePaso += this.frecPaso;
        this.frecPaso *= 0.99992;
        const y = seno(this.fasePaso) * this.ampPaso * 0.1 + this.tacon.banda(i === 0 ? impulsoPaso : 0) * 0.05;
        this.ampPaso *= caePaso;
        l += y * this.pasL;
        r += y * this.pasR;
        el += y * this.pasL * 0.6;
        er += y * this.pasR * 0.6;
      }
      if (this.ampGolpe > 1e-4) {
        this.faseGolpe += 68 / fs;
        const y = seno(this.faseGolpe) * this.ampGolpe * 0.08;
        this.ampGolpe *= caeGolpe;
        l += y * 0.6;
        r += y * 0.8;
        el += y;
        er += y;
      }

      L[i] = l * 0.5;
      R[i] = r * 0.5;
      EL[i] = el * 0.5;
      ER[i] = er * 0.5;
    }
  }
}

// ─────────────────────────── Estación espacial ─────────────────────────

const RAZONES_DRONE = [1, 1.498, 2.003, 2.996, 4.01, 5.02];
const NOTAS_SONAR = [12, 19, 24, 26, 31];

/**
 * Estación espacial: un drone grave de parciales que respiran cada uno a su ritmo, el
 * zumbido de las máquinas, el aire de la ventilación y algún eco de sonar muy lejano.
 */
export class Espacio implements Generador {
  private readonly az: Ruido;
  private readonly fase = new Float64Array(RAZONES_DRONE.length);
  private readonly amp: Vagabundo[] = [];
  private readonly g = new Float32Array(RAZONES_DRONE.length);
  private readonly panL = new Float32Array(RAZONES_DRONE.length);
  private readonly panR = new Float32Array(RAZONES_DRONE.length);
  private base = 73.4;
  private notaTonica = 50;
  private readonly m = new Marron();
  private readonly zumbido = new Svf();
  private readonly rosaL = new Rosa();
  private readonly rosaR = new Rosa();
  private readonly aireL = new Svf();
  private readonly aireR = new Svf();
  private readonly fAire: Vagabundo;
  private readonly gAire: Vagabundo;
  // Sonar
  private esperaSonar: number;
  private faseSonar = 0;
  private frecSonar = 0;
  private ampSonar = 0;
  private readonly caeSonar: number;

  constructor(
    private readonly fs: number,
    semilla: number,
  ) {
    const az = new Ruido(semilla);
    this.az = az;
    const fc = fs / BLOQUE;
    for (let k = 0; k < RAZONES_DRONE.length; k++) {
      this.amp.push(new Vagabundo(az, 0.12, 1, 6, 20, fc));
      const pan = az.entre(-0.6, 0.6);
      this.panL[k] = panIzq(pan);
      this.panR[k] = panDer(pan);
      this.fase[k] = az.uni();
    }
    this.zumbido.ajustar(110, 2, fs);
    this.fAire = new Vagabundo(az, 500, 2400, 20, 50, fc);
    this.gAire = new Vagabundo(az, 0.3, 1, 8, 25, fc);
    this.esperaSonar = az.entre(8, 20);
    this.caeSonar = Math.exp(-1 / (1.1 * fs));
  }

  tonica(nota: number): void {
    this.notaTonica = nota;
    this.base = midiAHz(nota - 12);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const az = this.az;
    const fs = this.fs;
    const nPar = RAZONES_DRONE.length;
    for (let k = 0; k < nPar; k++) this.g[k] = (this.amp[k]!.paso() * 0.5) / (1 + k * 0.7);
    const fa = this.fAire.paso();
    this.aireL.ajustar(fa, 1.5, fs);
    this.aireR.ajustar(fa * 1.2, 1.5, fs);
    const ga = this.gAire.paso() * 0.16;

    this.esperaSonar -= n / fs;
    if (this.esperaSonar <= 0) {
      this.esperaSonar = az.entre(11, 38);
      this.frecSonar = midiAHz(this.notaTonica + NOTAS_SONAR[az.indice(NOTAS_SONAR.length)]!) / fs;
      this.faseSonar = 0;
      this.ampSonar = az.entre(0.4, 1);
    }
    const paso = this.base / fs;

    for (let i = 0; i < n; i++) {
      let l = 0;
      let r = 0;
      for (let k = 0; k < nPar; k++) {
        let f = this.fase[k]! + paso * RAZONES_DRONE[k]!;
        if (f >= 1) f -= 1;
        this.fase[k] = f;
        const y = seno(f) * this.g[k]!;
        l += y * this.panL[k]!;
        r += y * this.panR[k]!;
      }
      const hum = this.zumbido.banda(this.m.proc(az.sig())) * 0.35;
      l += hum + this.aireL.banda(this.rosaL.proc(az.sig())) * ga;
      r += hum + this.aireR.banda(this.rosaR.proc(az.sig())) * ga;

      let s = 0;
      if (this.ampSonar > 1e-4) {
        this.faseSonar += this.frecSonar;
        // Ataque suave de unos milisegundos para que el eco no haga clic.
        s = seno(this.faseSonar) * this.ampSonar * 0.05;
        this.ampSonar *= this.caeSonar;
      }
      L[i] = (l + s * 0.3) * 0.42;
      R[i] = (r + s * 0.3) * 0.42;
      EL[i] = (l * 0.25 + s) * 0.42;
      ER[i] = (r * 0.25 + s) * 0.42;
    }
  }
}

// ──────────────────────────── Flujo profundo ───────────────────────────

/** Acordes (semitonos sobre la tónica) entre los que deriva el pad, sin melodía. */
const ACORDES_FLUJO: readonly (readonly number[])[] = [
  [-12, 0, 7, 12, 16, 19, 23],
  [-7, 5, 12, 17, 21, 24],
  [-3, 9, 16, 21, 24, 28],
  [-5, 7, 14, 19, 24, 26],
];

const N_VOCES_FLUJO = 7;

/**
 * Flujo profundo: pad ambiental lento y cálido. Siete voces que entran y salen cada una a
 * su ritmo, eligiendo notas del acorde vigente; el acorde cambia muy despacio.
 */
export class Flujo implements Generador {
  private readonly az: Ruido;
  private notaTonica = 50;
  private acorde = 0;
  private esperaAcorde: number;
  private readonly f1 = new Float64Array(N_VOCES_FLUJO);
  private readonly f2 = new Float64Array(N_VOCES_FLUJO);
  private readonly frec = new Float32Array(N_VOCES_FLUJO);
  private readonly env = new Float32Array(N_VOCES_FLUJO);
  /** 0 descanso, 1 ataque, 2 mantenimiento, 3 caída. */
  private readonly estado = new Uint8Array(N_VOCES_FLUJO);
  private readonly cuenta = new Float32Array(N_VOCES_FLUJO);
  private readonly dur = new Float32Array(N_VOCES_FLUJO);
  private readonly pico = new Float32Array(N_VOCES_FLUJO);
  private readonly panL = new Float32Array(N_VOCES_FLUJO);
  private readonly panR = new Float32Array(N_VOCES_FLUJO);
  private readonly envSuave = new Float32Array(N_VOCES_FLUJO);
  private readonly kSuave: number;

  constructor(
    private readonly fs: number,
    semilla: number,
  ) {
    const az = new Ruido(semilla);
    this.az = az;
    this.esperaAcorde = az.entre(35, 60);
    this.kSuave = 1 - Math.exp(-1 / (0.05 * fs));
    for (let k = 0; k < N_VOCES_FLUJO; k++) {
      this.f1[k] = az.uni();
      this.f2[k] = az.uni();
      this.elegirNota(k);
      // Arranque escalonado: cada voz empieza en un punto distinto de su ciclo (sonando,
      // entrando o por entrar), para que nunca coincidan todas en silencio.
      if (k % 3 === 0) {
        this.estado[k] = 2;
        this.cuenta[k] = az.entre(2, 10);
      } else if (k % 3 === 1) {
        this.estado[k] = 1;
        this.dur[k] = az.entre(5, 9);
        this.cuenta[k] = this.dur[k]! * az.uni();
      } else {
        this.estado[k] = 0;
        this.cuenta[k] = az.entre(0, 5);
      }
    }
  }

  tonica(nota: number): void {
    this.notaTonica = nota;
  }

  private elegirNota(k: number): void {
    const ac = ACORDES_FLUJO[this.acorde]!;
    // Las dos primeras voces sostienen el grave; el resto, la parte media y alta.
    const semitonos = k < 2 ? ac[this.az.indice(2)]! : ac[1 + this.az.indice(ac.length - 1)]!;
    this.frec[k] = midiAHz(this.notaTonica + semitonos) / this.fs;
    // Voces pares a la izquierda e impares a la derecha (las graves, casi centradas): el
    // conjunto queda siempre equilibrado entre los dos oídos.
    const lado = k % 2 === 0 ? -1 : 1;
    const pan = lado * (k < 2 ? this.az.entre(0.05, 0.3) : this.az.entre(0.15, 0.7));
    this.panL[k] = panIzq(pan);
    this.panR[k] = panDer(pan);
    this.pico[k] = this.az.entre(0.55, 1) * (semitonos > 18 ? 0.55 : 1);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const az = this.az;
    const dt = n / this.fs;

    this.esperaAcorde -= dt;
    if (this.esperaAcorde <= 0) {
      this.esperaAcorde = az.entre(38, 70);
      this.acorde = (this.acorde + 1 + az.indice(ACORDES_FLUJO.length - 1)) % ACORDES_FLUJO.length;
    }

    // Envolventes a ritmo de control (son de varios segundos).
    for (let k = 0; k < N_VOCES_FLUJO; k++) {
      this.cuenta[k] = this.cuenta[k]! - dt;
      const e = this.estado[k]!;
      if (e === 0) {
        this.env[k] = 0;
        if (this.cuenta[k]! <= 0) {
          this.elegirNota(k);
          this.estado[k] = 1;
          this.dur[k] = az.entre(5, 9);
          this.cuenta[k] = this.dur[k]!;
        }
      } else if (e === 1) {
        const p = 1 - this.cuenta[k]! / this.dur[k]!;
        this.env[k] = (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, p))) * this.pico[k]!;
        if (this.cuenta[k]! <= 0) {
          this.estado[k] = 2;
          this.cuenta[k] = az.entre(6, 14);
        }
      } else if (e === 2) {
        this.env[k] = this.pico[k]!;
        if (this.cuenta[k]! <= 0) {
          this.estado[k] = 3;
          this.dur[k] = az.entre(7, 11);
          this.cuenta[k] = this.dur[k]!;
        }
      } else {
        const p = 1 - this.cuenta[k]! / this.dur[k]!;
        this.env[k] = (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, p))) * this.pico[k]!;
        if (this.cuenta[k]! <= 0) {
          this.estado[k] = 0;
          this.cuenta[k] = az.entre(0.3, 2.5);
        }
      }
    }

    for (let i = 0; i < n; i++) {
      let l = 0;
      let r = 0;
      for (let k = 0; k < N_VOCES_FLUJO; k++) {
        const objetivo = this.env[k]!;
        const e = this.envSuave[k]! + (objetivo - this.envSuave[k]!) * this.kSuave;
        this.envSuave[k] = e;
        if (e < 1e-4) continue;
        const fr = this.frec[k]!;
        let a = this.f1[k]! + fr;
        if (a >= 1) a -= 1;
        this.f1[k] = a;
        // Segunda voz ligeramente desafinada: da anchura y calidez.
        let b = this.f2[k]! + fr * 1.0035;
        if (b >= 1) b -= 1;
        this.f2[k] = b;
        // Cada oscilador tira hacia un lado: el batido entre los dos se oye como un
        // movimiento suave en el estéreo, no como un vaivén de volumen.
        const ya = (seno(a) + seno(a * 2) * 0.22) * e;
        const yb = (seno(b) * 0.7 + seno(b * 3) * 0.07) * e;
        l += (ya + yb * 0.45) * this.panL[k]!;
        r += (ya * 0.45 + yb * 1.4) * this.panR[k]!;
      }
      L[i] = l * 0.085;
      R[i] = r * 0.085;
      EL[i] = l * 0.05;
      ER[i] = r * 0.05;
    }
  }
}
