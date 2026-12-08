/**
 * Sintetizador polifónico que corre en el hilo de audio. Con él se hacen la música
 * adaptativa, todos los efectos de sonido y los estímulos auditivos de los juegos.
 *
 * Cada voz: 1-2 osciladores (seno, triángulo, sierra, cuadrada o ruido), FM opcional, un
 * parcial extra, barrido de tono, envolvente ADSR exponencial y filtro paso bajo con su
 * propia envolvente. Todo el estado vive en arrays tipados creados una sola vez: tocar
 * una nota no reserva memoria.
 *
 * Las notas pueden programarse con precisión de muestra (`inicio` en muestras absolutas),
 * que es lo que permite medir bien el tiempo de reacción a un sonido.
 */
import { Ruido, Svf, panDer, panIzq, polyBlep, seno } from './dsp';

/** Formas de onda. */
export const ONDA_SENO = 0;
export const ONDA_TRIANGULO = 1;
export const ONDA_SIERRA = 2;
export const ONDA_CUADRADA = 3;
export const ONDA_RUIDO = 4;

/** Descripción de una nota. Solo `frec`, `dur` y `vel` son obligatorios. */
export interface Nota {
  /** Frecuencia en Hz. */
  frec: number;
  /** Segundos con la "tecla pulsada"; después viene la liberación `r`. */
  dur: number;
  /** Amplitud 0..1. */
  vel: number;
  /** Panorámica -1 (izquierda) … 1 (derecha). */
  pan?: number;
  /** Envío a reverberación 0..1. */
  rev?: number;
  /** Envío a eco 0..1 (solo lo usa la música). */
  eco?: number;
  onda?: number;
  /** Segundo oscilador desafinado (en cents). 0 = no hay. */
  desafino?: number;
  /** FM (solo con onda seno): índice inicial en radianes. */
  fm?: number;
  /** Razón de frecuencia de la moduladora. */
  fmRazon?: number;
  /** Segundos que tarda el índice en caer hacia su valor final. */
  fmCaida?: number;
  /** Índice final como fracción del inicial (0..1). */
  fmFinal?: number;
  /** Envolvente: ataque, caída, nivel de sostenido (0..1) y liberación (segundos). */
  a?: number;
  d?: number;
  s?: number;
  r?: number;
  /** Barrido de tono: semitonos de desvío al empezar y segundos hasta llegar a la nota. */
  barrido?: number;
  tBarrido?: number;
  /** Filtro paso bajo: corte final (Hz; 0 = sin filtro), corte inicial, tiempo y resonancia. */
  corte?: number;
  corteIni?: number;
  tCorte?: number;
  q?: number;
  /** Ruido añadido (0..1): soplo o ataque. */
  ruido?: number;
  /** Parcial extra (seno): nivel y razón de frecuencia. */
  parcial?: number;
  parcialRazon?: number;
}

const PASO_FILTRO = 32;
const SILENCIO = 0.0004;

export class Sinte {
  readonly voces: number;
  private readonly fs: number;
  private readonly az: Ruido;

  private readonly activa: Uint8Array;
  private readonly pendiente: Uint8Array;
  private readonly inicio: Float64Array;
  private readonly pos: Int32Array;
  private readonly gate: Int32Array;
  private readonly etapa: Uint8Array;
  private readonly env: Float32Array;
  private readonly incA: Float32Array;
  private readonly coefD: Float32Array;
  private readonly nivelS: Float32Array;
  private readonly coefR: Float32Array;

  private readonly inc: Float32Array;
  private readonly fase1: Float64Array;
  private readonly fase2: Float64Array;
  private readonly faseMod: Float64Array;
  private readonly faseParcial: Float64Array;
  private readonly onda: Uint8Array;
  private readonly razon2: Float32Array;
  private readonly fmInd: Float32Array;
  private readonly fmFin: Float32Array;
  private readonly fmCoef: Float32Array;
  private readonly fmRazon: Float32Array;
  private readonly barr: Float32Array;
  private readonly barrN: Int32Array;
  private readonly usaFiltro: Uint8Array;
  private readonly corte: Float32Array;
  private readonly dCorte: Float32Array;
  private readonly corteCoef: Float32Array;
  private readonly q: Float32Array;
  private readonly filtros: Svf[] = [];
  private readonly ruido: Float32Array;
  private readonly parcial: Float32Array;
  private readonly parcialRazon: Float32Array;
  private readonly vel: Float32Array;
  private readonly gL: Float32Array;
  private readonly gR: Float32Array;
  private readonly rev: Float32Array;
  private readonly eco: Float32Array;

