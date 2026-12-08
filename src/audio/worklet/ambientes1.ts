/**
 * Ambientes de concentración (1/2): ruidos de color y paisajes de agua, aire y fuego.
 *
 * Cada ambiente es un generador que sintetiza audio estéreo muestra a muestra. Ninguno usa
 * grabaciones ni bucles: todo sale de ruido filtrado y de pequeños sucesos aleatorios
 * (gotas, chasquidos, burbujas, ráfagas…) cuyas modulaciones nunca se repiten.
 *
 * Interfaz común: `procesar(L, R, EL, ER, n)` escribe n muestras en la salida directa
 * (L, R) y en el envío a la reverberación (EL, ER). Se llama una vez por bloque de audio,
 * y los parámetros lentos se actualizan a ese ritmo ("ritmo de control").
 */
import { Marron, Rosa, Ruido, SinContinua, Svf, UnPolo, Vagabundo, panDer, panIzq, seno } from './dsp';

export const BLOQUE = 128;

export interface Generador {
  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void;
  /** Tónica (nota MIDI) para los ambientes con contenido tonal. */
  tonica?(nota: number): void;
}

// ───────────────────────────── Ruidos de color ─────────────────────────────

/** Ruido blanco: toda la banda por igual, suavizado arriba para que no canse. */
export class RuidoBlanco implements Generador {
  private readonly a: Ruido;
  private readonly b: Ruido;
  private readonly fL: UnPolo;
  private readonly fR: UnPolo;

  constructor(fs: number, semilla: number) {
    this.a = new Ruido(semilla);
    this.b = new Ruido(semilla * 31 + 7);
    this.fL = new UnPolo(11000, fs);
    this.fR = new UnPolo(11000, fs);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    for (let i = 0; i < n; i++) {
      L[i] = this.fL.proc(this.a.sig()) * 0.2;
      R[i] = this.fR.proc(this.b.sig()) * 0.2;
      EL[i] = 0;
      ER[i] = 0;
    }
  }
}

/** Ruido rosa: misma energía por octava; más cálido que el blanco. */
export class RuidoRosa implements Generador {
  private readonly a: Ruido;
  private readonly b: Ruido;
  private readonly rL = new Rosa();
  private readonly rR = new Rosa();

  constructor(_fs: number, semilla: number) {
    this.a = new Ruido(semilla);
    this.b = new Ruido(semilla * 31 + 7);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    for (let i = 0; i < n; i++) {
      L[i] = this.rL.proc(this.a.sig()) * 0.62;
      R[i] = this.rR.proc(this.b.sig()) * 0.62;
      EL[i] = 0;
      ER[i] = 0;
    }
  }
}

/** Ruido marrón: grave y envolvente; el más usado para aislarse. Muy estable a propósito. */
export class RuidoMarron implements Generador {
  private readonly a: Ruido;
  private readonly b: Ruido;
  private readonly mL = new Marron();
  private readonly mR = new Marron();
  private readonly dL: SinContinua;
  private readonly dR: SinContinua;

  constructor(fs: number, semilla: number) {
    this.a = new Ruido(semilla);
    this.b = new Ruido(semilla * 31 + 7);
    this.dL = new SinContinua(fs);
    this.dR = new SinContinua(fs);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    for (let i = 0; i < n; i++) {
      L[i] = this.dL.proc(this.mL.proc(this.a.sig())) * 0.75;
      R[i] = this.dR.proc(this.mR.proc(this.b.sig())) * 0.75;
      EL[i] = 0;
      ER[i] = 0;
    }
  }
}

// ─────────────────────────────── Lluvia ───────────────────────────────

const N_GOTAS = 6;

/**
 * Lluvia: un lecho de ruido rosa filtrado (el "shhh" continuo) más gotas sueltas, que son
 * impulsos aleatorios que excitan resonadores agudos repartidos por el estéreo.
 * Con `fuerte` suena más densa y oscura (base de la tormenta).
 */
