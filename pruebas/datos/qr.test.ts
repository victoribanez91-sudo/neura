import { describe, expect, it } from 'vitest';
import { Ensamblador, TAM_TRAMA, tramaATexto, trocear } from '../../src/datos/qr';
import { Azar } from '../../src/nucleo/azar';
import { almacenNuevo, asentar, partida } from '../ayudas';

function datosDePrueba(largo: number, semilla = 7): Uint8Array {
  const azar = new Azar(semilla);
  const d = new Uint8Array(largo);
  for (let i = 0; i < largo; i++) d[i] = azar.entero(0, 255);
  return d;
}

describe('Transferencia por QR', () => {
  it('trocea y recompone el archivo exacto', () => {
    const datos = datosDePrueba(TAM_TRAMA * 3 + 137);
    const tramas = trocear(datos);
    expect(tramas).toHaveLength(4);
    const e = new Ensamblador();
    for (const t of tramas) expect(e.anadir(t)).toBe('nueva');
    expect(e.completo).toBe(true);
    expect(Array.from(e.resultado())).toEqual(Array.from(datos));
  });

  it('un archivo que cabe en una sola trama', () => {
    const datos = datosDePrueba(40);
    const tramas = trocear(datos);
    expect(tramas).toHaveLength(1);
    const e = new Ensamblador();
    e.anadir(tramas[0]!);
    expect(e.completo).toBe(true);
    expect(Array.from(e.resultado())).toEqual(Array.from(datos));
  });

  it('no importan el orden ni las repeticiones', () => {
    const datos = datosDePrueba(TAM_TRAMA * 9 + 5);
    const tramas = trocear(datos);
    const orden = new Azar(3).barajado(tramas.map((_, i) => i));
    const e = new Ensamblador();
    // Se lee a saltos, como con la cámara: unas tramas dos veces y a medias.
    for (const i of orden.slice(0, 6)) e.anadir(tramas[i]!);
    expect(e.completo).toBe(false);
    expect(e.recibidas).toBe(6);
    expect(e.total).toBe(10);
    expect(e.anadir(tramas[orden[0]!]!)).toBe('repetida');
    expect(e.recibidas).toBe(6);
    for (const i of orden) e.anadir(tramas[i]!);
    expect(e.completo).toBe(true);
    expect(Array.from(e.resultado())).toEqual(Array.from(datos));
  });

  it('ignora lo que no es una trama de Neura y lo de otra copia', () => {
    const tramas = trocear(datosDePrueba(TAM_TRAMA * 2, 1));
    const otras = trocear(datosDePrueba(TAM_TRAMA * 2, 2));
    const e = new Ensamblador();
    expect(e.anadir(new TextEncoder().encode('https://ejemplo.invalid/cualquier-qr'))).toBe('ajena');
    expect(e.anadir(new Uint8Array([0x4e, 0x51]))).toBe('ajena');
    expect(e.anadir(tramas[0]!)).toBe('nueva');
    expect(e.anadir(otras[1]!)).toBe('otra-serie');
    expect(e.completo).toBe(false);
    expect(() => e.resultado()).toThrow();
    e.reiniciar();
    expect(e.total).toBe(0);
    expect(e.anadir(otras[1]!)).toBe('nueva');
  });

  it('la cadena para el generador conserva los bytes (uno por carácter)', () => {
    const trama = trocear(datosDePrueba(300))[0]!;
    const texto = tramaATexto(trama);
    expect(texto).toHaveLength(trama.length);
    for (let i = 0; i < trama.length; i++) expect(texto.charCodeAt(i)).toBe(trama[i]);
  });

  it('una copia real pasa por QR y se importa sin perder ni duplicar nada', async () => {
    const origen = await almacenNuevo();
    for (let i = 0; i < 40; i++) await origen.guardarPartida(partida({ juego: i % 2 ? 'flechas' : 'rayo' }));
    await asentar(origen);
    const archivo = await origen.empaquetarActual();

    const e = new Ensamblador();
    for (const t of trocear(archivo, 200).reverse()) e.anadir(t);
    expect(e.completo).toBe(true);

    const destino = await almacenNuevo();
    await destino.guardarPartida(origen.partidas[0]!);
    const analisis = await destino.analizarImportacion(e.resultado());
    expect(analisis.ok).toBe(true);
    if (!analisis.ok) return;
    expect(analisis.resumen.partidasNuevas).toBe(39);
    expect(analisis.resumen.partidasRepetidas).toBe(1);
    await destino.importar(analisis.instantanea, { ajustes: 'conservar' });
    expect(destino.partidas).toHaveLength(40);
  });
});
