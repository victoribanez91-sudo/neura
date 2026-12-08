/**
 * Ojo de halcón: lógica y escena. Ver `definicion.ts` para la tarea y la curva de dificultad.
 *
 * Un ensayo: fijación → destello (figura central + punto periférico) → máscara → pregunta 1
 * (¿qué figura?) → pregunta 2 (¿en qué dirección?) → se enseña lo que había.
 */
import type { Container, Graphics, Text } from 'pixi.js';
import { JuegoBase } from '../../motor/base';
import { dibujarFigura, dibujarMarca, type Forma } from '../../motor/figuras';
import type { Boton } from '../../motor/kit';
import { ACIERTO, APAGADO, AVISO, BORDE, FALLO, PANEL_CLARO, TENUE, TINTA } from '../../motor/paleta';
import type { Entrada, ResultadoJuego } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import {
  DIRECCIONES,
  TECLA_DIRECCION,
  direccionDe,
  interiorEstrella,
  pesoDestello,
  type ParamsHalcon,
} from './definicion';

const MAX_DISTRACTORES = 24;
/** Radio de la figura central y del punto periférico (unidades del tablero). */
const R_FIGURA = 62;
const R_OBJETIVO = 24;
/** Radio de cada sector de respuesta. */
const R_SECTOR = 64;
/** Segundos que dura la máscara tras el destello. */
const T_MASCARA = 0.25;
/** Plazo (segundos) de cada pregunta: generoso, aquí no se mide la rapidez de la mano. */
const LIMITE_PREGUNTA = 6;
const PASO = Math.PI / 4;
const FORMAS_MASCARA: readonly Forma[] = ['cuadrado', 'triangulo', 'rombo', 'estrella', 'circulo', 'cruz'];

/**
 * Figura central: estrella de cuatro puntas (figura 0) o rombo (figura 1). Son la misma
 * familia de polígonos: el rombo es la estrella cuyo radio interior vale 0,707.
 */
function trazarCentral(g: Graphics, figura: number, interior: number, r: number, color: number): void {
  const dentro = figura === 1 ? Math.SQRT1_2 : interior;
  const puntos: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + i * PASO;
    const radio = i % 2 === 0 ? r : r * dentro;
    puntos.push(Math.cos(a) * radio, Math.sin(a) * radio);
  }
  g.poly(puntos, true).fill({ color });
  g.poly(puntos, true).stroke({ width: Math.max(2, r * 0.08), color, join: 'round' });
}

export default class Halcon extends JuegoBase<ParamsHalcon> {
  private gFijacion!: Graphics;
  private gCentro!: Graphics;
  private gPeriferia!: Graphics;
  private gMascara!: Graphics;
  private capaSectores!: Container;
  private gSectores!: Graphics;
  private etiquetas: Text[] = [];
  private gMarcas!: Graphics;
  private pregunta!: Text;
  private pista!: Text;
  private botonEstrella!: Boton;
  private botonRombo!: Boton;
  /** Azar propio de la máscara (decorativa): así redimensionar no altera la serie de ensayos. */
  private azarMascara!: Azar;

  // Geometría del ruedo (centro y radios).
  private cxA = 500;
  private cyA = 500;
  private rMax = 400;
  private rSectores = 330;

  private fase: 'fijacion' | 'destello' | 'mascara' | 'centro' | 'periferia' | 'resuelto' = 'resuelto';
  /** Figura central del ensayo: 0 = estrella, 1 = rombo. */
  private figura = 0;
  /** Dirección del punto (0-7, horario desde la derecha). */
  private direccion = 0;
  private exc = 300;
  /** Duración real del destello de este ensayo (ms). */
  private exposicion = 500;
  private interior = 0.32;
  private interiorBoton = 0.32;
  private nDistractores = 0;
  private readonly dX = new Float32Array(MAX_DISTRACTORES);
  private readonly dY = new Float32Array(MAX_DISTRACTORES);
  private readonly dGiro = new Float32Array(MAX_DISTRACTORES);
  private respCentro = -1;
  private respDireccion = -1;
  private preguntada = false;
  private idLimite = 0;
  private numero = 0;