export class Lluvia implements Generador {
  private readonly az: Ruido;
  private readonly rosaL = new Rosa();
  private readonly rosaR = new Rosa();
  private readonly altoL = new Svf();
  private readonly altoR = new Svf();
  private readonly bajoL: UnPolo;
  private readonly bajoR: UnPolo;
  private readonly gotas: Svf[] = [];
  private readonly panL = new Float32Array(N_GOTAS);
  private readonly panR = new Float32Array(N_GOTAS);
  private readonly techoL = new Svf();
  private readonly techoR = new Svf();
  private readonly marL = new Marron();
  private readonly marR = new Marron();
  private readonly intensidad: Vagabundo;
  private readonly densidad: Vagabundo;
  private readonly gLecho: number;
  private readonly gGotas: number;
  private readonly gGrave: number;

  constructor(
    private readonly fs: number,
    semilla: number,
    fuerte = false,
  ) {
    this.az = new Ruido(semilla);
    const fc = fs / BLOQUE;
    this.altoL.ajustar(fuerte ? 320 : 520, 0.7, fs);
    this.altoR.ajustar(fuerte ? 340 : 540, 0.7, fs);
    this.bajoL = new UnPolo(fuerte ? 5200 : 7500, fs);
    this.bajoR = new UnPolo(fuerte ? 5000 : 7200, fs);
    this.techoL.ajustar(210, 0.8, fs);
    this.techoR.ajustar(230, 0.8, fs);
    for (let k = 0; k < N_GOTAS; k++) {
      const f = new Svf();
      this.gotas.push(f);
      this.afinarGota(k);
    }
    this.intensidad = new Vagabundo(this.az, 0.8, 1.15, 6, 18, fc);
    this.densidad = fuerte
      ? new Vagabundo(this.az, 150, 300, 5, 14, fc)
      : new Vagabundo(this.az, 55, 130, 6, 16, fc);
    this.gLecho = fuerte ? 1.25 : 0.9;
    this.gGotas = fuerte ? 0.2 : 0.26;
    this.gGrave = fuerte ? 0.55 : 0.22;
  }

  private afinarGota(k: number): void {
    this.gotas[k]!.ajustar(this.az.entre(1700, 7800), this.az.entre(5, 15), this.fs);
    const pan = this.az.entre(-0.95, 0.95);
    this.panL[k] = panIzq(pan);
    this.panR[k] = panDer(pan);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const az = this.az;
    const g = this.intensidad.paso();
    const pGota = this.densidad.paso() / this.fs;
    // De vez en cuando una gota cambia de timbre y de sitio.
    if (az.uni() < 0.06) this.afinarGota(az.indice(N_GOTAS));

    for (let i = 0; i < n; i++) {
      const wl = az.sig();
      const wr = az.sig();
      const lechoL = this.bajoL.proc(this.altoL.alto(this.rosaL.proc(wl)));
      const lechoR = this.bajoR.proc(this.altoR.alto(this.rosaR.proc(wr)));
      const graveL = this.techoL.bajo(this.marL.proc(wl));
      const graveR = this.techoR.bajo(this.marR.proc(wr));

      let elegido = -1;
      let impulso = 0;
      if (az.uni() < pGota) {
        elegido = az.indice(N_GOTAS);
        const a = az.uni();
        impulso = a * a * a * 3;
      }
      let gl = 0;
      let gr = 0;
      for (let k = 0; k < N_GOTAS; k++) {
        const y = this.gotas[k]!.banda(k === elegido ? impulso : 0);
        gl += y * this.panL[k]!;
        gr += y * this.panR[k]!;
      }

      L[i] = (lechoL * this.gLecho * g + gl * this.gGotas + graveL * this.gGrave) * 0.5;
      R[i] = (lechoR * this.gLecho * g + gr * this.gGotas + graveR * this.gGrave) * 0.5;
      EL[i] = gl * 0.02;
      ER[i] = gr * 0.02;
    }
  }
}

// ────────────────────────────── Tormenta ──────────────────────────────

const MAX_RETUMBOS = 4;

/** Trueno lejano: ruido marrón muy filtrado con varios "retumbos" encadenados. */
class Trueno {
  private readonly az: Ruido;
  private readonly mL = new Marron();
  private readonly mR = new Marron();
  private readonly fL = new Svf();
  private readonly fR = new Svf();
  private readonly suavizado: UnPolo;
  private espera: number;
  private activo = false;
  private t = 0;
  private duracion = 0;
  private readonly inicio = new Float32Array(MAX_RETUMBOS);
  private readonly amplitud = new Float32Array(MAX_RETUMBOS);
  private readonly caida = new Float32Array(MAX_RETUMBOS);
  private retumbos = 0;
  private pL = 0.7;
  private pR = 0.7;
  private envDestino = 0;

