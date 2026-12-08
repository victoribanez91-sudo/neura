/**
 * Compresión gzip de las copias (.neura = JSON comprimido).
 * Usa CompressionStream (nativo en WebView2, Safari 16.4+, Chrome y Node). Si no existe,
 * la copia se guarda como JSON sin comprimir; al leer se detecta el formato por la cabecera.
 */

type ConstructorFlujo = new (formato: 'gzip') => { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> };

function flujo(nombre: 'CompressionStream' | 'DecompressionStream'): ConstructorFlujo | null {
  const c = (globalThis as Record<string, unknown>)[nombre];
  return typeof c === 'function' ? (c as ConstructorFlujo) : null;
}

async function pasar(datos: Uint8Array, F: ConstructorFlujo): Promise<Uint8Array> {
  const f = new F('gzip');
  const escritor = f.writable.getWriter();
  // No se espera a la escritura: se lee en paralelo para no bloquear el flujo.
  void escritor.write(datos).then(() => escritor.close()).catch(() => undefined);
  const lector = f.readable.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    if (value) {
      trozos.push(value);
      total += value.length;
    }
  }
  const salida = new Uint8Array(total);
  let pos = 0;
  for (const t of trozos) {
    salida.set(t, pos);
    pos += t.length;
  }
  return salida;
}

/** ¿Empieza por la cabecera de gzip (1f 8b)? */
export function esGzip(datos: Uint8Array): boolean {
  return datos.length > 2 && datos[0] === 0x1f && datos[1] === 0x8b;
}

/** Texto → bytes (gzip si está disponible). */
export async function comprimir(texto: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(texto);
  const F = flujo('CompressionStream');
  if (!F) return bytes;
  try {
    return await pasar(bytes, F);
  } catch {
    return bytes;
  }
}

/** Bytes (gzip o JSON plano) → texto. Lanza si es gzip y no se puede descomprimir. */
export async function descomprimir(datos: Uint8Array): Promise<string> {
  if (!esGzip(datos)) return new TextDecoder().decode(datos);
  const F = flujo('DecompressionStream');
  if (!F) throw new Error('Este dispositivo no puede abrir copias comprimidas.');
  return new TextDecoder().decode(await pasar(datos, F));
}

/** Bytes → base64 (para pasar binarios al lado nativo y al código QR). */
export function aBase64(datos: Uint8Array): string {
  let binario = '';
  const TROZO = 0x8000;
  for (let i = 0; i < datos.length; i += TROZO) {
    binario += String.fromCharCode.apply(null, Array.from(datos.subarray(i, i + TROZO)));
  }
  return btoa(binario);
}

export function deBase64(texto: string): Uint8Array {
  const binario = atob(texto);
  const salida = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) salida[i] = binario.charCodeAt(i);
  return salida;
}
