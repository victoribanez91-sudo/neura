/**
 * Generador mínimo de PDF: un documento de una página con una imagen JPEG a página
 * completa. Es todo lo que necesita el informe mensual (que se dibuja como imagen), y evita
 * depender de una librería de PDF. Código puro.
 */

export interface OpcionesPdf {
  /** Imagen JPEG (bytes tal cual salen de `canvas.toBlob('image/jpeg')`). */
  jpeg: Uint8Array;
  /** Tamaño de la imagen en píxeles. */
  anchoPx: number;
  altoPx: number;
  /** Tamaño de la página en puntos (1/72 de pulgada). Por defecto, A4 vertical. */
  anchoPagina?: number;
  altoPagina?: number;
  titulo?: string;
  /** Fecha de creación (ms). */
  fecha?: number;
}

export const A4 = { ancho: 595.28, alto: 841.89 } as const;

function ascii(texto: string): Uint8Array {
  const b = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i++) b[i] = texto.charCodeAt(i) & 0xff;
  return b;
}

/** Cadena de texto de PDF en UTF-16 (admite tildes y eñes), escrita en hexadecimal. */
function textoPdf(texto: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < texto.length; i++) hex += texto.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

function fechaPdf(ms: number): string {
  const f = new Date(ms);
  const dos = (n: number): string => String(n).padStart(2, '0');
  return `(D:${f.getUTCFullYear()}${dos(f.getUTCMonth() + 1)}${dos(f.getUTCDate())}${dos(f.getUTCHours())}${dos(f.getUTCMinutes())}${dos(f.getUTCSeconds())}Z)`;
}

function numero(n: number): string {
  return (Math.round(n * 100) / 100).toString();
}

/** ¿Empieza como un JPEG? (marcador SOI). */
export function esJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** Construye el PDF. La imagen se ajusta a la página manteniendo su proporción, centrada. */
export function crearPdfDeImagen(o: OpcionesPdf): Uint8Array {
  if (!esJpeg(o.jpeg)) throw new Error('La imagen del informe no es un JPEG válido.');
  if (!(o.anchoPx > 0) || !(o.altoPx > 0)) throw new Error('Tamaño de imagen no válido.');
  const W = o.anchoPagina ?? A4.ancho;
  const H = o.altoPagina ?? A4.alto;
  const escala = Math.min(W / o.anchoPx, H / o.altoPx);
  const w = o.anchoPx * escala;
  const h = o.altoPx * escala;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  const contenido = `q ${numero(w)} 0 0 ${numero(h)} ${numero(x)} ${numero(y)} cm /Im0 Do Q`;

  const trozos: Uint8Array[] = [];
  const posiciones: number[] = [];
  let largo = 0;
  const escribir = (b: Uint8Array | string): void => {
    const bytes = typeof b === 'string' ? ascii(b) : b;
    trozos.push(bytes);
    largo += bytes.length;
  };
  const objeto = (n: number, cuerpo: string, flujo?: Uint8Array): void => {
    posiciones[n] = largo;
    escribir(`${n} 0 obj\n${cuerpo}\n`);
    if (flujo) {
      escribir('stream\n');
      escribir(flujo);
      escribir('\nendstream\n');
    }
    escribir('endobj\n');
  };

  // La segunda línea (bytes altos) indica a los programas que el archivo es binario.
  escribir('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objeto(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  objeto(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${numero(W)} ${numero(H)}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
  );
  objeto(
    4,
    `<< /Type /XObject /Subtype /Image /Width ${Math.round(o.anchoPx)} /Height ${Math.round(o.altoPx)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${o.jpeg.length} >>`,
    o.jpeg,
  );
  objeto(5, `<< /Length ${contenido.length} >>`, ascii(contenido));
  objeto(6, `<< /Title ${textoPdf(o.titulo ?? 'Informe de Neura')} /Producer ${textoPdf('Neura')} /CreationDate ${fechaPdf(o.fecha ?? Date.now())} >>`);

  const inicioTabla = largo;
  let tabla = 'xref\n0 7\n0000000000 65535 f \n';
  for (let n = 1; n <= 6; n++) tabla += `${String(posiciones[n]).padStart(10, '0')} 00000 n \n`;
  escribir(tabla);
  escribir(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${inicioTabla}\n%%EOF\n`);

  const salida = new Uint8Array(largo);
  let pos = 0;
  for (const t of trozos) {
    salida.set(t, pos);
    pos += t.length;
  }
  return salida;
}