  constructor(
    private readonly fs: number,
    semilla: number,
  ) {
    this.az = new Ruido(semilla);
    this.suavizado = new UnPolo(6, fs);
    this.espera = this.az.entre(7, 18);
  }

  private lanzar(): void {
    const az = this.az;
    this.activo = true;
    this.t = 0;
    this.retumbos = 2 + az.indice(3);
    let t0 = 0;
    for (let k = 0; k < this.retumbos; k++) {
      this.inicio[k] = t0;
      this.amplitud[k] = az.entre(0.45, 1) * (k === 0 ? 1 : 0.75);
      this.caida[k] = az.entre(0.9, 2.6);
      t0 += az.entre(0.35, 1.5);
    }
    this.duracion = t0 + 7;
    const pan = az.entre(-0.6, 0.6);
    this.pL = panIzq(pan);
    this.pR = panDer(pan);
  }

  /** Suma n muestras de trueno a las salidas. */
  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const dt = n / this.fs;
    if (!this.activo) {
      this.espera -= dt;
      if (this.espera <= 0) this.lanzar();
      else if (this.suavizado.y < 1e-4) return;
    }
    if (this.activo) {
      this.t += dt;
      let e = 0;
      for (let k = 0; k < this.retumbos; k++) {
        const tk = this.t - this.inicio[k]!;
        if (tk >= 0) {
          const ataque = tk < 0.25 ? tk / 0.25 : 1;
          e += this.amplitud[k]! * ataque * Math.exp(-tk / this.caida[k]!);
        }
      }
      // Compresión suave: varios retumbos encadenados no deben sumar un pico desmedido.
      this.envDestino = e / (1 + 0.5 * e);
      // El trueno empieza con algo más de brillo y se va quedando en un retumbo grave.
      const corte = 70 + 330 * Math.exp(-this.t / 1.3);
      this.fL.ajustar(corte, 0.7, this.fs);
      this.fR.ajustar(corte * 1.12, 0.7, this.fs);
      if (this.t > this.duracion) {
        this.activo = false;
        this.envDestino = 0;
        this.espera = this.az.entre(18, 55);
      }
    }
    for (let i = 0; i < n; i++) {
      const env = this.suavizado.proc(this.envDestino);
      const yl = this.fL.bajo(this.mL.proc(this.az.sig())) * env * 2.1;
      const yr = this.fR.bajo(this.mR.proc(this.az.sig())) * env * 2.1;
      L[i] = L[i]! + yl * this.pL;
      R[i] = R[i]! + yr * this.pR;
      EL[i] = EL[i]! + yl * 0.35;
      ER[i] = ER[i]! + yr * 0.35;
    }
  }
}

/** Tormenta lejana: lluvia densa y oscura con truenos a lo lejos cada cierto tiempo. */
export class Tormenta implements Generador {
  private readonly lluvia: Lluvia;
  private readonly trueno: Trueno;

  constructor(fs: number, semilla: number) {
    this.lluvia = new Lluvia(fs, semilla, true);
    this.trueno = new Trueno(fs, semilla * 17 + 3);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    this.lluvia.procesar(L, R, EL, ER, n);
    this.trueno.procesar(L, R, EL, ER, n);
  }
}

// ─────────────────────────────── Viento ───────────────────────────────

/**
 * Viento en la montaña: tres bandas de ruido (rugido grave, cuerpo y silbido) cuya
 * frecuencia y volumen siguen a unas ráfagas lentas y aleatorias.
 */
export class Viento implements Generador {
  private readonly az: Ruido;
  private readonly rosaL = new Rosa();
  private readonly rosaR = new Rosa();
  private readonly graveL = new Svf();
  private readonly graveR = new Svf();
  private readonly medioL = new Svf();
  private readonly medioR = new Svf();
  private readonly silboL = new Svf();
  private readonly silboR = new Svf();
  private readonly rafaga: Vagabundo;
  private readonly rafagaLenta: Vagabundo;
  private readonly desvio: Vagabundo;
  private readonly silbido: Vagabundo;
  private gG = 0;
  private gM = 0;
  private gS = 0;

