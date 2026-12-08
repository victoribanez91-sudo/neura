import { describe, expect, it } from 'vitest';
import { Almacen } from '../../src/datos/almacen';
import { BackendIndexedDB } from '../../src/datos/backendIndexedDB';
import { IPHONE, Reloj, asentar, partida } from '../ayudas';

let numero = 0;
function baseNueva(): BackendIndexedDB {
  numero++;
  return new BackendIndexedDB(`neura-pruebas-${Date.now()}-${numero}`);
}

describe('Backend de la PWA (IndexedDB)', () => {
  it('documentos: escribir, leer, respaldo, listar y borrar', async () => {
    const b = baseNueva();
    await b.iniciar();
    expect(await b.leer('estado')).toBeNull();
    await b.escribir('estado', 'uno');
    expect(await b.leer('estado')).toBe('uno');
    expect(await b.leerRespaldo('estado')).toBeNull();
    await b.escribir('estado', 'dos');
    expect(await b.leer('estado')).toBe('dos');
    expect(await b.leerRespaldo('estado')).toBe('uno');

    await b.escribir('partidas-2026-02', 'b');
    await b.escribir('partidas-2026-01', 'a');
    await b.escribir('partidas-2026-01', 'a2');
    expect(await b.listar('partidas-')).toEqual(['partidas-2026-01', 'partidas-2026-02']);
    await b.borrar('partidas-2026-01');
    expect(await b.listar('partidas-')).toEqual(['partidas-2026-02']);
    expect(await b.leerRespaldo('partidas-2026-01')).toBeNull();
    b.cerrar();
  });

  it('copias binarias: guardar, listar, leer y borrar', async () => {
    const b = baseNueva();
    await b.iniciar();
    const datos = new Uint8Array([31, 139, 8, 0, 255, 0, 7]);
    await b.escribirCopia('diaria-2026-01-10', datos);
    const lista = await b.listarCopias();
    expect(lista).toHaveLength(1);
    expect(lista[0]!.id).toBe('diaria-2026-01-10');
    expect(lista[0]!.bytes).toBe(7);
    expect(Array.from((await b.leerCopia('diaria-2026-01-10'))!)).toEqual(Array.from(datos));
    await b.borrarCopia('diaria-2026-01-10');
    expect(await b.listarCopias()).toEqual([]);
    expect(await b.leerCopia('diaria-2026-01-10')).toBeNull();
    b.cerrar();
  });

  it('el almacén completo funciona sobre IndexedDB y sobrevive a cerrar y abrir', async () => {
    const nombre = `neura-pruebas-almacen-${Date.now()}`;
    const reloj = new Reloj();
    const b1 = new BackendIndexedDB(nombre);
    await b1.iniciar();
    const a = new Almacen(b1, IPHONE, { ahora: reloj.ahora });
    await a.abrir();
    const p1 = partida({ dispositivo: IPHONE });
    const p2 = partida({ dispositivo: IPHONE });
    await a.guardarPartida(p1);
    await a.guardarPartida(p2);
    await asentar(a);
    b1.cerrar();

    const b2 = new BackendIndexedDB(nombre);
    await b2.iniciar();
    const c = new Almacen(b2, IPHONE, { ahora: reloj.ahora });
    await c.abrir();
    expect(c.avisos).toEqual([]);
    expect(c.partidas).toEqual([p1, p2]);
    expect((await c.listarCopias()).some((x) => x.tipo === 'diaria')).toBe(true);
    // iPhone: sin copias mensuales.
    expect((await c.listarCopias()).some((x) => x.tipo === 'mensual')).toBe(false);
    b2.cerrar();
  });
});
