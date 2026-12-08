/**
 * Transferencia por códigos QR. Código puro (sin cámara ni pantalla).
 *
 * Una copia .neura no cabe en un solo código QR, así que se reparte en tramas pequeñas que
 * se muestran una tras otra en bucle («QR animado»). El otro dispositivo las va leyendo con
 * la cámara, en cualquier orden y sin importar que se salte alguna: cuando las tiene todas,
 * recompone el archivo, que es exactamente el mismo .neura que se exportaría a mano (con su
 * suma de comprobación), y se importa por el camino normal.
 *
 * Trama (bytes):  'N' 'Q' · versión · serie (2) · índice (2) · total (2) · datos…
 */

const MARCA_0 = 0x4e; // N
const MARCA_1 = 0x51; // Q
const VERSION = 1;
const CABECERA = 9;

/** Bytes de datos por trama: con la cabecera cabe en un QR de tamaño medio, fácil de leer. */
export const TAM_TRAMA = 600;
/** Límite de tramas (índice de 16 bits). */
export const MAX_TRAMAS = 65_535;

/** Identificador corto de la serie (para no mezclar tramas de dos copias distintas). */
function serieDe(datos: Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < datos.length; i++) {
    h ^= datos[i]!;
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 16) ^ h) & 0xffff;
}

/** Reparte un archivo en tramas listas para pintar como códigos QR. */
export function trocear(datos: Uint8Array, tam: number = TAM_TRAMA): Uint8Array[] {
  if (datos.length === 0) throw new Error('No hay datos que transferir.');
  const total = Math.ceil(datos.length / tam);
  if (total > MAX_TRAMAS) throw new Error('La copia es demasiado grande para pasarla por QR: expórtala como archivo.');
  const serie = serieDe(datos);
  const tramas: Uint8Array[] = [];
  for (let i = 0; i < total; i++) {
    const trozo = datos.subarray(i * tam, Math.min(datos.length, (i + 1) * tam));
    const trama = new Uint8Array(CABECERA + trozo.length);
    trama[0] = MARCA_0;
    trama[1] = MARCA_1;
    trama[2] = VERSION;
    trama[3] = serie >>> 8;
    trama[4] = serie & 0xff;
    trama[5] = i >>> 8;
    trama[6] = i & 0xff;
    trama[7] = total >>> 8;
    trama[8] = total & 0xff;
    trama.set(trozo, CABECERA);
    tramas.push(trama);
  }
  return tramas;
}

export type ResultadoTrama =
  /** No es una trama de Neura (otro QR cualquiera). */
  | 'ajena'
  /** Es de Neura pero de otra copia distinta de la que se está recibiendo. */
  | 'otra-serie'
  | 'repetida'
  | 'nueva';

/** Va reuniendo las tramas leídas hasta tener el archivo completo. */
export class Ensamblador {
  private serie = -1;
  private partes: (Uint8Array | undefined)[] = [];
  private cuenta = 0;

  /** Tramas distintas recibidas. */
  get recibidas(): number {
    return this.cuenta;
  }

  /** Tramas que componen la copia (0 hasta leer la primera). */
  get total(): number {
    return this.partes.length;
  }

  get completo(): boolean {
    return this.partes.length > 0 && this.cuenta === this.partes.length;
  }

  reiniciar(): void {
    this.serie = -1;
    this.partes = [];
    this.cuenta = 0;
  }

  anadir(trama: ArrayLike<number>): ResultadoTrama {
    if (trama.length <= CABECERA || trama[0] !== MARCA_0 || trama[1] !== MARCA_1 || trama[2] !== VERSION) return 'ajena';
    const serie = (trama[3]! << 8) | trama[4]!;
    const indice = (trama[5]! << 8) | trama[6]!;
    const total = (trama[7]! << 8) | trama[8]!;
    if (total === 0 || indice >= total) return 'ajena';
    if (this.serie === -1) {
      this.serie = serie;
      this.partes = new Array<Uint8Array | undefined>(total).fill(undefined);
    } else if (serie !== this.serie || total !== this.partes.length) {
      return 'otra-serie';
    }
    if (this.partes[indice]) return 'repetida';
    const datos = new Uint8Array(trama.length - CABECERA);
    for (let i = 0; i < datos.length; i++) datos[i] = trama[CABECERA + i]!;
    this.partes[indice] = datos;
    this.cuenta++;
    return 'nueva';
  }

  /** El archivo recompuesto (solo cuando está completo). */
  resultado(): Uint8Array {
    if (!this.completo) throw new Error('Aún faltan partes por leer.');
    let largo = 0;
    for (const p of this.partes) largo += p!.length;
    const salida = new Uint8Array(largo);
    let pos = 0;
    for (const p of this.partes) {
      salida.set(p!, pos);
      pos += p!.length;
    }
    return salida;
  }
}

/** Convierte una trama en la cadena «binaria» (un carácter por byte) que pide el generador de QR. */
export function tramaATexto(trama: Uint8Array): string {
  let s = '';
  for (let i = 0; i < trama.length; i++) s += String.fromCharCode(trama[i]!);
  return s;
}