  constructor(
    private readonly fs: number,
    semilla: number,
  ) {
    this.az = new Ruido(semilla);
    const fc = fs / BLOQUE;
    this.rafaga = new Vagabundo(this.az, 0.1, 1, 2.5, 8, fc);
    this.rafagaLenta = new Vagabundo(this.az, 0.45, 1, 12, 30, fc);
    this.desvio = new Vagabundo(this.az, 0.82, 1.18, 3, 9, fc);
    this.silbido = new Vagabundo(this.az, 0, 1, 4, 13, fc);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const r = this.rafaga.paso() * this.rafagaLenta.paso();
    const d = this.desvio.paso();
    const s = this.silbido.paso();
    const fs = this.fs;
    this.graveL.ajustar(140 + 260 * r, 0.9, fs);
    this.graveR.ajustar((140 + 260 * r) * d, 0.9, fs);
    this.medioL.ajustar(420 + 900 * r * r, 2.4, fs);
    this.medioR.ajustar((420 + 900 * r * r) * d, 2.4, fs);
    this.silboL.ajustar(1000 + 1500 * r, 13, fs);
    this.silboR.ajustar((1000 + 1500 * r) * (2 - d), 13, fs);
    // Ganancias objetivo de este bloque (se interpolan para no generar escalones).
    const gG1 = 0.55 + 0.75 * r;
    const gM1 = (0.12 + 0.88 * r) * 0.36;
    const gS1 = r * r * s * 0.022;
    const paso = 1 / n;
    let gG = this.gG;
    let gM = this.gM;
    let gS = this.gS;
    const dG = (gG1 - gG) * paso;
    const dM = (gM1 - gM) * paso;
    const dS = (gS1 - gS) * paso;

    for (let i = 0; i < n; i++) {
      const wl = this.az.sig();
      const wr = this.az.sig();
      const pl = this.rosaL.proc(wl);
      const pr = this.rosaR.proc(wr);
      gG += dG;
      gM += dM;
      gS += dS;
      const l = this.graveL.banda(pl) * gG + this.medioL.banda(wl) * gM + this.silboL.banda(wl) * gS;
      const rr = this.graveR.banda(pr) * gG + this.medioR.banda(wr) * gM + this.silboR.banda(wr) * gS;
      // Un poco de mezcla cruzada: el viento no es dos fuentes separadas.
      L[i] = (l * 0.85 + rr * 0.15) * 0.9;
      R[i] = (rr * 0.85 + l * 0.15) * 0.9;
      EL[i] = l * 0.05;
      ER[i] = rr * 0.05;
    }
    this.gG = gG;
    this.gM = gM;
    this.gS = gS;
  }
}

// ──────────────────────────────── Olas ────────────────────────────────

/** Una ola: sube despacio, rompe y se retira con un siseo largo. */
class Ola {
  private readonly rosa = new Rosa();
  private readonly cuerpo = new Svf();
  private readonly espuma = new Svf();
  private readonly envCuerpo: UnPolo;
  private readonly envEspuma: UnPolo;
  private t: number;
  private periodo: number;
  private fuerza = 1;
  private pan0 = 0;
  private pan1 = 0;
  private destinoCuerpo = 0;
  private destinoEspuma = 0;
  private pL = 0.7;
  private pR = 0.7;

  constructor(
    private readonly fs: number,
    private readonly az: Ruido,
    desfase: number,
  ) {
    this.envCuerpo = new UnPolo(2.2, fs);
    this.envEspuma = new UnPolo(3, fs);
    this.espuma.ajustar(3600, 0.6, fs);
    this.periodo = az.entre(8, 13);
    this.t = this.periodo * desfase;
    this.nuevaOla();
    this.t = this.periodo * desfase;
  }

  private nuevaOla(): void {
    this.t = 0;
    this.periodo = this.az.entre(7.5, 13.5);
    this.fuerza = this.az.entre(0.55, 1);
    this.pan0 = this.az.entre(-0.7, 0.7);
    this.pan1 = this.pan0 + this.az.entre(-0.6, 0.6);
  }

  /** Suma n muestras de esta ola. `blanco` es un búfer de ruido ya generado. */
  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    this.t += n / this.fs;
    if (this.t >= this.periodo) this.nuevaOla();
    const p = this.t / this.periodo;

