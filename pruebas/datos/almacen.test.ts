import { describe, expect, it } from 'vitest';
import { Almacen, mesUTC } from '../../src/datos/almacen';
import { BackendMemoria } from '../../src/datos/backend';
import { PC, Reloj, T0, almacenNuevo, asentar, partida } from '../ayudas';

/** Backend que puede fallar al escribir (disco lleno, archivo bloqueado…). */
class BackendFragil extends BackendMemoria {
  fallos = 0;
  override async escribir(nombre: string, contenido: string): Promise<void> {
    if (this.fallos > 0) {
      this.fallos--;
      throw new Error('No se puede escribir');
    }
    return super.escribir(nombre, contenido);
  }
}

describe('Almacén: guardado', () => {
  it('la primera vez empieza de cero, lo avisa y deja el estado escrito', async () => {
    const backend = new BackendMemoria();
    const a = await almacenNuevo(backend);
    expect(a.avisos).toEqual([{ tipo: 'nuevo' }]);
    expect(backend.documentos.has('estado')).toBe(true);
    expect(a.partidas).toHaveLength(0);
    expect(a.estado.ajustes.tema).toBe('oscuro');
  });

  it('guarda cada partida al instante y la recupera al volver a abrir', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj();
    const a = await almacenNuevo(backend, reloj);
    const p1 = partida({ nivelSiguiente: 7.5 });
    const p2 = partida({ nivelSiguiente: 8.25, puntuacion: 4321 });
    await a.guardarPartida(p1);
    // Nada más resolverse la promesa, la partida ya está en el "disco".
    expect(backend.documentos.get('partidas-' + mesUTC(p1.fecha))).toContain(p1.id);
    await a.guardarPartida(p2);
    await asentar(a);

    const b = await almacenNuevo(backend, reloj);
    expect(b.avisos).toEqual([]);
    expect(b.partidas.map((p) => p.id)).toEqual([p1.id, p2.id]);
    expect(b.partidas[1]).toEqual(p2);
    const prog = b.estado.juegos['constelacion']!;
    expect(prog.partidas).toBe(2);
    expect(prog.nivelAdaptativo).toBe(8.25);
    expect(prog.mejorPuntuacion).toBe(4321);
    expect(prog.tutorialVisto).toBe(true);
  });

  it('no guarda dos veces la misma partida', async () => {
    const a = await almacenNuevo();
    const p = partida();
    await a.guardarPartida(p);
    await a.guardarPartida({ ...p });
    expect(a.partidas).toHaveLength(1);
    expect(a.estado.juegos['constelacion']!.partidas).toBe(1);
  });

  it('guarda el cambio de estado junto con la partida (paso de la sesión diaria)', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj();
    const a = await almacenNuevo(backend, reloj);
    await a.guardarPartida(partida(), (e) => {
      e.sesionEnCurso = 'sesion-1';
    });
    await asentar(a);
    const b = await almacenNuevo(backend, reloj);
    expect(b.estado.sesionEnCurso).toBe('sesion-1');
  });

  it('reparte las partidas en un documento por mes (UTC)', async () => {
    const backend = new BackendMemoria();
    const a = await almacenNuevo(backend);
    await a.guardarPartida(partida({ fecha: Date.UTC(2026, 0, 31, 23, 59) }));
    await a.guardarPartida(partida({ fecha: Date.UTC(2026, 1, 1, 0, 1) }));
    await a.guardarPartida(partida({ fecha: Date.UTC(2026, 1, 15, 10, 0) }));
    await asentar(a);
    expect(await backend.listar('partidas-')).toEqual(['partidas-2026-01', 'partidas-2026-02']);
  });

  it('los ajustes se agrupan y se escriben al vaciar (cierre de la app)', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj();
    const a = await almacenNuevo(backend, reloj);
    const antes = backend.escrituras;
    void a.cambiarAjustes((x) => {
      x.tema = 'claro';
    });
    void a.cambiarAjustes((x) => {
      x.sonido.musica = 0.33;
    });
    expect(backend.escrituras).toBe(antes);
    await a.vaciar();
    expect(backend.escrituras).toBe(antes + 1);
    const b = await almacenNuevo(backend, reloj);
    expect(b.estado.ajustes.tema).toBe('claro');
    expect(b.estado.ajustes.sonido.musica).toBe(0.33);
  });

  it('avisa a los suscriptores en cada cambio', async () => {
    const a = await almacenNuevo();
    let avisos = 0;
    const baja = a.suscribir(() => avisos++);
    const r0 = a.leerRevision();
    await a.guardarPartida(partida());
    expect(avisos).toBeGreaterThan(0);
    expect(a.leerRevision()).toBeGreaterThan(r0);
    baja();
    const n = avisos;
    await a.actualizar((e) => {
      e.perfil.bienvenidaVista = true;
    });
    expect(avisos).toBe(n);
  });

  it('si una escritura falla, la partida no se pierde: entra con la siguiente escritura', async () => {
    const backend = new BackendFragil();
    const reloj = new Reloj();
    const a = await almacenNuevo(backend, reloj);
    const p1 = partida();
    const p2 = partida();
    backend.fallos = 1;
    await expect(a.guardarPartida(p1)).rejects.toThrow('No se puede escribir');
    await a.guardarPartida(p2);
    await asentar(a);
    const b = await almacenNuevo(backend, reloj);
    expect(b.partidas.map((p) => p.id)).toEqual([p1.id, p2.id]);
  });
});

