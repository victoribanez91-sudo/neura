/**
 * El informe mensual como imagen: se dibuja con Canvas 2D (sin capturar la pantalla), así
 * sale idéntico y nítido en cualquier dispositivo, a tamaño A4 a 300 ppp. La misma imagen
 * sirve para compartir (PNG) y para el PDF.
 *
 * Aquí solo se dibuja: los textos y cifras llegan ya preparados en `DatosPoster`.
 */

export interface CifraPoster {
  nombre: string;
  valor: string;
  nota?: string;
}

export interface AreaPoster {
  nombre: string;
  valor: number | null;
  /** Cambio en el mes (null si no hay dato al principio o al final). */
  cambio: number | null;
  /** Color de identidad del área (solo para el punto que acompaña al nombre). */
  color: string;
}

export interface DatosPoster {
  /** «Noviembre de 2026». */
  titulo: string;
  /** «Del 1 al 30 de noviembre». */
  periodo: string;
  /** Hasta ocho cifras, de cuatro en cuatro. */
  cifras: CifraPoster[];
  indice: { valor: string; nota: string; signo: 'mas' | 'menos' | 'igual' | 'sin' };
  areas: AreaPoster[];
  /** Valor que llena la barra de un área. */
  tope: number;
  masJugados: Array<{ nombre: string; valor: string }>;
  records: Array<{ nombre: string; valor: string }>;
  /** Nombres de los logros del mes. */
  logros: string[];
  /** «Generado con Neura el 8 dic 2026». */
  pie: string;
}

export type TemaPoster = 'oscuro' | 'claro';

/** Tamaño lógico (proporción A4). Con escala 2 resulta 2480 × 3508 px: A4 a 300 ppp. */
export const ANCHO_POSTER = 1240;
export const ALTO_POSTER = 1754;

const FUENTE = '"Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const M = 84;

interface Paleta {
  fondo: string;
  tarjeta: string;
  borde: string;
  tinta: string;
  tinta2: string;
  tinta3: string;
  pista: string;
  barra: string;
  mas: string;
  menos: string;
}

const PALETAS: Record<TemaPoster, Paleta> = {
  oscuro: {
    fondo: '#080a12',
    tarjeta: 'rgba(255,255,255,0.055)',
    borde: 'rgba(255,255,255,0.12)',
    tinta: '#f3f5fb',
    tinta2: '#b6bdd0',
    tinta3: '#8891a6',
    pista: 'rgba(255,255,255,0.1)',
    barra: '#338ced',
    mas: '#4ade80',
    menos: '#fbbf24',
  },
  // El claro es el del PDF: fondo blanco, pensado para imprimir sin gastar tinta.
  claro: {
    fondo: '#ffffff',
    tarjeta: '#f4f5fa',
    borde: 'rgba(20,26,48,0.13)',
    tinta: '#121526',
    tinta2: '#454c63',
    tinta3: '#636a80',
    pista: 'rgba(20,26,48,0.09)',
    barra: '#257de0',
    mas: '#15803d',
    menos: '#a16207',
  },
};

type Ctx = CanvasRenderingContext2D;

interface EstiloTexto {
  tam: number;
  peso?: number;
  color: string;
  alinear?: CanvasTextAlign;
  /** Si el texto no cabe, se recorta con puntos suspensivos. */
  anchoMax?: number;
  espaciado?: number;
}

function ponerFuente(g: Ctx, e: EstiloTexto): void {
  g.font = `${e.peso ?? 500} ${e.tam}px ${FUENTE}`;
  g.fillStyle = e.color;
  g.textAlign = e.alinear ?? 'left';
  g.textBaseline = 'alphabetic';
  // No todos los navegadores lo admiten; donde no, simplemente no hay espaciado extra.
  (g as Ctx & { letterSpacing?: string }).letterSpacing = `${e.espaciado ?? 0}px`;
}