    // Envolvente del cuerpo de la ola.
    let e: number;
    if (p < 0.36) e = Math.pow(p / 0.36, 2.2) * 0.55;
    else if (p < 0.44) e = 0.55 + ((p - 0.36) / 0.08) * 0.45;
    else e = Math.exp(-(p - 0.44) * 5.2);
    this.destinoCuerpo = e * this.fuerza;
    // La espuma aparece al romper y dura más.
    let esp = 0;
    if (p > 0.4) {
      const subida = Math.min(1, (p - 0.4) / 0.08);
      esp = subida * Math.exp(-(p - 0.4) * 3) * this.fuerza;
    }
    this.destinoEspuma = esp;

    this.cuerpo.ajustar(260 + 4600 * Math.pow(e, 1.6), 0.7, this.fs);
    let pan = this.pan0 + (this.pan1 - this.pan0) * p;
    pan = pan < -1 ? -1 : pan > 1 ? 1 : pan;
    this.pL = panIzq(pan);
    this.pR = panDer(pan);

    for (let i = 0; i < n; i++) {
      const w = this.az.sig();
      const ec = this.envCuerpo.proc(this.destinoCuerpo);
      const ee = this.envEspuma.proc(this.destinoEspuma);
      const y = this.cuerpo.bajo(this.rosa.proc(w)) * ec * 1.9 + this.espuma.alto(w) * ee * 0.11;
      L[i] = L[i]! + y * this.pL;
      R[i] = R[i]! + y * this.pR;
      EL[i] = EL[i]! + y * 0.06;
      ER[i] = ER[i]! + y * 0.06;
    }
  }
}

/** Olas en la orilla: dos trenes de olas desfasados sobre el rumor lejano del mar. */
export class Olas implements Generador {
  private readonly az: Ruido;
  private readonly mL = new Marron();
  private readonly mR = new Marron();
  private readonly fL = new Svf();
  private readonly fR = new Svf();
  private readonly olaA: Ola;
  private readonly olaB: Ola;
  private readonly fondo: Vagabundo;

  constructor(fs: number, semilla: number) {
    this.az = new Ruido(semilla);
    this.fL.ajustar(300, 0.7, fs);
    this.fR.ajustar(330, 0.7, fs);
    this.olaA = new Ola(fs, new Ruido(semilla * 13 + 1), 0.3);
    this.olaB = new Ola(fs, new Ruido(semilla * 29 + 5), 0.8);
    this.fondo = new Vagabundo(this.az, 0.7, 1.1, 8, 20, fs / BLOQUE);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const g = this.fondo.paso() * 0.9;
    for (let i = 0; i < n; i++) {
      L[i] = this.fL.bajo(this.mL.proc(this.az.sig())) * g;
      R[i] = this.fR.bajo(this.mR.proc(this.az.sig())) * g;
      EL[i] = 0;
      ER[i] = 0;
    }
    this.olaA.procesar(L, R, EL, ER, n);
    this.olaB.procesar(L, R, EL, ER, n);
  }
}

// ──────────────────────────────── Río ─────────────────────────────────

const N_BANDAS = 4;
const N_BURBUJAS = 10;

/**
 * Río: varias bandas de ruido cuya frecuencia y volumen se agitan deprisa (el borboteo)
 * y burbujas sueltas, que son senos cortos que suben de tono mientras se apagan.
 */
export class Rio implements Generador {
  private readonly az: Ruido;
  private readonly bandasL: Svf[] = [];
  private readonly bandasR: Svf[] = [];
  private readonly frecL: Vagabundo[] = [];
  private readonly frecR: Vagabundo[] = [];
  private readonly ampL: Vagabundo[] = [];
  private readonly ampR: Vagabundo[] = [];
  private readonly gL = new Float32Array(N_BANDAS);
  private readonly gR = new Float32Array(N_BANDAS);
  private readonly rosaL = new Rosa();
  private readonly rosaR = new Rosa();
  private readonly rumorL: UnPolo;
  private readonly rumorR: UnPolo;
  private readonly caudal: Vagabundo;
  // Burbujas
  private readonly bFase = new Float32Array(N_BURBUJAS);
  private readonly bFrec = new Float32Array(N_BURBUJAS);
  private readonly bSube = new Float32Array(N_BURBUJAS);
  private readonly bAmp = new Float32Array(N_BURBUJAS);
  private readonly bCae = new Float32Array(N_BURBUJAS);
  private readonly bL = new Float32Array(N_BURBUJAS);
  private readonly bR = new Float32Array(N_BURBUJAS);
  private siguiente = 0;