  constructor(fs: number, voces: number, semilla: number) {
    this.fs = fs;
    this.voces = voces;
    this.az = new Ruido(semilla);
    const f32 = (): Float32Array => new Float32Array(voces);
    const f64 = (): Float64Array => new Float64Array(voces);
    const u8 = (): Uint8Array => new Uint8Array(voces);
    this.activa = u8();
    this.pendiente = u8();
    this.inicio = f64();
    this.pos = new Int32Array(voces);
    this.gate = new Int32Array(voces);
    this.etapa = u8();
    this.env = f32();
    this.incA = f32();
    this.coefD = f32();
    this.nivelS = f32();
    this.coefR = f32();
    this.inc = f32();
    this.fase1 = f64();
    this.fase2 = f64();
    this.faseMod = f64();
    this.faseParcial = f64();
    this.onda = u8();
    this.razon2 = f32();
    this.fmInd = f32();
    this.fmFin = f32();
    this.fmCoef = f32();
    this.fmRazon = f32();
    this.barr = f32();
    this.barrN = new Int32Array(voces);
    this.usaFiltro = u8();
    this.corte = f32();
    this.dCorte = f32();
    this.corteCoef = f32();
    this.q = f32();
    this.ruido = f32();
    this.parcial = f32();
    this.parcialRazon = f32();
    this.vel = f32();
    this.gL = f32();
    this.gR = f32();
    this.rev = f32();
    this.eco = f32();
    for (let v = 0; v < voces; v++) this.filtros.push(new Svf());
  }

  /** Busca una voz libre; si no hay, roba la que suena más bajo. */
  private elegirVoz(): number {
    let mejor = 0;
    let menor = Infinity;
    for (let v = 0; v < this.voces; v++) {
      if (!this.activa[v]) return v;
      const e = this.pendiente[v] ? 2 : this.env[v]!;
      if (e < menor) {
        menor = e;
        mejor = v;
      }
    }
    return mejor;
  }

  /**
   * Programa una nota.
   * @param inicioMuestra muestra absoluta en la que debe empezar (0 o pasada = cuanto antes)
   */
  nota(n: Nota, inicioMuestra = 0): void {
    const fs = this.fs;
    const v = this.elegirVoz();
    this.activa[v] = 1;
    this.pendiente[v] = 1;
    this.inicio[v] = inicioMuestra;
    this.pos[v] = 0;
    this.gate[v] = Math.max(1, Math.floor(n.dur * fs));
    this.etapa[v] = 0;
    this.env[v] = 0;

    const a = Math.max(0.001, n.a ?? 0.004);
    const d = Math.max(0.001, n.d ?? 0.2);
    const r = Math.max(0.004, n.r ?? 0.15);
    this.incA[v] = 1 / (a * fs);
    this.coefD[v] = Math.exp(-4.6 / (d * fs));
    this.nivelS[v] = n.s ?? 0.6;
    this.coefR[v] = Math.exp(-6.9 / (r * fs));

    this.inc[v] = n.frec / fs;
    this.fase1[v] = 0;
    this.fase2[v] = 0.37;
    this.faseMod[v] = 0;
    this.faseParcial[v] = 0;
    this.onda[v] = n.onda ?? ONDA_SENO;
    this.razon2[v] = n.desafino ? Math.pow(2, n.desafino / 1200) : 0;

    const fm = n.fm ?? 0;
    this.fmInd[v] = fm;
    this.fmFin[v] = fm * (n.fmFinal ?? 0);
    this.fmCoef[v] = Math.exp(-1 / (Math.max(0.005, n.fmCaida ?? 0.2) * fs));
    this.fmRazon[v] = n.fmRazon ?? 1;

    const barrido = n.barrido ?? 0;
    this.barr[v] = barrido === 0 ? 0 : Math.pow(2, barrido / 12) - 1;
    this.barrN[v] = Math.max(1, Math.floor((n.tBarrido ?? 0.05) * fs));

    const corte = n.corte ?? 0;
    this.usaFiltro[v] = corte > 0 ? 1 : 0;
    this.corte[v] = corte;
    this.dCorte[v] = (n.corteIni ?? corte) - corte;
    this.corteCoef[v] = Math.exp(-PASO_FILTRO / (Math.max(0.005, n.tCorte ?? 0.2) * fs));
    this.q[v] = n.q ?? 0.7;
    if (corte > 0) this.filtros[v]!.reiniciar();

    this.ruido[v] = n.ruido ?? 0;
    this.parcial[v] = n.parcial ?? 0;
    this.parcialRazon[v] = n.parcialRazon ?? 2;

    const pan = n.pan ?? 0;
    this.vel[v] = n.vel;
    this.gL[v] = panIzq(pan < -1 ? -1 : pan > 1 ? 1 : pan);
    this.gR[v] = panDer(pan < -1 ? -1 : pan > 1 ? 1 : pan);
    this.rev[v] = n.rev ?? 0;
    this.eco[v] = n.eco ?? 0;
  }