function recortar(g: Ctx, texto: string, ancho: number): string {
  if (g.measureText(texto).width <= ancho) return texto;
  let t = texto;
  while (t.length > 1 && g.measureText(t + '…').width > ancho) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

function texto(g: Ctx, cadena: string, x: number, y: number, e: EstiloTexto): void {
  ponerFuente(g, e);
  g.fillText(e.anchoMax ? recortar(g, cadena, e.anchoMax) : cadena, x, y);
}

/** Texto con saltos de línea automáticos. Devuelve la y de la última línea. */
function parrafo(g: Ctx, cadena: string, x: number, y: number, ancho: number, interlinea: number, e: EstiloTexto): number {
  ponerFuente(g, e);
  let linea = '';
  let yy = y;
  for (const palabra of cadena.split(' ')) {
    const prueba = linea ? `${linea} ${palabra}` : palabra;
    if (linea && g.measureText(prueba).width > ancho) {
      g.fillText(linea, x, yy);
      linea = palabra;
      yy += interlinea;
    } else {
      linea = prueba;
    }
  }
  if (linea) g.fillText(linea, x, yy);
  return yy;
}

function caja(g: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function degradadoMarca(g: Ctx, x0: number, y0: number, x1: number, y1: number): CanvasGradient {
  const d = g.createLinearGradient(x0, y0, x1, y1);
  d.addColorStop(0, '#8b9cff');
  d.addColorStop(0.5, '#a78bfa');
  d.addColorStop(1, '#5eead4');
  return d;
}

/** El logotipo (la «N» de nodos), igual que el de la app. */
function logo(g: Ctx, x: number, y: number, lado: number, p: Paleta, tema: TemaPoster): void {
  const k = lado / 64;
  const trazo = degradadoMarca(g, x, y, x + lado, y + lado);
  caja(g, x + 2 * k, y + 2 * k, 60 * k, 60 * k, 16 * k);
  g.fillStyle = tema === 'oscuro' ? '#0d1020' : '#ffffff';
  g.fill();
  g.lineWidth = 2.5 * k;
  g.strokeStyle = trazo;
  g.stroke();
  g.beginPath();
  g.moveTo(x + 20 * k, y + 45 * k);
  g.lineTo(x + 20 * k, y + 19 * k);
  g.lineTo(x + 44 * k, y + 45 * k);
  g.lineTo(x + 44 * k, y + 19 * k);
  g.lineWidth = 4.5 * k;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke();
  const nodos: Array<[number, number, string]> = [
    [20, 45, '#8b9cff'],
    [20, 19, '#a78bfa'],
    [44, 45, '#a78bfa'],
    [44, 19, '#5eead4'],
  ];
  for (const [nx, ny, color] of nodos) {
    g.beginPath();
    g.arc(x + nx * k, y + ny * k, 4.6 * k, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  }
  void p;
}

function titulillo(g: Ctx, cadena: string, x: number, y: number, p: Paleta): void {
  texto(g, cadena.toLocaleUpperCase('es'), x, y, { tam: 22, peso: 700, color: p.tinta3, espaciado: 2.2 });
}

/** Dibuja el informe en el lienzo (que queda con el tamaño de exportación). */
export function dibujarPoster(lienzo: HTMLCanvasElement, d: DatosPoster, tema: TemaPoster, escala = 2): void {
  lienzo.width = ANCHO_POSTER * escala;
  lienzo.height = ALTO_POSTER * escala;
  const g = lienzo.getContext('2d');
  if (!g) throw new Error('No se puede dibujar el informe en este dispositivo.');
  const p = PALETAS[tema];
  const W = ANCHO_POSTER;
  const H = ALTO_POSTER;
  g.setTransform(escala, 0, 0, escala, 0, 0);

  // ── Fondo ──
  g.fillStyle = p.fondo;
  g.fillRect(0, 0, W, H);
  if (tema === 'oscuro') {
    const luz = g.createRadialGradient(W * 0.1, 0, 0, W * 0.1, 0, W * 0.95);
    luz.addColorStop(0, 'rgba(139,156,255,0.22)');
    luz.addColorStop(0.5, 'rgba(139,156,255,0.05)');
    luz.addColorStop(1, 'rgba(139,156,255,0)');
    g.fillStyle = luz;
    g.fillRect(0, 0, W, H);
    const luz2 = g.createRadialGradient(W, H * 0.62, 0, W, H * 0.62, W * 0.8);
    luz2.addColorStop(0, 'rgba(94,234,212,0.1)');
    luz2.addColorStop(1, 'rgba(94,234,212,0)');
    g.fillStyle = luz2;
    g.fillRect(0, 0, W, H);
  } else {
    g.fillStyle = degradadoMarca(g, 0, 0, W, 0);
    g.fillRect(0, 0, W, 10);
  }

  // ── Cabecera ──
  logo(g, M, 70, 60, p, tema);
  texto(g, 'NEURA', M + 78, 112, { tam: 30, peso: 800, color: p.tinta, espaciado: 5 });
  texto(g, 'Informe mensual', W - M, 110, { tam: 26, peso: 500, color: p.tinta3, alinear: 'right' });

  texto(g, d.titulo, M - 3, 236, { tam: 82, peso: 800, color: p.tinta, anchoMax: W - 2 * M, espaciado: -2 });
  texto(g, d.periodo, M, 284, { tam: 28, peso: 500, color: p.tinta2 });

  // ── Cifras ──
  let y = 326;
  const hueco = 18;
  const anchoCifra = (W - 2 * M - 3 * hueco) / 4;
  const altoCifra = 134;
  d.cifras.slice(0, 8).forEach((c, i) => {
    const x = M + (i % 4) * (anchoCifra + hueco);
    const yy = y + Math.floor(i / 4) * (altoCifra + hueco);
    caja(g, x, yy, anchoCifra, altoCifra, 26);
    g.fillStyle = p.tarjeta;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = p.borde;
    g.stroke();
    texto(g, c.nombre, x + 24, yy + 40, { tam: 23, peso: 600, color: p.tinta3, anchoMax: anchoCifra - 48 });
    texto(g, c.valor, x + 24, yy + 90, { tam: 46, peso: 800, color: p.tinta, anchoMax: anchoCifra - 48, espaciado: -1 });
    if (c.nota) texto(g, c.nota, x + 24, yy + 117, { tam: 20, peso: 500, color: p.tinta3, anchoMax: anchoCifra - 48 });
  });
  y += Math.ceil(Math.min(d.cifras.length, 8) / 4) * (altoCifra + hueco) + 6;

  // ── Índice global ──
  const altoIndice = 144;
  caja(g, M, y, W - 2 * M, altoIndice, 28);
  g.fillStyle = p.tarjeta;
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = degradadoMarca(g, M, y, W - M, y + altoIndice);
  g.stroke();
  titulillo(g, 'Índice global', M + 32, y + 48, p);
  texto(g, d.indice.valor, M + 30, y + 118, { tam: 74, peso: 800, color: p.tinta, espaciado: -2 });
  const colorNota = d.indice.signo === 'mas' ? p.mas : d.indice.signo === 'menos' ? p.menos : p.tinta2;
  const flecha = d.indice.signo === 'mas' ? '▲ ' : d.indice.signo === 'menos' ? '▼ ' : '';
  texto(g, flecha + d.indice.nota, W - M - 32, y + 78, { tam: 30, peso: 650, color: colorNota, alinear: 'right', anchoMax: 640 });
  texto(g, 'De 0 a 1000. Compara tu rendimiento contigo, no con otras personas.', W - M - 32, y + 116, {
    tam: 20,
    peso: 500,
    color: p.tinta3,
    alinear: 'right',
    anchoMax: 700,
  });
  y += altoIndice + 50;

  // ── Áreas ──
  titulillo(g, 'Las ocho áreas', M, y, p);
  texto(g, 'ÍNDICE', W - M - 150, y, { tam: 18, peso: 700, color: p.tinta3, alinear: 'right', espaciado: 1.5 });
  texto(g, 'CAMBIO', W - M, y, { tam: 18, peso: 700, color: p.tinta3, alinear: 'right', espaciado: 1.5 });
  y += 20;
  const filaArea = 46;
  const xBarra = M + 290;
  const anchoBarra = W - M - 250 - xBarra;
  for (const a of d.areas) {
    const cy = y + filaArea / 2;
    g.beginPath();
    g.arc(M + 9, cy, 8, 0, Math.PI * 2);
    g.fillStyle = a.color;
    g.fill();
    texto(g, a.nombre, M + 32, cy + 10, { tam: 28, peso: 600, color: a.valor === null ? p.tinta3 : p.tinta, anchoMax: 240 });
    caja(g, xBarra, cy - 6, anchoBarra, 12, 6);
    g.fillStyle = p.pista;
    g.fill();
    if (a.valor !== null && a.valor > 0) {
      const w = Math.max(12, (anchoBarra * Math.min(a.valor, d.tope)) / Math.max(1, d.tope));
      caja(g, xBarra, cy - 6, w, 12, 6);
      g.fillStyle = p.barra;
      g.fill();
    }
    texto(g, a.valor === null ? '—' : String(Math.round(a.valor)), W - M - 150, cy + 10, { tam: 28, peso: 750, color: p.tinta, alinear: 'right' });
    if (a.cambio === null) {
      texto(g, '—', W - M, cy + 10, { tam: 26, peso: 600, color: p.tinta3, alinear: 'right' });
    } else {
      const signo = a.cambio > 0 ? '▲ ' : a.cambio < 0 ? '▼ ' : '';
      const color = a.cambio > 0 ? p.mas : a.cambio < 0 ? p.menos : p.tinta3;
      texto(g, signo + String(Math.abs(Math.round(a.cambio))), W - M, cy + 10, { tam: 26, peso: 700, color, alinear: 'right' });
    }
    y += filaArea;
  }
  y += 40;

  // ── Dos columnas: lo más jugado y récords ──
  const anchoCol = (W - 2 * M - 60) / 2;
  const columna = (x: number, titulo: string, filas: Array<{ nombre: string; valor: string }>, vacio: string): void => {
    titulillo(g, titulo, x, y, p);
    let yy = y + 44;
    if (filas.length === 0) {
      parrafo(g, vacio, x, yy, anchoCol, 30, { tam: 24, peso: 500, color: p.tinta3 });
      return;
    }
    for (const f of filas.slice(0, 5)) {
      ponerFuente(g, { tam: 25, peso: 750, color: p.tinta, alinear: 'right' });
      const anchoValor = g.measureText(f.valor).width;
      g.fillText(f.valor, x + anchoCol, yy);
      texto(g, f.nombre, x, yy, { tam: 25, peso: 550, color: p.tinta2, anchoMax: anchoCol - anchoValor - 24 });
      g.fillStyle = p.borde;
      g.fillRect(x, yy + 13, anchoCol, 1.5);
      yy += 40;
    }
  };
  columna(M, 'Lo más jugado', d.masJugados, 'Sin partidas este mes.');
  columna(M + anchoCol + 60, 'Récords del mes', d.records, 'Ningún récord nuevo este mes: los récords no salen todos los meses.');
  y += 44 + 5 * 40 + 22;

  // ── Logros (como mucho dos líneas: debajo va el pie) ──
  titulillo(g, d.logros.length === 1 ? '1 logro nuevo' : `${d.logros.length} logros nuevos`, M, y, p);
  let listaLogros = 'Ninguno este mes.';
  if (d.logros.length > 0) {
    // Se enseñan los que quepan en dos líneas y se cuenta el resto.
    ponerFuente(g, { tam: 24, peso: 550, color: p.tinta2 });
    const cabe = (W - 2 * M) * 1.85;
    let n = d.logros.length;
    const componer = (k: number): string => d.logros.slice(0, k).join(' · ') + (k < d.logros.length ? ` · y ${d.logros.length - k} más` : '');
    while (n > 1 && g.measureText(componer(n)).width > cabe) n--;
    listaLogros = componer(n);
  }
  parrafo(g, listaLogros, M, y + 40, W - 2 * M, 32, { tam: 24, peso: 550, color: d.logros.length === 0 ? p.tinta3 : p.tinta2 });

  // ── Pie ──
  g.fillStyle = p.borde;
  g.fillRect(M, H - 122, W - 2 * M, 1.5);
  parrafo(
    g,
    'Neura es un entrenamiento, no una prueba médica: estos índices sirven para ver tu propia evolución y no diagnostican ni prometen nada.',
    M,
    H - 84,
    W - 2 * M - 330,
    28,
    { tam: 20, peso: 500, color: p.tinta3 },
  );
  texto(g, d.pie, W - M, H - 84, { tam: 20, peso: 600, color: p.tinta3, alinear: 'right' });
}

/** Exporta el lienzo como PNG o JPEG. */
export function lienzoABlob(lienzo: HTMLCanvasElement, tipo: 'image/png' | 'image/jpeg', calidad = 0.92): Promise<Blob> {
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error('No se ha podido crear la imagen.'))), tipo, calidad);
  });
}