  constructor(
    private readonly fs: number,
    semilla: number,
  ) {
    this.az = new Ruido(semilla);
    const fc = fs / BLOQUE;
    const centros = [380, 820, 1700, 3300];
    for (let k = 0; k < N_BANDAS; k++) {
      const c = centros[k]!;
      this.bandasL.push(new Svf());
      this.bandasR.push(new Svf());
      this.frecL.push(new Vagabundo(this.az, c * 0.72, c * 1.35, 0.12, 0.55, fc));
      this.frecR.push(new Vagabundo(this.az, c * 0.72, c * 1.35, 0.12, 0.55, fc));
      this.ampL.push(new Vagabundo(this.az, 0.25, 1, 0.1, 0.45, fc));
      this.ampR.push(new Vagabundo(this.az, 0.25, 1, 0.1, 0.45, fc));
    }
    this.rumorL = new UnPolo(1100, fs);
    this.rumorR = new UnPolo(1000, fs);
    this.caudal = new Vagabundo(this.az, 0.8, 1.1, 7, 20, fc);
  }

  private burbuja(): void {
    const k = this.siguiente;
    this.siguiente = (k + 1) % N_BURBUJAS;
    const az = this.az;
    const f = az.entre(420, 2600);
    const dur = az.entre(0.012, 0.045);
    this.bFase[k] = 0;
    this.bFrec[k] = f / this.fs;
    // Sube entre un 10 % y un 45 % durante su vida.
    this.bSube[k] = (f * az.entre(0.1, 0.45)) / (dur * this.fs) / this.fs;
    const a = az.uni();
    this.bAmp[k] = a * a * 0.5;
    this.bCae[k] = Math.exp(-1 / (dur * 0.5 * this.fs));
    const pan = az.entre(-0.9, 0.9);
    this.bL[k] = panIzq(pan);
    this.bR[k] = panDer(pan);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const az = this.az;
    const fs = this.fs;
    const q = 1.6;
    for (let k = 0; k < N_BANDAS; k++) {
      this.bandasL[k]!.ajustar(this.frecL[k]!.paso(), q, fs);
      this.bandasR[k]!.ajustar(this.frecR[k]!.paso(), q, fs);
      // Las bandas agudas van más bajas (el agua pierde energía hacia arriba).
      const peso = 1 / (1 + k * 0.55);
      this.gL[k] = this.ampL[k]!.paso() * peso;
      this.gR[k] = this.ampR[k]!.paso() * peso;
    }
    const caudal = this.caudal.paso();
    const pBurbuja = (28 * caudal) / fs;

    for (let i = 0; i < n; i++) {
      const wl = az.sig();
      const wr = az.sig();
      let l = this.rumorL.proc(this.rosaL.proc(wl)) * 1.1;
      let r = this.rumorR.proc(this.rosaR.proc(wr)) * 1.1;
      for (let k = 0; k < N_BANDAS; k++) {
        l += this.bandasL[k]!.banda(wl) * this.gL[k]! * 0.5;
        r += this.bandasR[k]!.banda(wr) * this.gR[k]! * 0.5;
      }
      if (az.uni() < pBurbuja) this.burbuja();
      let bl = 0;
      let br = 0;
      for (let k = 0; k < N_BURBUJAS; k++) {
        const a = this.bAmp[k]!;
        if (a < 1e-4) continue;
        const fase = this.bFase[k]! + this.bFrec[k]!;
        this.bFase[k] = fase;
        this.bFrec[k] = this.bFrec[k]! + this.bSube[k]!;
        const y = seno(fase) * a;
        this.bAmp[k] = a * this.bCae[k]!;
        bl += y * this.bL[k]!;
        br += y * this.bR[k]!;
      }
      L[i] = (l * caudal + bl) * 0.42;
      R[i] = (r * caudal + br) * 0.42;
      EL[i] = bl * 0.03;
      ER[i] = br * 0.03;
    }
  }
}

// ────────────────────────────── Chimenea ──────────────────────────────

const N_CHASQUIDOS = 5;

/**
 * Chimenea: rugido grave del fuego con un leve aleteo, un siseo muy tenue y chasquidos
 * de la leña (impulsos de amplitud muy desigual sobre resonadores cortos). Cada cierto
 * tiempo, un chasquido grande.
 */