describe('Almacén: integridad y recuperación', () => {
  async function conDosPartidas() {
    const backend = new BackendMemoria();
    const reloj = new Reloj();
    const a = await almacenNuevo(backend, reloj);
    const p1 = partida();
    const p2 = partida();
    await a.guardarPartida(p1);
    await asentar(a);
    reloj.avanzar(10 * 60_000);
    await a.guardarPartida(p2);
    await asentar(a);
    const mes = 'partidas-' + mesUTC(p1.fecha);
    return { backend, reloj, p1, p2, mes };
  }

  it('documento dañado: usa el respaldo, suma la última copia y avisa', async () => {
    const { backend, reloj, p1, p2, mes } = await conDosPartidas();
    backend.documentos.set(mes, backend.documentos.get(mes)!.slice(0, 50));
    const b = await almacenNuevo(backend, reloj);
    expect(b.avisos).toContainEqual({ tipo: 'respaldo', documento: mes });
    expect(b.partidas.map((p) => p.id)).toEqual([p1.id, p2.id]);
    // Y lo deja reparado en disco.
    const c = await almacenNuevo(backend, reloj);
    expect(c.avisos).toEqual([]);
    expect(c.partidas).toHaveLength(2);
  });

  it('documento dañado y sin copias: se queda con el respaldo (una escritura atrás)', async () => {
    const { backend, reloj, p1, mes } = await conDosPartidas();
    backend.copias.clear();
    backend.documentos.set(mes, 'esto no es JSON');
    const b = await almacenNuevo(backend, reloj);
    expect(b.avisos).toContainEqual({ tipo: 'respaldo', documento: mes });
    expect(b.partidas.map((p) => p.id)).toEqual([p1.id]);
    expect(b.estado.juegos['constelacion']!.partidas).toBe(1);
  });

  it('contenido manipulado (JSON válido, suma incorrecta): no se acepta', async () => {
    const { backend, reloj, mes } = await conDosPartidas();
    const doc = JSON.parse(backend.documentos.get(mes)!) as { datos: { puntuacion: number }[] };
    doc.datos[0]!.puntuacion = 9_999_999;
    backend.documentos.set(mes, JSON.stringify(doc));
    const b = await almacenNuevo(backend, reloj);
    expect(b.avisos).toContainEqual({ tipo: 'respaldo', documento: mes });
    expect(b.partidas.some((p) => p.puntuacion === 9_999_999)).toBe(false);
    expect(b.partidas).toHaveLength(2);
  });

  it('principal y respaldo dañados: recupera de la última copia válida y avisa', async () => {
    const { backend, reloj, p1, p2, mes } = await conDosPartidas();
    for (const nombre of [mes, 'estado']) {
      backend.documentos.set(nombre, '{"roto":');
      backend.respaldos.set(nombre, '');
    }
    const b = await almacenNuevo(backend, reloj);
    const aviso = b.avisos.find((x) => x.tipo === 'copia');
    expect(aviso).toBeDefined();
    expect(b.partidas.map((p) => p.id)).toEqual([p1.id, p2.id]);
    expect(b.estado.juegos['constelacion']!.partidas).toBe(2);
  });

  it('una copia dañada se salta y se usa la anterior válida', async () => {
    const { backend, reloj, mes } = await conDosPartidas();
    // Copia antigua válida + copia reciente corrupta.
    const valida = Array.from(backend.copias.values())[0]!;
    backend.copias.set('diaria-2099-01-01', { datos: new Uint8Array([1, 2, 3, 4]), creada: reloj.t + 1000 });
    backend.copias.set('diaria-2000-01-01', { datos: valida.datos, creada: 5 });
    for (const id of Array.from(backend.copias.keys())) {
      if (!id.startsWith('diaria-2099') && !id.startsWith('diaria-2000')) backend.copias.delete(id);
    }
    backend.documentos.delete(mes);
    backend.respaldos.delete(mes);
    backend.documentos.set('estado', 'x');
    backend.respaldos.delete('estado');
    const b = await almacenNuevo(backend, reloj);
    expect(b.avisos).toContainEqual({ tipo: 'copia', copia: 'diaria-2000-01-01', fecha: valida.creada });
    expect(b.partidas).toHaveLength(2);
  });

  it('sin nada recuperable: lo dice y arranca limpio, sin inventar datos', async () => {
    const { backend, reloj, mes } = await conDosPartidas();
    backend.copias.clear();
    backend.documentos.set(mes, 'roto');
    backend.respaldos.set(mes, 'roto');
    const b = await almacenNuevo(backend, reloj);
    expect(b.avisos).toContainEqual({ tipo: 'irrecuperable', documento: mes });
    expect(b.partidas).toHaveLength(0);
  });

  it('cierre brusco entre el diario y el estado: el progreso se reconcilia con el diario', async () => {
    const { backend, reloj } = await conDosPartidas();
    // El estado se queda en una versión anterior (la partida 2 no llegó a contarse).
    const b0 = await almacenNuevo(backend, reloj);
    b0.estado.juegos['constelacion']!.partidas = 1;
    b0.estado.juegos['constelacion']!.mejorPuntuacion = 1;
    await b0.actualizar(() => undefined);
    const b = await almacenNuevo(backend, reloj);
    expect(b.avisos).toEqual([]);
    expect(b.estado.juegos['constelacion']!.partidas).toBe(2);
    expect(b.estado.juegos['constelacion']!.mejorPuntuacion).toBeGreaterThan(1000);
  });

  it('datos de una versión futura de la app: solo lectura, no se toca nada', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj();
    const futuro = await almacenNuevo(backend, reloj, { versionEsquema: 2, migraciones: { 1: (d) => d } });
    await futuro.guardarPartida(partida());
    await asentar(futuro);
    const escrituras = backend.escrituras;
    const copias = backend.copias.size;

    const viejo = new Almacen(backend, PC, { ahora: reloj.ahora });
    await viejo.abrir();
    expect(viejo.soloLectura).toBe(true);
    expect(viejo.avisos).toEqual([{ tipo: 'version-futura', version: 2 }]);
    await viejo.guardarPartida(partida());
    await viejo.actualizar((e) => {
      e.perfil.bienvenidaVista = true;
    });
    await viejo.copiaAutomatica(true);
    await expect(viejo.borrarTodo()).rejects.toThrow();
    await asentar(viejo);
    expect(backend.escrituras).toBe(escrituras);
    expect(backend.copias.size).toBe(copias);
  });

  it('borrar todo deja una copia de seguridad y conserva los ajustes', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj(T0);
    const a = await almacenNuevo(backend, reloj);
    await a.guardarPartida(partida());
    await a.cambiarAjustes((x) => {
      x.tema = 'claro';
    }, false);
    await asentar(a);
    reloj.avanzar(1000);
    await a.borrarTodo();
    expect(a.partidas).toHaveLength(0);
    expect(a.estado.ajustes.tema).toBe('claro');
    expect(Array.from(backend.copias.keys()).some((id) => id.includes('antes-de-borrar'))).toBe(true);
    const b = await almacenNuevo(backend, reloj);
    expect(b.partidas).toHaveLength(0);
    expect(await backend.listar('partidas-')).toEqual([]);
  });
});