  private ensayos = 0;
  private centroBien = 0;
  private periferiaPreguntada = 0;
  private periferiaBien = 0;
  private exposicionMin = Infinity;

  init(): void {
    this.azarMascara = this.azar.derivar();
    this.gFijacion = this.grafico();
    this.gPeriferia = this.grafico();
    this.gCentro = this.grafico();
    this.gMascara = this.grafico();
    this.capaSectores = this.contenedor();
    this.gSectores = this.grafico(this.capaSectores);
    if (!this.ctx.tactil) {
      for (let k = 0; k < DIRECCIONES; k++) {
        this.etiquetas.push(this.texto(TECLA_DIRECCION[k]!, { tam: 36, peso: '700', color: TENUE }, this.capaSectores));
      }
    }
    this.gMarcas = this.grafico();
    this.pregunta = this.texto('', { tam: 40, peso: '600', anchoMax: 400 });
    this.pista = this.texto('', { tam: 36, peso: '500', color: TENUE, anchoMax: 520 });

    this.botonEstrella = this.boton({
      id: 'estrella',
      teclas: ['ArrowLeft', 'KeyA'],
      atajo: '←',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
      dibujo: (g, _w, h) => trazarCentral(g, 0, this.interiorBoton, Math.min(h * 0.3, 54), TINTA),
    });
    this.botonRombo = this.boton({
      id: 'rombo',
      teclas: ['ArrowRight', 'KeyD'],
      atajo: '→',
      ancho: 100,
      alto: 100,
      color: this.ctx.color,
      dibujo: (g, _w, h) => trazarCentral(g, 1, this.interiorBoton, Math.min(h * 0.3, 54), TINTA),
    });

    this.gFijacion.visible = false;
    this.gCentro.visible = false;
    this.gPeriferia.visible = false;
    this.gMascara.visible = false;
    this.capaSectores.visible = false;
    this.mostrarBotones(false);
    this.disponer();
    this.despues(0.5, () => this.nuevoEnsayo());
  }

  private disponer(): void {
    const { ancho, alto, vertical, cx } = this.ctx;
    this.cxA = cx;
    this.cyA = alto / 2 - (vertical ? 90 : 0);
    // El ruedo es un círculo que cabe entero en el tablero: ahí dentro cae siempre el punto.
    this.rMax = Math.max(220, Math.min(ancho / 2, this.cyA, alto - this.cyA) - 55);
    this.rSectores = Math.min(this.rMax - 30, 340);
    const capas: Container[] = [this.gFijacion, this.gCentro, this.gPeriferia, this.gMascara, this.capaSectores, this.gMarcas];
    for (const c of capas) c.position.set(this.cxA, this.cyA);
    this.pregunta.position.set(this.cxA, this.cyA);
    this.pregunta.style.wordWrapWidth = Math.min(420, this.rSectores * 1.3);
    this.pista.position.set(this.cxA, this.cyA + R_FIGURA + 86);
    this.pista.style.wordWrapWidth = Math.min(560, this.rMax * 1.5);

    const altoBoton = vertical ? 190 : 150;
    const hueco = 28;
    const w = (Math.min(ancho - 72, 760) - hueco) / 2;
    const y = alto - 36 - altoBoton / 2;
    this.botonEstrella.colocar(cx - (w + hueco) / 2, y, w, altoBoton);
    this.botonRombo.colocar(cx + (w + hueco) / 2, y, w, altoBoton);

    // Cruz de fijación.
    this.gFijacion.clear();
    this.gFijacion.moveTo(-20, 0).lineTo(20, 0).moveTo(0, -20).lineTo(0, 20).stroke({ width: 5, color: APAGADO, cap: 'round' });

    this.pintarMascara();
    this.pintarSectores(-1, -1);
    for (let k = 0; k < this.etiquetas.length; k++) {
      this.etiquetas[k]!.position.set(Math.cos(k * PASO) * this.rSectores, Math.sin(k * PASO) * this.rSectores);
    }
    if (this.gCentro.visible) {
      this.exc = Math.min(this.exc, this.rMax);
      this.pintarEstimulo(TINTA, this.ctx.color);
    }
  }

