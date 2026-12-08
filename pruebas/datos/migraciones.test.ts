import { describe, expect, it } from 'vitest';
import { Almacen } from '../../src/datos/almacen';
import { BackendMemoria } from '../../src/datos/backend';
import {
  ErrorMigracion,
  ErrorVersionFutura,
  MIGRACIONES,
  migrar,
  type InstantaneaCruda,
  type Migracion,
} from '../../src/datos/migraciones';
import { desempaquetar } from '../../src/datos/paquete';
import { VERSION_ESQUEMA } from '../../src/datos/esquema';
import { PC, Reloj, almacenNuevo, asentar, partida } from '../ayudas';

/** Migración de ejemplo 1→2: añade un campo al estado y una métrica a cada partida. */
const UNO_A_DOS: Migracion = (d) => {
  d.estado['campoNuevo'] = 'hola';
  for (const p of d.partidas) p['extra'] = { ...((p['extra'] as object | undefined) ?? {}), migrada: 1 };
  return d;
};
/** 2→3: renombra el campo del estado. */
const DOS_A_TRES: Migracion = (d) => {
  d.estado['campoRenombrado'] = d.estado['campoNuevo'];
  delete d.estado['campoNuevo'];
  return d;
};

describe('migrar()', () => {
  const datos: InstantaneaCruda = { estado: { version: 1, x: 1 }, partidas: [{ id: 'a' }, { id: 'b' }] };

  it('aplica las migraciones en cadena y marca la versión', () => {
    const r = migrar(datos, 1, 3, { 1: UNO_A_DOS, 2: DOS_A_TRES });
    expect(r.migrado).toBe(true);
    expect(r.datos.estado['version']).toBe(3);
    expect(r.datos.estado['campoRenombrado']).toBe('hola');
    expect(r.datos.estado['campoNuevo']).toBeUndefined();
    expect(r.datos.partidas[1]!['extra']).toEqual({ migrada: 1 });
  });

  it('no modifica los datos originales', () => {
    const copia = JSON.stringify(datos);
    migrar(datos, 1, 3, { 1: UNO_A_DOS, 2: DOS_A_TRES });
    expect(JSON.stringify(datos)).toBe(copia);
  });

  it('misma versión: no hace nada', () => {
    const r = migrar(datos, 2, 2, {});
    expect(r.migrado).toBe(false);
    expect(r.datos).toBe(datos);
  });

  it('datos de una versión futura: error específico', () => {
    expect(() => migrar(datos, 5, 2, {})).toThrow(ErrorVersionFutura);
  });

  it('si falta una migración o falla, lanza ErrorMigracion', () => {
    expect(() => migrar(datos, 1, 3, { 1: UNO_A_DOS })).toThrow(ErrorMigracion);
    expect(() =>
      migrar(datos, 1, 2, {
        1: () => {
          throw new Error('fallo');
        },
      }),
    ).toThrow(ErrorMigracion);
    expect(() => migrar(datos, 1, 2, { 1: () => ({ estado: {}, partidas: 'mal' }) as unknown as InstantaneaCruda })).toThrow(
      ErrorMigracion,
    );
  });

  it('la tabla real tiene una migración por cada versión anterior a la actual', () => {
    for (let v = 1; v < VERSION_ESQUEMA; v++) expect(typeof MIGRACIONES[v]).toBe('function');
  });
});

