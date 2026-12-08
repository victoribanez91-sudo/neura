/**
 * Informe de una evaluación, dibujado en un lienzo A4 (lo que se ve es lo que se exporta a
 * PDF): percentiles por prueba con su intervalo, evolución entre evaluaciones, referencia
 * externa y fuentes. Fondo blanco, pensado para imprimir.
 */
import { AVISO_ORIENTATIVO, NN_JOVENES, WOODS_2015 } from '../../evaluacion/baremos';
import { PRUEBAS, lineasDeResultado, type LineaResultado } from '../../evaluacion/protocolo';
import { ORDEN_PRUEBAS, type EvaluacionNeuro, type IdPrueba, type ReferenciaExterna } from '../../evaluacion/tipos';
import { fechaCorta, fechaLarga } from '../../nucleo/fechas';

export const ANCHO_INFORME = 1240;
export const ALTO_INFORME = 1754;

const FUENTE = '"Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const M = 72;
const C = {
  tinta: '#121526',
  tinta2: '#454c63',
  tinta3: '#6b7288',
  borde: 'rgba(20,26,48,0.14)',
  pista: 'rgba(20,26,48,0.07)',
  margen: '#b9d4f6',
  barra: '#257de0',
  aviso: '#8a5a00',
  fondoAviso: '#fff6dd',
  mejor: '#15803d',
  peor: '#b45309',
};

type Ctx = CanvasRenderingContext2D;

function texto(g: Ctx, t: string, x: number, y: number, tam: number, color: string, peso = 500, alinear: CanvasTextAlign = 'left'): void {
  g.font = `${peso} ${tam}px ${FUENTE}`;
  g.fillStyle = color;
  g.textAlign = alinear;
  g.textBaseline = 'alphabetic';
  g.fillText(t, x, y);
}

/** Escribe un párrafo partido en líneas; devuelve la y de la línea siguiente. */
function parrafo(g: Ctx, t: string, x: number, y: number, ancho: number, tam: number, color: string, peso = 500, maxLineas = 9): number {
  g.font = `${peso} ${tam}px ${FUENTE}`;
  g.fillStyle = color;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const palabras = t.split(' ');
  let linea = '';
  let n = 0;
  for (const p of palabras) {
    const prueba = linea ? `${linea} ${p}` : p;
    if (g.measureText(prueba).width > ancho && linea) {
      n++;
      if (n === maxLineas) {
        g.fillText(linea.replace(/.{0,2}$/, '…'), x, y);
        return y + tam * 1.38;
      }
      g.fillText(linea, x, y);
      y += tam * 1.38;
      linea = p;
    } else linea = prueba;
  }
  if (linea) {
    g.fillText(linea, x, y);
    y += tam * 1.38;
  }
  return y;
}