  override resize(): void {
    this.disponer();
  }

  private mostrarBotones(si: boolean): void {
    this.botonEstrella.visible = si;
    this.botonRombo.visible = si;
    this.botonEstrella.activo = si;
    this.botonRombo.activo = si;
  }

  /** Máscara: un revoltijo de figuras grises que borra la imagen del destello. */
  private pintarMascara(): void {
    const g = this.gMascara;
    const az = this.azarMascara;
    const radio = this.rMax + 40;
    g.clear();
    for (let i = 0; i < 150; i++) {
      // Las primeras se amontonan en el centro, donde estaba la figura.
      const r = i < 28 ? az.rango(0, 120) : Math.sqrt(az.siguiente()) * radio;
      const a = az.rango(0, Math.PI * 2);
      const gris = az.entero(70, 215);
      dibujarFigura(
        g,
        az.elegir(FORMAS_MASCARA),
        Math.cos(a) * r,
        Math.sin(a) * r,
        az.rango(18, 44),
        (gris << 16) | (gris << 8) | gris,
        az.probabilidad(0.5) ? 'solido' : 'hueco',
        az.rango(0, Math.PI * 2),
        0.9,
      );
    }
  }

  /** Los ocho sectores de respuesta: `elegido` y `correcto` (o -1) se destacan. */
  private pintarSectores(elegido: number, correcto: number): void {
    const g = this.gSectores;
    g.clear();
    g.circle(0, 0, this.rSectores).stroke({ width: 2, color: BORDE, alpha: 0.5 });
    for (let k = 0; k < DIRECCIONES; k++) {
      const x = Math.cos(k * PASO) * this.rSectores;
      const y = Math.sin(k * PASO) * this.rSectores;
      const esElegido = k === elegido;
      const esCorrecto = k === correcto;
      g.circle(x, y, R_SECTOR).fill({ color: esElegido ? this.ctx.color : PANEL_CLARO, alpha: 0.92 });
      g.circle(x, y, R_SECTOR).stroke({ width: esCorrecto ? 8 : 3, color: esCorrecto ? this.ctx.color : BORDE });
    }
  }

  /** Reparte los distractores en la corona, lejos del centro, del punto y entre sí. */
  private generarPeriferia(): void {
    const n = this.ctx.practica ? 0 : Math.min(MAX_DISTRACTORES, this.p.distractores);
    const tx = Math.cos(this.direccion * PASO) * this.exc;
    const ty = Math.sin(this.direccion * PASO) * this.exc;
    const dentro = 150 * 150;
    const fuera = this.rMax * this.rMax;
    let puestos = 0;
    for (let intento = 0; puestos < n && intento < n * 30; intento++) {
      const a = this.azar.rango(0, Math.PI * 2);
      const r = Math.sqrt(this.azar.rango(dentro, fuera));
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (Math.hypot(x - tx, y - ty) < 95) continue;
      let libre = true;
      for (let j = 0; j < puestos; j++) {
        if (Math.hypot(x - this.dX[j]!, y - this.dY[j]!) < 62) {
          libre = false;
          break;
        }
      }
      if (!libre) continue;
      this.dX[puestos] = x;
      this.dY[puestos] = y;
      this.dGiro[puestos] = this.azar.rango(0, Math.PI * 2);
      puestos++;
    }
    this.nDistractores = puestos;
  }

  /** Dibuja el estímulo completo (figura central, distractores y punto). */
  private pintarEstimulo(colorCentro: number, colorPunto: number): void {
    this.gCentro.clear();
    trazarCentral(this.gCentro, this.figura, this.interior, R_FIGURA, colorCentro);
    const g = this.gPeriferia;
    g.clear();
    for (let i = 0; i < this.nDistractores; i++) {
      dibujarFigura(g, 'triangulo', this.dX[i]!, this.dY[i]!, 22, TENUE, 'hueco', this.dGiro[i]!, 0.8);
    }
    // El punto destaca por forma (disco macizo con aro) y por brillo, no por color.
    const tx = Math.cos(this.direccion * PASO) * this.exc;
    const ty = Math.sin(this.direccion * PASO) * this.exc;
    g.circle(tx, ty, R_OBJETIVO).fill({ color: TINTA });
    g.circle(tx, ty, R_OBJETIVO + 13).stroke({ width: 6, color: colorPunto });
  }