export class Chimenea implements Generador {
  private readonly az: Ruido;
  private readonly mL = new Marron();
  private readonly mR = new Marron();
  private readonly rugidoL = new Svf();
  private readonly rugidoR = new Svf();
  private readonly siseoL = new Svf();
  private readonly siseoR = new Svf();
  private readonly res: Svf[] = [];
  private readonly panL = new Float32Array(N_CHASQUIDOS);
  private readonly panR = new Float32Array(N_CHASQUIDOS);
  private readonly golpe = new Svf();
  private readonly aleteo: Vagabundo;
  private readonly brasa: Vagabundo;
  private readonly ritmo: Vagabundo;
  private esperaGrande: number;
  private gRugido = 0.8;

  constructor(
    private readonly fs: number,
    semilla: number,
  ) {
    this.az = new Ruido(semilla);
    const fc = fs / BLOQUE;
    this.rugidoL.ajustar(170, 0.7, fs);
    this.rugidoR.ajustar(190, 0.7, fs);
    this.siseoL.ajustar(5200, 0.6, fs);
    this.siseoR.ajustar(5600, 0.6, fs);
    this.golpe.ajustar(210, 3.5, fs);
    for (let k = 0; k < N_CHASQUIDOS; k++) {
      this.res.push(new Svf());
      this.afinar(k);
    }
    this.aleteo = new Vagabundo(this.az, 0.72, 1, 0.08, 0.35, fc);
    this.brasa = new Vagabundo(this.az, 0.75, 1.1, 5, 15, fc);
    this.ritmo = new Vagabundo(this.az, 3, 24, 1.5, 7, fc);
    this.esperaGrande = this.az.entre(3, 9);
  }

  private afinar(k: number): void {
    this.res[k]!.ajustar(this.az.entre(900, 5600), this.az.entre(2.5, 8), this.fs);
    const pan = this.az.entre(-0.65, 0.65);
    this.panL[k] = panIzq(pan);
    this.panR[k] = panDer(pan);
  }

  procesar(L: Float32Array, R: Float32Array, EL: Float32Array, ER: Float32Array, n: number): void {
    const az = this.az;
    const brasa = this.brasa.paso();
    const gDestino = this.aleteo.paso() * brasa;
    const pChasquido = this.ritmo.paso() / this.fs;
    if (az.uni() < 0.1) this.afinar(az.indice(N_CHASQUIDOS));

    let impulsoGrande = 0;
    this.esperaGrande -= n / this.fs;
    if (this.esperaGrande <= 0) {
      this.esperaGrande = az.entre(4.5, 16);
      impulsoGrande = az.entre(3, 7);
    }
    let g = this.gRugido;
    const dg = (gDestino - g) / n;

    for (let i = 0; i < n; i++) {
      const wl = az.sig();
      const wr = az.sig();
      g += dg;
      const fuegoL = this.rugidoL.bajo(this.mL.proc(wl)) * g * 2.6 + this.siseoL.alto(wl) * 0.012 * brasa;
      const fuegoR = this.rugidoR.bajo(this.mR.proc(wr)) * g * 2.6 + this.siseoR.alto(wr) * 0.012 * brasa;

      let elegido = -1;
      let impulso = 0;
      if (az.uni() < pChasquido) {
        elegido = az.indice(N_CHASQUIDOS);
        const a = az.uni();
        impulso = a * a * a * a * 5 + 0.15;
      }
      let grande = 0;
      if (i === 0 && impulsoGrande > 0) {
        elegido = az.indice(N_CHASQUIDOS);
        impulso = impulsoGrande;
        grande = impulsoGrande * 0.6;
      }
      let cl = 0;
      let cr = 0;
      for (let k = 0; k < N_CHASQUIDOS; k++) {
        const y = this.res[k]!.banda(k === elegido ? impulso : 0);
        cl += y * this.panL[k]!;
        cr += y * this.panR[k]!;
      }
      const tum = this.golpe.banda(grande) * 0.5;

      L[i] = (fuegoL + cl * 0.34 + tum) * 0.5;
      R[i] = (fuegoR + cr * 0.34 + tum) * 0.5;
      EL[i] = cl * 0.03;
      ER[i] = cr * 0.03;
    }
    this.gRugido = g;
  }
}
