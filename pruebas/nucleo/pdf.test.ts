import { describe, expect, it } from 'vitest';
import { A4, crearPdfDeImagen, esJpeg } from '../../src/nucleo/pdf';

/** Un JPEG de mentira: cabecera correcta y relleno (el generador no lo descodifica). */
function jpegFalso(largo = 500): Uint8Array {
  const b = new Uint8Array(largo);
  b[0] = 0xff;
  b[1] = 0xd8;
  b[2] = 0xff;
  b[3] = 0xe0;
  for (let i = 4; i < largo; i++) b[i] = (i * 37) & 0xff;
  return b;
}

function texto(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]!);
  return s;
}

describe('PDF del informe', () => {
  it('tiene cabecera, fin de archivo y una tabla de referencias que apunta a cada objeto', () => {
    const pdf = crearPdfDeImagen({ jpeg: jpegFalso(), anchoPx: 2480, altoPx: 3508, titulo: 'Informe de noviembre', fecha: Date.UTC(2026, 11, 8, 10, 0, 0) });
    const t = texto(pdf);
    expect(t.startsWith('%PDF-1.4\n')).toBe(true);
    expect(t.endsWith('%%EOF\n')).toBe(true);

    const inicioTabla = parseInt(/startxref\n(\d+)\n/.exec(t)![1]!, 10);
    expect(t.slice(inicioTabla, inicioTabla + 5)).toBe('xref\n');
    const filas = t
      .slice(inicioTabla)
      .split('\n')
      .slice(3, 9)
      .map((f) => parseInt(f.slice(0, 10), 10));
    expect(filas).toHaveLength(6);
    filas.forEach((pos, i) => {
      expect(t.slice(pos, pos + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
    });
  });

  it('incrusta el JPEG tal cual y declara su tamaño', () => {
    const jpeg = jpegFalso(1234);
    const pdf = crearPdfDeImagen({ jpeg, anchoPx: 1240, altoPx: 1754 });
    const t = texto(pdf);
    expect(t).toContain('/Width 1240 /Height 1754');
    expect(t).toContain('/Filter /DCTDecode /Length 1234');
    const inicio = t.indexOf('stream\n', t.indexOf('/DCTDecode')) + 'stream\n'.length;
    expect(Array.from(pdf.subarray(inicio, inicio + jpeg.length))).toEqual(Array.from(jpeg));
    expect(t.slice(inicio + jpeg.length, inicio + jpeg.length + 11)).toBe('\nendstream\n');
  });

  it('ajusta la imagen a la página A4 sin deformarla', () => {
    // Imagen cuadrada en página vertical: ocupa todo el ancho y queda centrada en alto.
    const t = texto(crearPdfDeImagen({ jpeg: jpegFalso(), anchoPx: 1000, altoPx: 1000 }));
    const m = /q ([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm \/Im0 Do Q/.exec(t)!;
    const [w, h, x, y] = m.slice(1).map(Number) as [number, number, number, number];
    expect(w).toBeCloseTo(A4.ancho, 1);
    expect(h).toBeCloseTo(A4.ancho, 1);
    expect(x).toBeCloseTo(0, 1);
    expect(y).toBeCloseTo((A4.alto - A4.ancho) / 2, 1);
    expect(t).toContain(`/MediaBox [0 0 ${A4.ancho} ${A4.alto}]`);
  });

  it('el título admite tildes y eñes (UTF-16)', () => {
    const t = texto(crearPdfDeImagen({ jpeg: jpegFalso(), anchoPx: 10, altoPx: 10, titulo: 'Año' }));
    expect(t).toContain('/Title <FEFF004100F1006F>');
  });

  it('rechaza lo que no es un JPEG o no tiene tamaño', () => {
    expect(esJpeg(jpegFalso())).toBe(true);
    expect(esJpeg(new Uint8Array([1, 2, 3, 4]))).toBe(false);
    expect(() => crearPdfDeImagen({ jpeg: new Uint8Array([1, 2, 3, 4]), anchoPx: 10, altoPx: 10 })).toThrow();
    expect(() => crearPdfDeImagen({ jpeg: jpegFalso(), anchoPx: 0, altoPx: 10 })).toThrow();
  });
});