  private nuevoEnsayo(): void {
    const p = this.p;
    const practica = this.ctx.practica;
    this.numero++;
    this.figura = this.azar.probabilidad(0.5) ? 0 : 1;
    this.direccion = this.azar.entero(0, DIRECCIONES - 1);
    this.exc = Math.min(p.excentricidad, this.rMax);
    this.interior = interiorEstrella(practica ? 0 : p.similitud);
    // En la práctica el destello es largo; en zen se alarga con el resto de tiempos.
    this.exposicion = practica ? 900 : p.exposicion * this.ctx.factorTiempo;
    this.generarPeriferia();
    this.respCentro = -1;
    this.respDireccion = -1;
    this.preguntada = false;
    if (this.interior !== this.interiorBoton) {
      this.interiorBoton = this.interior;
      this.botonEstrella.refrescar();
    }

    this.fase = 'fijacion';
    this.gFijacion.visible = true;
    this.gCentro.visible = false;
    this.gPeriferia.visible = false;
    this.gMascara.visible = false;
    this.capaSectores.visible = false;
    this.gMarcas.clear();
    this.mostrarBotones(false);
    this.pregunta.text = '';
    this.pista.text = practica ? 'Mira a la cruz: ahora viene el destello' : '';
    this.despues(practica ? 1.4 : this.azar.rango(0.6, 0.9), () => this.destello());
  }

  private destello(): void {
    this.pintarEstimulo(TINTA, this.ctx.color);
    this.gFijacion.visible = false;
    this.gCentro.visible = true;
    this.gPeriferia.visible = true;
    this.pista.text = '';
    this.ctx.marcarEstimulo();
    this.fase = 'destello';
    this.despues(this.exposicion / 1000, () => this.enmascarar());
  }

  private enmascarar(): void {
    this.gCentro.visible = false;
    this.gPeriferia.visible = false;
    this.gMascara.rotation = this.azarMascara.entero(0, 3) * (Math.PI / 2);
    this.gMascara.visible = true;
    this.fase = 'mascara';
    this.despues(T_MASCARA, () => this.preguntarCentro());
  }

  private preguntarCentro(): void {
    this.gMascara.visible = false;
    this.fase = 'centro';
    this.pregunta.text = '¿Qué figura había en el centro?';
    this.mostrarBotones(true);
    this.botonEstrella.resaltar(this.ctx.practica && this.figura === 0);
    this.botonRombo.resaltar(this.ctx.practica && this.figura === 1);
    if (!this.ctx.practica) {
      this.idLimite = this.despues(LIMITE_PREGUNTA * this.ctx.factorTiempo, () => this.resolver());
    }
  }

  private preguntarPeriferia(): void {
    this.fase = 'periferia';
    this.preguntada = true;
    this.mostrarBotones(false);
    this.botonEstrella.resaltar(false);
    this.botonRombo.resaltar(false);
    this.pregunta.text = '¿Dónde estaba el punto?';
    // En la práctica, el sector correcto va señalado.
    this.pintarSectores(-1, this.ctx.practica ? this.direccion : -1);
    this.capaSectores.visible = true;
    if (!this.ctx.practica) {
      this.idLimite = this.despues(LIMITE_PREGUNTA * this.ctx.factorTiempo, () => this.resolver());
    }
  }