function redondeado(g: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** Puntuaciones de la misma línea en todas las evaluaciones, de la más antigua a la más reciente. */
function historia(id: IdPrueba, etiqueta: string, todas: readonly EvaluacionNeuro[]): { fecha: number; numero: number }[] {
  const v: { fecha: number; numero: number }[] = [];
  for (const ev of todas) {
    const r = ev.resultados[id];
    if (!r) continue;
    const l = lineasDeResultado(id, r, ev).find((x) => x.etiqueta === etiqueta);
    if (l) v.push({ fecha: ev.fecha, numero: l.numero });
  }
  return v.sort((a, b) => a.fecha - b.fecha);
}

/** Minigráfico de evolución: un punto por evaluación; el de esta, resaltado. */
function evolucion(g: Ctx, puntos: readonly { fecha: number; numero: number }[], actual: number, x: number, y: number, w: number, h: number, mejorAlto: boolean): void {
  if (puntos.length < 2) {
    texto(g, 'Primera vez', x + w, y + h / 2 + 5, 15, C.tinta3, 500, 'right');
    return;
  }
  const ultimos = puntos.slice(-8);
  const valores = ultimos.map((p) => p.numero);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const px = (i: number): number => x + 8 + (i * (w - 16)) / (ultimos.length - 1);
  const py = (v: number): number => {
    const t = max === min ? 0.5 : (v - min) / (max - min);
    return y + h - 6 - (mejorAlto ? t : 1 - t) * (h - 12);
  };
  g.strokeStyle = C.tinta3;
  g.lineWidth = 2;
  g.beginPath();
  ultimos.forEach((p, i) => (i === 0 ? g.moveTo(px(i), py(p.numero)) : g.lineTo(px(i), py(p.numero))));
  g.stroke();
  ultimos.forEach((p, i) => {
    const esta = p.fecha === actual;
    g.beginPath();
    g.arc(px(i), py(p.numero), esta ? 6 : 4, 0, Math.PI * 2);
    g.fillStyle = esta ? C.barra : '#ffffff';
    g.fill();
    g.strokeStyle = esta ? C.barra : C.tinta3;
    g.stroke();
  });
}

const X_NOMBRE = M;
const X_VALOR = 372;
const X_EJE = 560;
const W_EJE = 380;
const X_EVOL = 990;
const W_EVOL = ANCHO_INFORME - M - X_EVOL;

function ejePercentil(g: Ctx, y: number): void {
  for (const p of [0, 25, 50, 75, 100]) {
    const x = X_EJE + (p / 100) * W_EJE;
    texto(g, String(p), x, y, 14, C.tinta3, 500, 'center');
  }
  texto(g, 'Percentil', X_EJE - 14, y, 14, C.tinta3, 600, 'right');
  texto(g, 'Evolución', X_EVOL + W_EVOL, y, 14, C.tinta3, 600, 'right');
}

function filaLinea(g: Ctx, nombre: string, l: LineaResultado, puntos: readonly { fecha: number; numero: number }[], fecha: number, y: number, alto: number): void {
  const base = y + alto / 2;
  if (l.principal) texto(g, nombre, X_NOMBRE, base - 3, 19, C.tinta, 650);
  texto(g, l.nota ? `${l.etiqueta} · ${l.nota}` : l.etiqueta, X_NOMBRE, base + (l.principal ? 19 : 6), 15, C.tinta3);
  texto(g, l.valor, X_VALOR, base + 6, 18, C.tinta, 600);

  const c = l.comparacion;
  if (c) {
    if (c.disponible) {
      // Pista, intervalo aproximado (banda clara) y rango percentil (banda oscura).
      g.fillStyle = C.pista;
      redondeado(g, X_EJE, base - 7, W_EJE, 14, 7);
      g.fill();
      for (const p of [25, 50, 75]) {
        g.fillStyle = 'rgba(20,26,48,0.18)';
        g.fillRect(X_EJE + (p / 100) * W_EJE - 0.5, base - 11, 1, 22);
      }
      const x1 = X_EJE + (c.margenMin / 100) * W_EJE;
      const x2 = X_EJE + (c.margenMax / 100) * W_EJE;
      g.fillStyle = C.margen;
      redondeado(g, x1, base - 7, Math.max(8, x2 - x1), 14, 7);
      g.fill();
      const a = X_EJE + (c.pMin / 100) * W_EJE;
      const b = X_EJE + (c.pMax / 100) * W_EJE;
      g.fillStyle = C.barra;
      redondeado(g, Math.min(a, X_EJE + W_EJE - 10), base - 7, Math.max(10, b - a), 14, 7);
      g.fill();
      texto(g, `P ${c.texto}`, X_EJE - 14, base + 6, 17, C.tinta, 650, 'right');
    } else {
      parrafo(g, `Sin comparación: ${c.motivo}`, X_EJE - 60, base - 8, W_EJE + 60, 13.5, C.tinta3, 500, 2);
    }
  }
  evolucion(g, puntos, fecha, X_EVOL, y + 8, W_EVOL, alto - 16, l.mejorAlto);
  if (puntos.length >= 2) {
    const i = puntos.findIndex((p) => p.fecha === fecha);
    if (i > 0) {
      const dif = puntos[i]!.numero - puntos[i - 1]!.numero;
      if (dif !== 0) {
        const mejor = dif > 0 === l.mejorAlto;
        const n = Math.abs(dif) >= 10 || Number.isInteger(dif) ? String(Math.round(Math.abs(dif))) : Math.abs(dif).toFixed(1).replace('.', ',');
        texto(g, `${dif > 0 ? '+' : '−'}${n}`, X_EVOL - 12, base + 6, 15, mejor ? C.mejor : C.peor, 650, 'right');
      }
    }
  }
}

export interface DatosInformeNeuro {
  evaluacion: EvaluacionNeuro;
  /** Todas las evaluaciones (para la evolución). */
  todas: readonly EvaluacionNeuro[];
  referencias: readonly ReferenciaExterna[];
}

export function dibujarInformeNeuro(lienzo: HTMLCanvasElement, d: DatosInformeNeuro, escala = 2): void {
  lienzo.width = ANCHO_INFORME * escala;
  lienzo.height = ALTO_INFORME * escala;
  const g = lienzo.getContext('2d');
  if (!g) throw new Error('No se ha podido crear el lienzo del informe.');
  g.setTransform(escala, 0, 0, escala, 0, 0);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, ANCHO_INFORME, ALTO_INFORME);
  const ev = d.evaluacion;
  const W = ANCHO_INFORME - 2 * M;

  // Cabecera.
  texto(g, 'NEURA', M, 78, 18, C.barra, 800);
  texto(g, 'Evaluación neuropsicológica', M, 122, 38, C.tinta, 750);
  const f = fechaLarga(ev.fecha);
  texto(g, f.charAt(0).toUpperCase() + f.slice(1), M, 156, 19, C.tinta2);
  const perfil = [
    ev.edad !== null ? `${ev.edad} años` : 'Edad sin indicar',
    ev.estudios !== null ? `${ev.estudios} años de estudios` : 'Estudios sin indicar',
    `${ev.dispositivo.nombre} (${ev.dispositivo.detalle}, ${Math.round(ev.calibracion.hz)} Hz)`,
    `retardo estimado ${Math.round(ev.calibracion.retardoEstimado)} ± ${Math.round(ev.calibracion.duda)} ms`,
  ];
  texto(g, perfil.join('  ·  '), M, 186, 16, C.tinta3);

  // Aviso.
  g.fillStyle = C.fondoAviso;
  redondeado(g, M, 206, W, ev.antesDeTiempo ? 66 : 44, 10);
  g.fill();
  texto(g, AVISO_ORIENTATIVO + '.', M + 18, 234, 17, C.aviso, 650);
  if (ev.antesDeTiempo) texto(g, 'Hecha antes de los tres meses recomendados: la práctica puede haber mejorado el resultado.', M + 18, 258, 15, C.aviso);
  let y = ev.antesDeTiempo ? 310 : 288;

  // Pruebas con comparación.
  texto(g, 'Comparación con población de referencia', M, y, 22, C.tinta, 700);
  y += 30;
  ejePercentil(g, y);
  y += 12;
  const conBaremo = ORDEN_PRUEBAS.filter((id) => PRUEBAS[id].conBaremo);
  for (const id of conBaremo) {
    const r = ev.resultados[id];
    if (!r) continue;
    const lineas = lineasDeResultado(id, r, ev);
    g.fillStyle = C.borde;
    g.fillRect(M, y, W, 1);
    lineas.forEach((l) => {
      const alto = l.principal ? 58 : 40;
      filaLinea(g, PRUEBAS[id].nombre, l, historia(id, l.etiqueta, d.todas), ev.fecha, y, alto);
      y += alto;
    });
  }
  g.fillStyle = C.borde;
  g.fillRect(M, y, W, 1);
  y += 14;
  g.fillStyle = C.barra;
  redondeado(g, M, y - 1, 26, 12, 6);
  g.fill();
  texto(g, 'rango percentil de la fuente', M + 34, y + 10, 14, C.tinta3);
  g.fillStyle = C.margen;
  redondeado(g, M + 250, y - 1, 26, 12, 6);
  g.fill();
  texto(g, 'intervalo aproximado', M + 284, y + 10, 14, C.tinta3);
  y += 50;

  // Pruebas contra uno mismo.
  texto(g, 'Solo contra ti mismo (sin comparación poblacional)', M, y, 22, C.tinta, 700);
  y += 12;
  for (const id of ORDEN_PRUEBAS.filter((x) => !PRUEBAS[x].conBaremo)) {
    const r = ev.resultados[id];
    if (!r) continue;
    g.fillStyle = C.borde;
    g.fillRect(M, y, W, 1);
    const l = lineasDeResultado(id, r, ev)[0]!;
    filaLinea(g, PRUEBAS[id].nombre, { ...l, etiqueta: PRUEBAS[id].mide }, historia(id, l.etiqueta, d.todas), ev.fecha, y, 54);
    if (r.tipo === 'aciertos') texto(g, `en ${Math.floor(r.segundos / 60)} min ${r.segundos % 60} s`, X_EJE - 60, y + 33, 15, C.tinta3);
    y += 54;
  }
  g.fillStyle = C.borde;
  g.fillRect(M, y, W, 1);
  y += 42;

  // Referencia externa.
  const ref = d.referencias.slice().sort((a, b) => b.fecha - a.fecha)[0];
  if (ref) {
    texto(g, 'Referencia externa (dato oficial introducido por ti)', M, y, 22, C.tinta, 700);
    y += 30;
    const partes = [
      `${ref.prueba}, ${fechaCorta(ref.fecha)}`,
      ...(ref.ci !== null ? [`CI total ${ref.ci}`] : []),
      ...Object.entries(ref.indices).map(([k, v]) => `${k} ${v}`),
    ];
    y = parrafo(g, partes.join('  ·  ') + (ref.nota ? `. ${ref.nota}` : ''), M, y, W, 17, C.tinta2, 500, 2);
    y += 22;
  }

  // Pie: fuentes y por qué no hay CI.
  const pie = [
    `Fuentes. Dígitos, Cubos de Corsi, Letras y números y Trail Making Test: ${NN_JOVENES.referencia}; puntuaciones escalares ajustadas por edad y años de estudios, 179 personas de 18 a 49 años. Tiempo de reacción: ${WOODS_2015.referencia}; muy orientativo.`,
    'Por qué no hay un CI: un cociente intelectual solo sale de una batería completa y baremada, aplicada por un profesional en condiciones controladas. Estas pruebas cubren una parte de esas capacidades y en formato digital, así que sumarlas en un único número daría una cifra con apariencia de precisión que no tiene.',
    'El intervalo aproximado es un punto escalar arriba y abajo (en el tiempo de reacción, el margen del retardo del equipo). El tablero de Corsi y las láminas del TMT son versiones digitales generadas por programa.',
  ];
  let yPie = ALTO_INFORME - 196;
  g.fillStyle = C.borde;
  g.fillRect(M, yPie - 22, W, 1);
  for (const p of pie) yPie = parrafo(g, p, M, yPie, W, 13.5, C.tinta3, 500, 4) + 5;
}

export function lienzoABlobJpeg(lienzo: HTMLCanvasElement, calidad = 0.93): Promise<Blob> {
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error('No se ha podido generar la imagen.'))), 'image/jpeg', calidad);
  });
}