  /** Suelta todas las voces con una liberación de `r` segundos (transiciones suaves). */
  soltarTodo(r: number): void {
    const coef = Math.exp(-6.9 / (Math.max(0.01, r) * this.fs));
    for (let v = 0; v < this.voces; v++) {
      if (!this.activa[v]) continue;
      if (this.pendiente[v]) {
        this.activa[v] = 0;
        continue;
      }
      this.etapa[v] = 2;
      if (coef < this.coefR[v]!) this.coefR[v] = coef;
    }
  }

  /** Número de voces sonando (para pruebas y diagnóstico). */
  sonando(): number {
    let c = 0;
    for (let v = 0; v < this.voces; v++) if (this.activa[v]) c++;
    return c;
  }

  /**
   * SUMA n muestras a las salidas. `muestra0` es la muestra absoluta del inicio del bloque.
   * `XL`/`XR` (opcionales) reciben el envío a eco.
   */
  procesar(
    L: Float32Array,
    R: Float32Array,
    EL: Float32Array,
    ER: Float32Array,
    n: number,
    muestra0: number,
    XL?: Float32Array,
    XR?: Float32Array,
  ): void {
    const fs = this.fs;
    const az = this.az;
    for (let v = 0; v < this.voces; v++) {
      if (!this.activa[v]) continue;
      let i0 = 0;
      if (this.pendiente[v]) {
        const ini = this.inicio[v]!;
        if (ini >= muestra0 + n) continue;
        i0 = ini > muestra0 ? Math.floor(ini - muestra0) : 0;
        this.pendiente[v] = 0;
      }

      let env = this.env[v]!;
      let etapa = this.etapa[v]!;
      let p = this.pos[v]!;
      const gate = this.gate[v]!;
      const incA = this.incA[v]!;
      const coefD = this.coefD[v]!;
      const nivelS = this.nivelS[v]!;
      const coefR = this.coefR[v]!;
      const incBase = this.inc[v]!;
      let f1 = this.fase1[v]!;
      let f2 = this.fase2[v]!;
      let fm = this.faseMod[v]!;
      let fp = this.faseParcial[v]!;
      const onda = this.onda[v]!;
      const razon2 = this.razon2[v]!;
      let fmInd = this.fmInd[v]!;
      const fmFin = this.fmFin[v]!;
      const fmCoef = this.fmCoef[v]!;
      const fmRazon = this.fmRazon[v]!;
      const usaFm = onda === ONDA_SENO && (fmInd > 0.001 || fmFin > 0.001);
      const barr = this.barr[v]!;
      const barrN = this.barrN[v]!;
      const usaFiltro = this.usaFiltro[v] === 1;
      const filtro = this.filtros[v]!;
      const corte = this.corte[v]!;
      let dCorte = this.dCorte[v]!;
      const corteCoef = this.corteCoef[v]!;
      const q = this.q[v]!;
      const ruido = this.ruido[v]!;
      const parcial = this.parcial[v]!;
      const parcialRazon = this.parcialRazon[v]!;
      const vel = this.vel[v]!;
      const gL = this.gL[v]!;
      const gR = this.gR[v]!;
      const rev = this.rev[v]!;
      const eco = XL && XR ? this.eco[v]! : 0;
      let viva = true;

      for (let i = i0; i < n; i++) {
        // Envolvente de amplitud.
        if (etapa === 0) {
          env += incA;
          if (env >= 1) {
            env = 1;
            etapa = 1;
          }
        } else if (etapa === 1) {
          env = nivelS + (env - nivelS) * coefD;
        } else {
          env *= coefR;
          if (env < SILENCIO) {
            viva = false;
            break;
          }
        }
        if (etapa !== 2 && p >= gate) etapa = 2;

        // Tono (con barrido inicial).
        let inc = incBase;
        if (barr !== 0 && p < barrN) {
          const x = 1 - p / barrN;
          inc *= 1 + barr * x * x;
        }

        // Oscilador principal.
        let y: number;
        f1 += inc;
        if (f1 >= 1) f1 -= 1;
        if (onda === ONDA_SENO) {
          if (usaFm) {
            fm += inc * fmRazon;
            if (fm >= 1) fm -= Math.floor(fm);
            y = seno(f1 + seno(fm) * fmInd * 0.15915494);
            fmInd = fmFin + (fmInd - fmFin) * fmCoef;
          } else {
            y = seno(f1);
          }
        } else if (onda === ONDA_TRIANGULO) {
          y = 4 * Math.abs(f1 - 0.5) - 1;
        } else if (onda === ONDA_SIERRA) {
          y = 2 * f1 - 1 - polyBlep(f1, inc);
        } else if (onda === ONDA_CUADRADA) {
          let f1b = f1 + 0.5;
          if (f1b >= 1) f1b -= 1;
          y = (f1 < 0.5 ? 1 : -1) + polyBlep(f1, inc) - polyBlep(f1b, inc);
        } else {
          y = az.sig();
        }

        // Segundo oscilador desafinado.
        if (razon2 !== 0) {
          const inc2 = inc * razon2;
          f2 += inc2;
          if (f2 >= 1) f2 -= 1;
          let y2: number;
          if (onda === ONDA_SIERRA) y2 = 2 * f2 - 1 - polyBlep(f2, inc2);
          else if (onda === ONDA_TRIANGULO) y2 = 4 * Math.abs(f2 - 0.5) - 1;
          else if (onda === ONDA_CUADRADA) {
            let f2b = f2 + 0.5;
            if (f2b >= 1) f2b -= 1;
            y2 = (f2 < 0.5 ? 1 : -1) + polyBlep(f2, inc2) - polyBlep(f2b, inc2);
          } else y2 = seno(f2);
          y = (y + y2) * 0.5;
        }

        if (parcial !== 0) {
          fp += inc * parcialRazon;
          if (fp >= 1) fp -= Math.floor(fp);
          y += seno(fp) * parcial;
        }
        if (ruido !== 0) y += az.sig() * ruido;

        if (usaFiltro) {
          if ((p & (PASO_FILTRO - 1)) === 0) {
            filtro.ajustar(corte + dCorte, q, fs);
            dCorte *= corteCoef;
          }
          y = filtro.bajo(y);
        }

        const s = y * env * vel;
        const sl = s * gL;
        const sr = s * gR;
        L[i] = L[i]! + sl;
        R[i] = R[i]! + sr;
        if (rev !== 0) {
          EL[i] = EL[i]! + sl * rev;
          ER[i] = ER[i]! + sr * rev;
        }
        if (eco !== 0) {
          XL![i] = XL![i]! + sl * eco;
          XR![i] = XR![i]! + sr * eco;
        }
        p++;
      }

      if (!viva) {
        this.activa[v] = 0;
        continue;
      }
      this.env[v] = env;
      this.etapa[v] = etapa;
      this.pos[v] = p;
      this.fase1[v] = f1;
      this.fase2[v] = f2;
      this.faseMod[v] = fm;
      this.faseParcial[v] = fp;
      this.fmInd[v] = fmInd;
      this.dCorte[v] = dCorte;
    }
  }
}