  onInput(e: Entrada): void {
    if (e.tipo !== 'abajo' && e.tipo !== 'tecla') return;
    if (this.fase === 'centro') {
      const r = e.zona === 'estrella' ? 0 : e.zona === 'rombo' ? 1 : -1;
      if (r < 0) return;
      this.respCentro = r;
      this.ctx.cancelar(this.idLimite);
      this.ctx.sonido.efecto('toque');
      this.preguntarPeriferia();
      return;
    }
    if (this.fase !== 'periferia') return;
    let d = -1;
    if (e.tipo === 'abajo') {
      const dx = e.x - this.cxA;
      const dy = e.y - this.cyA;
      // Un toque demasiado cerca del centro no dice ninguna dirección.
      if (Math.hypot(dx, dy) >= this.rSectores * 0.35) d = direccionDe(dx, dy);
    } else if (e.caracter !== '') {
      d = TECLA_DIRECCION.indexOf(e.caracter);
    }
    if (d < 0) return;
    this.respDireccion = d;
    this.ctx.cancelar(this.idLimite);
    this.ctx.sonido.efecto('toque');
    this.resolver();
  }

  /** Cierra el ensayo y enseña lo que había (también si se agotó el plazo de una pregunta). */
  private resolver(): void {
    if (this.fase !== 'centro' && this.fase !== 'periferia') return;
    this.fase = 'resuelto';
    this.ctx.cancelar(this.idLimite);
    const centroBien = this.respCentro === this.figura;
    const puntoBien = this.respDireccion === this.direccion;
    const omision = this.respCentro < 0 || this.respDireccion < 0;
    this.ensayos++;
    if (centroBien) this.centroBien++;
    if (this.preguntada) {
      this.periferiaPreguntada++;
      if (puntoBien) this.periferiaBien++;
    }

    // Se vuelve a enseñar el estímulo, con ✓ o ✗ en cada parte (nunca solo con color).
    this.mostrarBotones(false);
    this.capaSectores.visible = false;
    this.pregunta.text = '';
    this.pintarEstimulo(centroBien ? ACIERTO : AVISO, puntoBien ? ACIERTO : AVISO);
    this.gCentro.visible = true;
    this.gPeriferia.visible = true;
    const tx = Math.cos(this.direccion * PASO) * this.exc;
    const ty = Math.sin(this.direccion * PASO) * this.exc;
    const m = this.gMarcas;
    m.clear();
    dibujarMarca(m, centroBien ? 'bien' : 'mal', 0, -R_FIGURA - 44, 22, centroBien ? ACIERTO : FALLO);
    // La marca del punto va hacia dentro, para que no se salga del tablero.
    dibujarMarca(m, puntoBien ? 'bien' : 'mal', tx * 0.8, ty * 0.8, 20, puntoBien ? ACIERTO : FALLO);
    if (!puntoBien && this.respDireccion >= 0) {
      // Dónde señaló el jugador.
      const ax = Math.cos(this.respDireccion * PASO) * this.exc;
      const ay = Math.sin(this.respDireccion * PASO) * this.exc;
      m.circle(ax, ay, R_OBJETIVO + 13).stroke({ width: 4, color: FALLO, alpha: 0.85 });
    }

    const x = this.cxA;
    const y = this.cyA - R_FIGURA;
    if (centroBien && puntoBien) {
      if (this.exposicion < this.exposicionMin) this.exposicionMin = this.exposicion;
      this.pista.text = '';
      this.marcador.acierto({ peso: pesoDestello(this.exposicion), x, y });
    } else {
      this.marcador.fallo({ tipo: omision ? 'omision' : 'error', x, y });
      this.pista.text = centroBien
        ? 'El punto estaba ahí'
        : this.figura === 0
          ? 'Era una estrella'
          : 'Era un rombo';
    }
    this.despues(centroBien && puntoBien ? 0.9 : 1.5, () => {
      this.gCentro.visible = false;
      this.gPeriferia.visible = false;
      this.gMarcas.clear();
      this.pista.text = '';
      this.ctx.seguir(0.25, () => this.nuevoEnsayo());
    });
  }

  override getResult(): ResultadoJuego {
    const extra: Record<string, number> = {};
    if (Number.isFinite(this.exposicionMin)) extra.exposicionMin = this.exposicionMin;
    if (this.ensayos > 0) extra.aciertoCentro = this.centroBien / this.ensayos;
    if (this.periferiaPreguntada > 0) extra.aciertoPeriferia = this.periferiaBien / this.periferiaPreguntada;
    return { extra };
  }
}