describe('Almacén: actualización del formato de datos', () => {
  async function datosV1() {
    const backend = new BackendMemoria();
    const reloj = new Reloj();
    const v1 = await almacenNuevo(backend, reloj);
    const p1 = partida();
    const p2 = partida();
    await v1.guardarPartida(p1);
    await v1.guardarPartida(p2);
    await v1.cambiarAjustes((x) => {
      x.tema = 'claro';
    }, false);
    await asentar(v1);
    reloj.avanzar(60_000);
    return { backend, reloj, p1, p2 };
  }

  it('migra sin perder nada, avisa y deja antes una copia con los datos originales', async () => {
    const { backend, reloj, p1, p2 } = await datosV1();
    const v2 = await almacenNuevo(backend, reloj, { versionEsquema: 2, migraciones: { 1: UNO_A_DOS } });
    expect(v2.avisos).toEqual([{ tipo: 'migrado', desde: 1, hasta: 2 }]);
    expect(v2.partidas.map((p) => p.id)).toEqual([p1.id, p2.id]);
    expect(v2.partidas[0]!.extra).toEqual({ migrada: 1 });
    expect(v2.partidas[0]!.puntuacion).toBe(p1.puntuacion);
    expect(v2.estado.ajustes.tema).toBe('claro');
    expect((v2.estado as unknown as Record<string, unknown>)['campoNuevo']).toBe('hola');
    expect(v2.estado.version).toBe(2);

    // Copia previa: contiene los datos tal cual estaban (versión 1).
    const id = Array.from(backend.copias.keys()).find((c) => c.includes('antes-de-migrar'));
    expect(id).toBeDefined();
    const previa = await desempaquetar(backend.copias.get(id!)!.datos);
    expect(previa.ok).toBe(true);
    if (previa.ok) {
      expect(previa.version).toBe(1);
      expect(previa.datos.partidas).toHaveLength(2);
      expect(previa.datos.partidas[0]!['extra']).toBeUndefined();
    }

    // En disco ya está todo en la versión nueva: al reabrir no se vuelve a migrar.
    for (const nombre of ['estado', ...(await backend.listar('partidas-'))]) {
      expect((JSON.parse(backend.documentos.get(nombre)!) as { version: number }).version).toBe(2);
    }
    const otraVez = await almacenNuevo(backend, reloj, { versionEsquema: 2, migraciones: { 1: UNO_A_DOS } });
    expect(otraVez.avisos).toEqual([]);
    expect(otraVez.partidas).toHaveLength(2);
  });

  it('salta varias versiones de una vez', async () => {
    const { backend, reloj } = await datosV1();
    const v3 = await almacenNuevo(backend, reloj, { versionEsquema: 3, migraciones: { 1: UNO_A_DOS, 2: DOS_A_TRES } });
    expect(v3.avisos).toEqual([{ tipo: 'migrado', desde: 1, hasta: 3 }]);
    expect((v3.estado as unknown as Record<string, unknown>)['campoRenombrado']).toBe('hola');
    expect(v3.partidas).toHaveLength(2);
  });

  it('si la migración falla no se escribe nada: los datos antiguos siguen intactos', async () => {
    const { backend, reloj } = await datosV1();
    const antes = new Map(backend.documentos);
    const roto = new Almacen(backend, PC, {
      ahora: reloj.ahora,
      versionEsquema: 2,
      migraciones: {
        1: () => {
          throw new Error('migración defectuosa');
        },
      },
    });
    await expect(roto.abrir()).rejects.toThrow(ErrorMigracion);
    expect(backend.documentos).toEqual(antes);
    // La versión anterior de la app sigue pudiendo abrirlos.
    const v1 = await almacenNuevo(backend, reloj);
    expect(v1.partidas).toHaveLength(2);
    expect(v1.avisos).toEqual([]);
  });

  it('una copia antigua se puede restaurar e importar: se migra al abrirla', async () => {
    const { backend, reloj } = await datosV1();
    const v1 = await almacenNuevo(backend, reloj);
    await v1.crearCopiaManual();
    const copia = (await v1.listarCopias()).find((c) => c.tipo === 'manual')!;
    const bytes = (await v1.leerCopia(copia.id))!;

    const otro = await almacenNuevo(new BackendMemoria(), reloj, { versionEsquema: 2, migraciones: { 1: UNO_A_DOS } });
    const a = await otro.analizarImportacion(bytes);
    if (!a.ok) throw new Error(a.motivo);
    expect(a.instantanea.partidas[0]!.extra).toEqual({ migrada: 1 });
    await otro.importar(a.instantanea, { ajustes: 'importar' });
    expect(otro.partidas).toHaveLength(2);
    expect(otro.estado.ajustes.tema).toBe('claro');
  });
});
