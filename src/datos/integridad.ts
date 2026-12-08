/**
 * Integridad de los datos: cada documento se guarda dentro de un "sobre" con una suma de
 * comprobación SHA-256 de su contenido. Al leer, se recalcula la suma; si no coincide, el
 * documento se da por dañado y se recurre al respaldo o a la última copia válida.
 */

/**
 * JSON canónico: claves ordenadas y sin espacios. La suma se calcula sobre esta forma para
 * que no dependa del orden de las claves ni del sangrado con que se haya escrito el archivo.
 */
export function canonico(valor: unknown): string {
  if (valor === null || typeof valor !== 'object') {
    return JSON.stringify(valor) ?? 'null';
  }
  if (Array.isArray(valor)) {
    let s = '[';
    for (let i = 0; i < valor.length; i++) {
      if (i > 0) s += ',';
      s += canonico(valor[i]);
    }
    return s + ']';
  }
  const objeto = valor as Record<string, unknown>;
  const claves = Object.keys(objeto).sort();
  let s = '{';
  let primero = true;
  for (const clave of claves) {
    const v = objeto[clave];
    if (v === undefined || typeof v === 'function') continue;
    if (!primero) s += ',';
    primero = false;
    s += JSON.stringify(clave) + ':' + canonico(v);
  }
  return s + '}';
}

function aHex(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]!;
    s += (b < 16 ? '0' : '') + b.toString(16);
  }
  return s;
}

/** SHA-256 en JavaScript puro (reserva para contextos sin `crypto.subtle`). */
export function sha256Puro(datos: Uint8Array): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const largo = datos.length;
  const bloques = Math.ceil((largo + 9) / 64);
  const relleno = new Uint8Array(bloques * 64);
  relleno.set(datos);
  relleno[largo] = 0x80;
  const vista = new DataView(relleno.buffer);
  const bits = largo * 8;
  vista.setUint32(relleno.length - 8, Math.floor(bits / 0x100000000), false);
  vista.setUint32(relleno.length - 4, bits >>> 0, false);

  const w = new Uint32Array(64);
  for (let b = 0; b < bloques; b++) {
    for (let i = 0; i < 16; i++) w[i] = vista.getUint32(b * 64 + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15]!;
      const y = w[i - 2]!;
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
    }
    let a = H[0]!;
    let bb = H[1]!;
    let c = H[2]!;
    let d = H[3]!;
    let e = H[4]!;
    let f = H[5]!;
    let g = H[6]!;
    let h = H[7]!;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i]! + w[i]!) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & bb) ^ (a & c) ^ (bb & c);
      const t2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = bb;
      bb = a;
      a = (t1 + t2) | 0;
    }
    H[0] = (H[0]! + a) | 0;
    H[1] = (H[1]! + bb) | 0;
    H[2] = (H[2]! + c) | 0;
    H[3] = (H[3]! + d) | 0;
    H[4] = (H[4]! + e) | 0;
    H[5] = (H[5]! + f) | 0;
    H[6] = (H[6]! + g) | 0;
    H[7] = (H[7]! + h) | 0;
  }
  const salida = new Uint8Array(32);
  const vs = new DataView(salida.buffer);
  for (let i = 0; i < 8; i++) vs.setUint32(i * 4, H[i]!, false);
  return aHex(salida);
}

/** Suma de comprobación de un texto: "sha256:<hex>". */
export async function sumar(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto);
  const sutil = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (sutil) {
    try {
      const d = await sutil.digest('SHA-256', bytes);
      return 'sha256:' + aHex(new Uint8Array(d));
    } catch {
      // Contexto no seguro: se usa la implementación propia.
    }
  }
  return 'sha256:' + sha256Puro(bytes);
}

export type TipoSobre = 'estado' | 'partidas' | 'copia';

export interface Sobre<T> {
  formato: 'neura';
  tipo: TipoSobre;
  /** Versión del esquema de los datos que contiene. */
  version: number;
  /** Momento de la escritura. */
  guardado: number;
  /** Suma de comprobación del contenido canónico de `datos`. */
  suma: string;
  datos: T;
}

/** Serializa los datos en un sobre con suma de comprobación (JSON legible). */
export async function envolver<T>(tipo: TipoSobre, version: number, datos: T, ahora: number = Date.now()): Promise<string> {
  // IMPORTANTE: todo lo que depende de `datos` se serializa ANTES de la primera espera. El
  // cálculo de la suma es asíncrono y, si `datos` es un objeto vivo (el estado de la app),
  // podría cambiar mientras tanto: el archivo llevaría una suma que no es la de su contenido.
  const canon = canonico(datos);
  const cuerpo = JSON.stringify(datos ?? null, null, 1).replace(/\n/g, '\n ');
  const suma = await sumar(canon);
  return (
    '{\n "formato": "neura",\n "tipo": ' +
    JSON.stringify(tipo) +
    `,\n "version": ${version},\n "guardado": ${ahora},\n "suma": ` +
    JSON.stringify(suma) +
    ',\n "datos": ' +
    cuerpo +
    '\n}'
  );
}

export type MotivoFallo = 'vacio' | 'json' | 'formato' | 'suma';

export type ResultadoSobre<T> = { ok: true; sobre: Sobre<T> } | { ok: false; motivo: MotivoFallo };

/** Abre y verifica un sobre. Nunca lanza: devuelve el motivo si algo falla. */
export async function abrirSobre<T>(texto: string | null | undefined, tipo?: TipoSobre): Promise<ResultadoSobre<T>> {
  if (texto === null || texto === undefined || texto.trim() === '') return { ok: false, motivo: 'vacio' };
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return { ok: false, motivo: 'json' };
  }
  if (typeof crudo !== 'object' || crudo === null) return { ok: false, motivo: 'formato' };
  const s = crudo as Partial<Sobre<T>>;
  if (
    s.formato !== 'neura' ||
    typeof s.suma !== 'string' ||
    typeof s.version !== 'number' ||
    s.datos === undefined ||
    (tipo !== undefined && s.tipo !== tipo)
  ) {
    return { ok: false, motivo: 'formato' };
  }
  const suma = await sumar(canonico(s.datos));
  if (suma !== s.suma) return { ok: false, motivo: 'suma' };
  return { ok: true, sobre: s as Sobre<T> };
}
