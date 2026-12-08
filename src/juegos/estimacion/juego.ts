/**
 * Estimación: lógica y escena. Ver `definicion.ts` para las dos tareas y la curva.
 */
import { Graphics, Sprite, type Container, type Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { repartir, type Rect } from '../../motor/disposicion';
import { dibujarFlecha, dibujarMarca } from '../../motor/figuras';
import type { Boton } from '../../motor/kit';
import { ACIERTO, APAGADO, BORDE, FALLO, PANEL, TENUE, TINTA } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import { limitar } from '../../nucleo/estadistica';
import { decimal, entero } from '../../nucleo/formato';
import {
  FACTOR_PLAZO_RECTA,
  errorDeRecta,
  generarNubes,
  objetivoDeRecta,
  type ParNubes,
  type ParamsEstimacion,
} from './definicion';

/** Puntos que caben, como mucho, en cada nube. */
const MAX_PUNTOS = 66;
/** Parte de la superficie de la nube que ocupan los puntos de la más numerosa. */
const DENSIDAD = 0.25;
/** Radio máximo de un punto, en fracción del radio de la nube. */
const RADIO_MAX = 0.115;

type Lado = 'izq' | 'der';

export default class Estimacion extends JuegoBase<ParamsEstimacion> {
  private fondo!: Graphics;
  private capaNubes!: Container;
  private capaRecta!: Container;
  private puntos: Sprite[] = [];
  /** Posición y radio de cada punto, en fracción del radio de la nube. */
  private px = new Float32Array(MAX_PUNTOS * 2);
  private py = new Float32Array(MAX_PUNTOS * 2);
  private pr = new Float32Array(MAX_PUNTOS * 2);
  private cifras: Text[] = [];
  private botonIzq!: Boton;
  private botonDer!: Boton;
  private titulo!: Text;
  private pista!: Text;

  // Recta numérica (`cursor` es la marca que mueve el jugador).
  private recta!: Graphics;
  private cursor!: Graphics;
  private solucion!: Graphics;
  private extremoIzq!: Text;
  private extremoDer!: Text;
  private rotuloSolucion!: Text;

  // Geometría.
  private zona: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private radioNube = 200;
  private centros: [number, number] = [0, 0];
  private yNubes = 0;
  private xRecta0 = 0;
  private xRecta1 = 0;
  private yRecta = 0;

  private fase: 'espera' | 'nubes' | 'recta' | 'resuelto' = 'espera';
  private tipo: 'nubes' | 'recta' = 'nubes';
  private par: ParNubes = { izquierda: 0, derecha: 0, razon: 1 };
  /** Lado de la nube con más puntos. */
  private mayor: Lado = 'izq';
  private limite = 0;
  private idLimite = 0;
  private idOcultar = 0;

  private rango = 100;
  private tolerancia = 0.08;
  private objetivo = 0;
  private valor = 0;
  private tieneValor = false;
  private arrastrando = false;
  private teclaIzq = false;
  private teclaDer = false;
  private pulsada = 0;

  private razonMinima = Infinity;
  private sumaError = 0;
  private cuentaError = 0;

  init(): void {
    this.fondo = this.grafico();
    this.capaNubes = this.contenedor();
    for (let i = 0; i < MAX_PUNTOS * 2; i++) {
      const s = new Sprite(this.ctx.texturas.disco);
      s.anchor.set(0.5);
      s.tint = TINTA;
      s.visible = false;
      this.capaNubes.addChild(s);
      this.puntos.push(s);
    }
    this.capaNubes.alpha = 0;
    for (let i = 0; i < 2; i++) {
      const cifra = this.texto('', { tam: 72, peso: '800' });
      cifra.visible = false;
      this.cifras.push(cifra);
    }

    this.capaRecta = this.contenedor();
    this.recta = new Graphics();
    this.solucion = new Graphics();
    this.cursor = new Graphics();
    this.capaRecta.addChild(this.recta, this.solucion, this.cursor);
    this.extremoIzq = this.texto('0', { tam: 52, peso: '700', color: TENUE }, this.capaRecta);
    this.extremoDer = this.texto('100', { tam: 52, peso: '700', color: TENUE }, this.capaRecta);
    this.rotuloSolucion = this.texto('', { tam: 46, peso: '700', color: ACIERTO }, this.capaRecta);
    this.capaRecta.visible = false;
    // El cursor: una línea vertical con un tirador arriba. Se dibuja una vez y solo se mueve.
    this.cursor.moveTo(0, -70).lineTo(0, 70).stroke({ width: 7, color: TINTA, cap: 'round' });
    this.cursor.circle(0, -84, 20).fill({ color: this.ctx.color });
    this.cursor.circle(0, -84, 20).stroke({ width: 4, color: TINTA });

    const flecha = (angulo: number) => (g: Graphics, _w: number, h: number) => {
      dibujarFlecha(g, 0, 0, Math.min(h * 0.26, 52), angulo, TINTA);
    };
    this.botonIzq = this.boton({
      id: 'izq',
      teclas: ['ArrowLeft', 'KeyA'],
      atajo: '←',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
      dibujo: flecha(Math.PI),
    });
    this.botonDer = this.boton({
      id: 'der',
      teclas: ['ArrowRight', 'KeyD'],
      atajo: '→',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
      dibujo: flecha(0),
    });
    this.titulo = this.texto('', { tam: 56, peso: '700' });
    this.pista = this.texto('', { tam: 36, peso: '500', color: TENUE, anchoMax: 900 });
    this.disponer();
    this.activar(false);
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto, vertical } = this.ctx;
    const { estimulo, botones } = repartir(ancho, alto, vertical ? 200 : 160, { anchoMaxBotones: 1000 });
    const hueco = 28;
    const w = (botones.w - hueco) / 2;
    this.botonIzq.colocar(botones.x + w / 2, botones.y + botones.h / 2, w, botones.h);
    this.botonDer.colocar(botones.x + w + hueco + w / 2, botones.y + botones.h / 2, w, botones.h);

    this.titulo.position.set(ancho / 2, estimulo.y + 44);
    this.pista.position.set(ancho / 2, estimulo.y + estimulo.h - 26);
    this.pista.style.wordWrapWidth = Math.min(900, ancho - 80);
    this.zona = { x: estimulo.x, y: estimulo.y + 150, w: estimulo.w, h: estimulo.h - 150 - 70 };

    // Dos nubes, una en cada mitad (izquierda y derecha son también las dos respuestas).
    const separacion = 40;
    const mitad = (this.zona.w - separacion) / 2;
    this.radioNube = Math.max(60, Math.min(mitad / 2 - 14, this.zona.h / 2 - 14, 340));
    this.centros = [this.zona.x + mitad / 2, this.zona.x + mitad + separacion + mitad / 2];
    this.yNubes = this.zona.y + this.zona.h / 2;
    for (let i = 0; i < 2; i++) this.cifras[i]!.position.set(this.centros[i]!, this.yNubes - this.radioNube - 58);

    // Recta numérica, centrada en la zona.
    const largo = Math.min(this.zona.w - 120, 1500);
    this.xRecta0 = ancho / 2 - largo / 2;
    this.xRecta1 = ancho / 2 + largo / 2;
    this.yRecta = this.yNubes;
    this.extremoIzq.position.set(this.xRecta0, this.yRecta + 86);
    this.extremoDer.position.set(this.xRecta1, this.yRecta + 86);
    this.cursor.position.y = this.yRecta;

    this.pintarFondo();
    this.pintarRecta();
    this.colocarPuntos();
    this.colocarCursor();
    if (this.fase === 'resuelto' && this.tipo === 'recta') this.pintarSolucion();
  }

  override resize(): void {
    this.disponer();
  }

  private pintarFondo(): void {
    const g = this.fondo;
    g.clear();
    if (this.tipo !== 'nubes') return;
    for (const cx of this.centros) {
      g.circle(cx, this.yNubes, this.radioNube + 12).fill({ color: PANEL, alpha: 0.6 });
      g.circle(cx, this.yNubes, this.radioNube + 12).stroke({ width: 2.5, color: BORDE });
    }
    // Punto de fijación entre las dos nubes.
    g.circle(this.ctx.ancho / 2, this.yNubes, 7).fill({ color: APAGADO });
  }

  private pintarRecta(): void {
    const g = this.recta;
    g.clear();
    g.moveTo(this.xRecta0, this.yRecta).lineTo(this.xRecta1, this.yRecta).stroke({ width: 8, color: TENUE, cap: 'round' });
    for (const x of [this.xRecta0, this.xRecta1]) {
      g.moveTo(x, this.yRecta - 34).lineTo(x, this.yRecta + 34).stroke({ width: 8, color: TENUE, cap: 'round' });
    }
  }

  private activar(si: boolean): void {
    this.botonIzq.activo = si;
    this.botonDer.activo = si;
  }

  // ───────────────────────────── Nubes de puntos ─────────────────────────────

  /** Reparte los `n` puntos de una nube sin que se solapen (coordenadas relativas al radio). */
  private repartirNube(indice: number, n: number, radio: number): void {
    const base = indice * MAX_PUNTOS;
    for (let i = 0; i < n; i++) {
      let r = radio * this.azar.rango(0.86, 1.14);
      let x = 0;
      let y = 0;
      let libre = false;
      for (let intento = 0; intento < 300 && !libre; intento++) {
        // Si no hay forma de encajarlo, el punto encoge un poco: dos puntos nunca se pisan.
        if (intento > 0 && intento % 60 === 0) r *= 0.85;
        const angulo = this.azar.rango(0, Math.PI * 2);
        const d = Math.sqrt(this.azar.siguiente()) * (1 - r - 0.02);
        x = Math.cos(angulo) * d;
        y = Math.sin(angulo) * d;
        libre = true;
        for (let j = 0; j < i; j++) {
          const dx = this.px[base + j]! - x;
          const dy = this.py[base + j]! - y;
          const minimo = this.pr[base + j]! + r + 0.014;
          if (dx * dx + dy * dy < minimo * minimo) {
            libre = false;
            break;
          }
        }
      }
      this.px[base + i] = x;
      this.py[base + i] = y;
      this.pr[base + i] = r;
    }
  }

  /** Lleva los puntos a su sitio en el tablero (también al cambiar de tamaño). */
  private colocarPuntos(): void {
    const cantidades = [this.par.izquierda, this.par.derecha];
    for (let nube = 0; nube < 2; nube++) {
      const base = nube * MAX_PUNTOS;
      const n = this.tipo === 'nubes' ? cantidades[nube]! : 0;
      for (let i = 0; i < MAX_PUNTOS; i++) {
        const s = this.puntos[base + i]!;
        s.visible = i < n;
        if (i >= n) continue;
        s.position.set(
          this.centros[nube]! + this.px[base + i]! * this.radioNube,
          this.yNubes + this.py[base + i]! * this.radioNube,
        );
        s.scale.set((this.pr[base + i]! * this.radioNube * 2) / 248);
      }
    }
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    this.pista.text = '';
    for (const cifra of this.cifras) cifra.visible = false;
    this.tipo = !this.ctx.practica && p.rango > 0 && this.azar.probabilidad(p.recta) ? 'recta' : 'nubes';
    if (this.tipo === 'recta') {
      this.ensayoRecta();
      return;
    }
    this.capaRecta.visible = false;
    this.botonIzq.visible = true;
    this.botonDer.visible = true;
    this.titulo.text = '¿Dónde hay más puntos?';

    // En la práctica, diferencias muy claras.
    this.par = generarNubes(this.azar, this.ctx.practica ? 2 : p.razon, this.ctx.practica ? 14 : p.maximo);
    this.mayor = this.par.izquierda > this.par.derecha ? 'izq' : 'der';
    const mas = Math.max(this.par.izquierda, this.par.derecha);
    const menos = Math.min(this.par.izquierda, this.par.derecha);
    const radioMas = Math.min(RADIO_MAX, Math.sqrt(DENSIDAD / mas));
    // Mitad de las veces, la nube menos numerosa lleva puntos más grandes: misma superficie total.
    const igualarSuperficie = p.areaControlada && !this.ctx.practica && this.azar.probabilidad(0.5);
    const radioMenos = igualarSuperficie ? radioMas * Math.sqrt(mas / menos) : radioMas;
    this.repartirNube(0, this.par.izquierda, this.mayor === 'izq' ? radioMas : radioMenos);
    this.repartirNube(1, this.par.derecha, this.mayor === 'der' ? radioMas : radioMenos);
    this.pintarFondo();
    this.colocarPuntos();
    this.ctx.anim.parar(this.capaNubes);
    this.capaNubes.alpha = 0;
    this.fase = 'espera';
    this.despues(0.45, () => this.mostrarNubes());
  }

  private mostrarNubes(): void {
    const p = this.p;
    this.capaNubes.alpha = 1;
    this.ctx.marcarEstimulo();
    this.fase = 'nubes';
    this.activar(true);
    this.limite = p.limite * this.ctx.factorTiempo;
    if (this.ctx.practica) {
      // En la práctica las nubes no desaparecen ni hay plazo; si tardas, se señala el lado.
      this.pista.text = 'Sin contar: ¿en qué lado hay más?';
      this.idOcultar = this.despues(4, () => (this.mayor === 'izq' ? this.botonIzq : this.botonDer).resaltar(true));
      return;
    }
    this.idOcultar = this.despues(p.exposicion / 1000, () => {
      this.animar(this.capaNubes, { alpha: 0 }, 0.08);
    });
    this.idLimite = this.despues(this.limite / 1000, () => this.resolverNubes(null, null));
  }

  private resolverNubes(lado: Lado | null, tr: number | null): void {
    if (this.fase !== 'nubes') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.ctx.cancelar(this.idOcultar);
    this.activar(false);
    this.botonIzq.resaltar(false);
    this.botonDer.resaltar(false);
    const boton = lado === 'der' ? this.botonDer : this.botonIzq;
    const x = this.centros[this.mayor === 'izq' ? 0 : 1]!;
    // Los puntos ganados salen por debajo de la nube: encima va el rótulo con la cantidad.
    const y = this.yNubes + this.radioNube + 105;
    let pausa = 0.55;
    if (lado === null) {
      this.marcador.fallo({ tipo: 'omision', x, y });
      pausa = 0.9;
    } else if (lado === this.mayor) {
      boton.marcar('acierto');
      if (this.par.razon < this.razonMinima) this.razonMinima = this.par.razon;
      this.marcador.acierto({ tr: tr ?? undefined, limite: this.limite, x, y });
    } else {
      boton.marcar('fallo');
      this.marcador.fallo({ x, y });
      pausa = 0.9;
    }
    // Se enseñan de nuevo las nubes con su cantidad: así se va afinando el ojo.
    this.ctx.anim.parar(this.capaNubes);
    this.capaNubes.alpha = 1;
    const cantidades = [this.par.izquierda, this.par.derecha];
    for (let i = 0; i < 2; i++) {
      const cifra = this.cifras[i]!;
      cifra.text = String(cantidades[i]);
      cifra.style.fill = (i === 0) === (this.mayor === 'izq') ? ACIERTO : TENUE;
      cifra.visible = true;
    }
    this.despues(pausa, () => {
      this.capaNubes.alpha = 0;
      for (const cifra of this.cifras) cifra.visible = false;
      this.fase = 'espera';
      this.ctx.seguir(0.2, () => this.nuevoEnsayo());
    });
  }

  // ───────────────────────────── Recta numérica ─────────────────────────────

  private ensayoRecta(): void {
    const p = this.p;
    this.rango = p.rango;
    this.tolerancia = p.tolerancia;
    this.objetivo = objetivoDeRecta(this.azar, this.rango);
    // El marcador sale de un punto cualquiera: no hay referencia fija desde la que contar.
    this.valor = this.rango * this.azar.rango(0.15, 0.85);
    this.tieneValor = false;
    this.arrastrando = false;
    this.teclaIzq = false;
    this.teclaDer = false;
    this.capaNubes.alpha = 0;
    this.botonIzq.visible = false;
    this.botonDer.visible = false;
    this.activar(false);
    this.pintarFondo();
    this.colocarPuntos();
    this.solucion.clear();
    this.rotuloSolucion.text = '';
    this.extremoDer.text = entero(this.rango);
    this.titulo.text = `Coloca el ${entero(this.objetivo)}`;
    this.pista.text = this.ctx.tactil
      ? 'Toca la recta, ajusta sin levantar el dedo y suelta'
      : '← y → mueven el marcador · Intro confirma (o arrastra con el ratón)';
    this.cursor.visible = !this.ctx.tactil;
    this.cursor.alpha = 0.45;
    this.colocarCursor();
    this.capaRecta.visible = true;
    this.capaRecta.alpha = 0;
    this.animar(this.capaRecta, { alpha: 1 }, 0.2);
    this.ctx.marcarEstimulo();
    this.fase = 'recta';
    this.limite = p.limite * FACTOR_PLAZO_RECTA * this.ctx.factorTiempo;
    this.idLimite = this.despues(this.limite / 1000, () => this.resolverRecta(null));
  }

  private xDeValor(valor: number): number {
    return this.xRecta0 + (valor / this.rango) * (this.xRecta1 - this.xRecta0);
  }

  private colocarCursor(): void {
    this.cursor.position.x = this.xDeValor(this.valor);
  }

  private moverCursor(valor: number): void {
    this.valor = limitar(valor, 0, this.rango);
    this.tieneValor = true;
    this.cursor.visible = true;
    this.cursor.alpha = 1;
    this.colocarCursor();
  }

  /** Enseña dónde iba el número y cuánto se ha desviado la respuesta. */
  private pintarSolucion(): void {
    const g = this.solucion;
    const x = this.xDeValor(this.objetivo);
    g.clear();
    g.moveTo(x, this.yRecta - 52).lineTo(x, this.yRecta + 52).stroke({ width: 7, color: ACIERTO, cap: 'round' });
    g.poly([x, this.yRecta + 62, x - 18, this.yRecta + 92, x + 18, this.yRecta + 92], true).fill({ color: ACIERTO });
    this.rotuloSolucion.position.set(limitar(x, this.xRecta0 + 60, this.xRecta1 - 60), this.yRecta + 150);
  }

  private resolverRecta(tr: number | null): void {
    if (this.fase !== 'recta') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    this.arrastrando = false;
    this.teclaIzq = false;
    this.teclaDer = false;
    const x = this.xDeValor(this.objetivo);
    const y = this.yRecta - 60;
    this.pintarSolucion();
    this.rotuloSolucion.text = entero(this.objetivo);
    if (tr === null || !this.tieneValor) {
      this.marcador.fallo({ tipo: 'omision', x, y });
      this.pista.text = 'Se acabó el tiempo';
    } else {
      const error = errorDeRecta(this.valor, this.objetivo, this.rango);
      this.sumaError += error;
      this.cuentaError++;
      const bien = error <= this.tolerancia;
      // Además del color, una marca ✓ o ✗ junto a la solución.
      dibujarMarca(this.solucion, bien ? 'bien' : 'mal', x, this.yRecta - 92, 22, bien ? ACIERTO : FALLO);
      // Espacios duros antes de «%» para que el signo no se quede solo en otra línea.
      this.pista.text = `Desviación: ${decimal(error * 100, 1)} % · se admite hasta ${decimal(this.tolerancia * 100, 1)} %`;
      if (bien) this.marcador.acierto({ tr, limite: this.limite, peso: 1.2, x, y });
      else this.marcador.fallo({ x, y });
    }
    this.despues(1.5, () => {
      this.animar(this.capaRecta, { alpha: 0 }, 0.15);
      this.fase = 'espera';
      this.ctx.seguir(0.2, () => this.nuevoEnsayo());
    });
  }

  // ───────────────────────────── Entrada ─────────────────────────────

  override update(dt: number): void {
    // Con el teclado, el cursor se desliza mientras se mantiene la flecha (cada vez más deprisa).
    if (this.fase !== 'recta' || this.teclaIzq === this.teclaDer) return;
    this.pulsada += dt;
    const velocidad = this.rango * Math.min(0.75, 0.12 + this.pulsada * 0.7);
    this.moverCursor(this.valor + (this.teclaDer ? 1 : -1) * velocidad * dt);
  }

  onInput(e: Entrada): void {
    if (this.fase === 'nubes') {
      if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
      let lado: Lado | null = e.zona === 'izq' ? 'izq' : e.zona === 'der' ? 'der' : null;
      // Tocar directamente una de las nubes también vale.
      if (!lado && e.tipo === 'abajo' && e.y > this.zona.y - 40 && e.y < this.zona.y + this.zona.h + 40) {
        lado = e.x < this.ctx.ancho / 2 ? 'izq' : 'der';
      }
      if (!lado) return;
      const tr = this.trValido(e);
      if (tr === null) return;
      this.resolverNubes(lado, tr);
      return;
    }
    if (this.fase !== 'recta') return;
    switch (e.tipo) {
      case 'abajo':
        if (Math.abs(e.y - this.yRecta) > 260) return;
        this.arrastrando = true;
        this.moverCursor(this.valorEn(e.x));
        break;
      case 'mueve':
        if (this.arrastrando) this.moverCursor(this.valorEn(e.x));
        break;
      case 'arriba':
        if (!this.arrastrando) return;
        this.arrastrando = false;
        this.moverCursor(this.valorEn(e.x));
        this.confirmar(e);
        break;
      case 'tecla':
        if (e.codigo === 'ArrowLeft' || e.codigo === 'ArrowRight') {
          if (e.codigo === 'ArrowLeft') this.teclaIzq = true;
          else this.teclaDer = true;
          this.pulsada = 0;
          // Un toque corto de flecha da un paso pequeño.
          this.moverCursor(this.valor + (e.codigo === 'ArrowRight' ? 1 : -1) * this.rango * 0.004);
        } else if (e.codigo === 'Enter' || e.codigo === 'NumpadEnter' || e.codigo === 'Space') {
          if (this.tieneValor) this.confirmar(e);
        }
        break;
      case 'suelta':
        if (e.codigo === 'ArrowLeft') this.teclaIzq = false;
        else if (e.codigo === 'ArrowRight') this.teclaDer = false;
        break;
    }
  }

  private valorEn(x: number): number {
    return ((x - this.xRecta0) / (this.xRecta1 - this.xRecta0)) * this.rango;
  }

  private confirmar(e: Entrada): void {
    const tr = this.trValido(e);
    if (tr === null) return;
    this.resolverRecta(tr);
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (Number.isFinite(this.razonMinima)) extra.razonMinima = this.razonMinima;
    if (this.cuentaError > 0) extra.errorRecta = this.sumaError / this.cuentaError;
    return { extra };
  }
}
