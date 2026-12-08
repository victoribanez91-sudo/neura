import { describe, expect, it } from 'vitest';
import { BackendMemoria } from '../../src/datos/backend';
import { comprimir, descomprimir } from '../../src/datos/compresion';
import type { SesionEntrenamiento } from '../../src/datos/esquema';
import { nombreExportacion } from '../../src/datos/paquete';
import { MS_DIA } from '../../src/nucleo/fechas';
import { IPHONE, PC, Reloj, T0, almacenNuevo, asentar, partida } from '../ayudas';

async function pcConPartidas(n: number) {
  const reloj = new Reloj(T0);
  const pc = await almacenNuevo(new BackendMemoria(), reloj, {}, PC);
  const partidas = [];
  for (let i = 0; i < n; i++) {
    const p = partida();
    partidas.push(p);
    await pc.guardarPartida(p);
  }
  await asentar(pc);
  return { pc, reloj, partidas };
}

function sesion(id: string, hechos: number, completada: boolean): SesionEntrenamiento {
  return {
    id,
    fecha: T0,
    dia: '2026-01-10',
    tipo: 'diaria',
    pasos: [0, 1, 2].map((i) => ({ tipo: 'juego' as const, juego: 'flechas', hecho: i < hechos })),
    motivo: 'Prueba',
    completada,
    ciclo: 1,
    semanaCiclo: 1,
  };
}

describe('Exportar e importar (.neura)', () => {
  it('lo exportado en el PC llega entero a un iPhone vacío', async () => {
    const { pc, partidas } = await pcConPartidas(5);
    const bytes = await pc.empaquetarActual();

    const backend = new BackendMemoria();
    const iphone = await almacenNuevo(backend, new Reloj(T0 + 5 * MS_DIA), {}, IPHONE);
    const analisis = await iphone.analizarImportacion(bytes);
    expect(analisis.ok).toBe(true);
    if (!analisis.ok) return;
    expect(analisis.origen).toEqual(PC);
    expect(analisis.resumen.partidasNuevas).toBe(5);
    expect(analisis.resumen.partidasRepetidas).toBe(0);
    // Analizar no cambia nada.
    expect(iphone.partidas).toHaveLength(0);

    const resumen = await iphone.importar(analisis.instantanea, { ajustes: 'conservar' });
    expect(resumen.totalTrasFusion).toBe(5);
    expect(iphone.partidas).toEqual(partidas);
    expect(iphone.estado.juegos['constelacion']).toEqual(pc.estado.juegos['constelacion']);

    // Y queda guardado de verdad.
    const reabierto = await almacenNuevo(backend, new Reloj(T0 + 6 * MS_DIA), {}, IPHONE);
    expect(reabierto.partidas).toEqual(partidas);
    expect(reabierto.avisos).toEqual([]);
  });

  it('importar dos veces el mismo archivo no duplica nada', async () => {
    const { pc } = await pcConPartidas(4);
    const bytes = await pc.empaquetarActual();
    const iphone = await almacenNuevo(new BackendMemoria(), new Reloj(T0 + MS_DIA), {}, IPHONE);
    for (let vez = 0; vez < 2; vez++) {
      const analisis = await iphone.analizarImportacion(bytes);
      if (!analisis.ok) throw new Error(analisis.motivo);
      expect(analisis.resumen.partidasNuevas).toBe(vez === 0 ? 4 : 0);
      expect(analisis.resumen.partidasRepetidas).toBe(vez === 0 ? 0 : 4);
      await iphone.importar(analisis.instantanea, { ajustes: 'conservar' });
      expect(iphone.partidas).toHaveLength(4);
      expect(iphone.estado.juegos['constelacion']!.partidas).toBe(4);
    }
  });

  it('dos dispositivos que han seguido por separado: se unen sin perder ni repetir', async () => {
    const { pc, reloj: relojPc } = await pcConPartidas(3);
    const iphone = await almacenNuevo(new BackendMemoria(), new Reloj(T0 + MS_DIA), {}, IPHONE);
    const a1 = await iphone.analizarImportacion(await pc.empaquetarActual());
    if (!a1.ok) throw new Error(a1.motivo);
    await iphone.importar(a1.instantanea, { ajustes: 'conservar' });

    // El PC juega 2 más; el iPhone, 1 más (de otro juego).
    relojPc.avanzar(MS_DIA);
    await pc.guardarPartida(partida({ fecha: T0 + 2 * MS_DIA }));
    await pc.guardarPartida(partida({ fecha: T0 + 2 * MS_DIA + 1000 }));
    await iphone.guardarPartida(partida({ fecha: T0 + 3 * MS_DIA, juego: 'flechas', dispositivo: IPHONE }));
    await asentar(pc);
    await asentar(iphone);

    const a2 = await iphone.analizarImportacion(await pc.empaquetarActual());
    if (!a2.ok) throw new Error(a2.motivo);
    expect(a2.resumen.partidasNuevas).toBe(2);
    expect(a2.resumen.partidasRepetidas).toBe(3);
    await iphone.importar(a2.instantanea, { ajustes: 'conservar' });
    expect(iphone.partidas).toHaveLength(6);
    expect(new Set(iphone.partidas.map((p) => p.id)).size).toBe(6);
    expect(iphone.estado.juegos['constelacion']!.partidas).toBe(5);
    expect(iphone.estado.juegos['flechas']!.partidas).toBe(1);

    // Y en sentido contrario el PC acaba exactamente igual.
    const a3 = await pc.analizarImportacion(await iphone.empaquetarActual());
    if (!a3.ok) throw new Error(a3.motivo);
    expect(a3.resumen.partidasNuevas).toBe(1);
    await pc.importar(a3.instantanea, { ajustes: 'conservar' });
    expect(pc.partidas.map((p) => p.id)).toEqual(iphone.partidas.map((p) => p.id));
    expect(pc.estado.juegos).toEqual(iphone.estado.juegos);
  });

  it('nunca pisa un nivel más nuevo con uno más antiguo (y sí al revés)', async () => {
    const { pc } = await pcConPartidas(0);
    await pc.guardarPartida(partida({ fecha: T0 + 1000, nivelSiguiente: 9 }));
    await asentar(pc);
    const antiguo = await pc.empaquetarActual();

    const iphone = await almacenNuevo(new BackendMemoria(), new Reloj(T0 + 2 * MS_DIA), {}, IPHONE);
    await iphone.guardarPartida(partida({ fecha: T0 + MS_DIA, nivelSiguiente: 14.5, dispositivo: IPHONE }));
    await asentar(iphone);

    const a = await iphone.analizarImportacion(antiguo);
    if (!a.ok) throw new Error(a.motivo);
    await iphone.importar(a.instantanea, { ajustes: 'conservar' });
    expect(iphone.partidas).toHaveLength(2);
    expect(iphone.estado.juegos['constelacion']!.nivelAdaptativo).toBe(14.5);

    const b = await pc.analizarImportacion(await iphone.empaquetarActual());
    if (!b.ok) throw new Error(b.motivo);
    await pc.importar(b.instantanea, { ajustes: 'conservar' });
    expect(pc.estado.juegos['constelacion']!.nivelAdaptativo).toBe(14.5);
  });

  it('los ajustes locales se conservan salvo que se pida importarlos', async () => {
    const { pc, reloj } = await pcConPartidas(1);
    reloj.avanzar(1000);
    await pc.cambiarAjustes((x) => {
      x.tema = 'claro';
      x.sonido.musica = 0.1;
    }, false);
    const bytes = await pc.empaquetarActual();

    const relojIphone = new Reloj(T0 + MS_DIA);
    const iphone = await almacenNuevo(new BackendMemoria(), relojIphone, {}, IPHONE);
    const a = await iphone.analizarImportacion(bytes);
    if (!a.ok) throw new Error(a.motivo);
    expect(a.resumen.ajustes).toBe('mas-antiguos');
    await iphone.importar(a.instantanea, { ajustes: 'conservar' });
    expect(iphone.estado.ajustes.tema).toBe('oscuro');

    relojIphone.avanzar(1000);
    const a2 = await iphone.analizarImportacion(bytes);
    if (!a2.ok) throw new Error(a2.motivo);
    await iphone.importar(a2.instantanea, { ajustes: 'importar' });
    expect(iphone.estado.ajustes.tema).toBe('claro');
    expect(iphone.estado.ajustes.sonido.musica).toBe(0.1);
  });

  it('antes de importar guarda una copia de seguridad del estado anterior', async () => {
    const { pc } = await pcConPartidas(2);
    const backend = new BackendMemoria();
    const reloj = new Reloj(T0 + MS_DIA);
    const iphone = await almacenNuevo(backend, reloj, {}, IPHONE);
    await iphone.guardarPartida(partida({ dispositivo: IPHONE }));
    await asentar(iphone);
    reloj.avanzar(5000);
    const a = await iphone.analizarImportacion(await pc.empaquetarActual());
    if (!a.ok) throw new Error(a.motivo);
    await iphone.importar(a.instantanea, { ajustes: 'conservar' });
    expect(iphone.partidas).toHaveLength(3);

    const previa = (await iphone.listarCopias()).find((c) => c.id.includes('antes-de-importar'));
    expect(previa).toBeDefined();
    reloj.avanzar(5000);
    await iphone.restaurar(previa!.id);
    expect(iphone.partidas).toHaveLength(1);
  });

  it('une logros (fecha más antigua), sesiones (la más avanzada) y minutos de enfoque', async () => {
    const { pc, reloj } = await pcConPartidas(1);
    reloj.avanzar(1000);
    await pc.actualizar((e) => {
      e.logros = { primera: 500, racha7: 900 };
      e.sesiones = [sesion('s1', 3, true), sesion('s2', 1, false)];
      e.enfoque = [{ id: 'e1', fecha: T0, tipo: 'enfoque', minutos: 25, ambiente: 'lluvia', completada: true, dispositivo: 'pc' }];
    });
    const iphone = await almacenNuevo(new BackendMemoria(), new Reloj(T0 + MS_DIA), {}, IPHONE);
    await iphone.actualizar((e) => {
      e.logros = { primera: 200, nocturno: 700 };
      e.sesiones = [sesion('s1', 1, false), sesion('s3', 3, true)];
      e.sesionEnCurso = 's1';
      e.enfoque = [{ id: 'e2', fecha: T0 + 5, tipo: 'respiracion', minutos: 1, ambiente: 'flujo', completada: true, dispositivo: 'iphone' }];
    });
    const a = await iphone.analizarImportacion(await pc.empaquetarActual());
    if (!a.ok) throw new Error(a.motivo);
    expect(a.resumen.logrosNuevos).toBe(1);
    expect(a.resumen.sesionesNuevas).toBe(1);
    expect(a.resumen.enfoqueNuevo).toBe(1);
    await iphone.importar(a.instantanea, { ajustes: 'conservar' });
    expect(iphone.estado.logros).toEqual({ primera: 200, racha7: 900, nocturno: 700 });
    expect(iphone.estado.sesiones.map((s) => s.id).sort()).toEqual(['s1', 's2', 's3']);
    expect(iphone.estado.sesiones.find((s) => s.id === 's1')!.completada).toBe(true);
    // La sesión que estaba a medias aquí ya se terminó en el otro dispositivo.
    expect(iphone.estado.sesionEnCurso).toBeNull();
    expect(iphone.estado.enfoque.map((x) => x.id).sort()).toEqual(['e1', 'e2']);
  });

  it('rechaza archivos dañados, manipulados o que no son de Neura, sin tocar nada', async () => {
    const { pc } = await pcConPartidas(3);
    const bytes = await pc.empaquetarActual();
    const iphone = await almacenNuevo(new BackendMemoria(), new Reloj(T0 + MS_DIA), {}, IPHONE);

    const cortado = bytes.slice(0, Math.floor(bytes.length / 2));
    expect((await iphone.analizarImportacion(cortado)).ok).toBe(false);

    const texto = await descomprimir(bytes);
    const manipulado = await comprimir(texto.replace(/"puntuacion":\s*\d+/, '"puntuacion": 777777'));
    const r = await iphone.analizarImportacion(manipulado);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch('suma de comprobación');

    const ajeno = await comprimir(JSON.stringify({ hola: 'mundo' }));
    const r2 = await iphone.analizarImportacion(ajeno);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.motivo).toMatch('no es una copia de Neura');

    expect((await iphone.analizarImportacion(new Uint8Array(0))).ok).toBe(false);
    expect(iphone.partidas).toHaveLength(0);
  });

  it('una copia de una versión más nueva de la app no se importa', async () => {
    const reloj = new Reloj(T0);
    const nuevo = await almacenNuevo(new BackendMemoria(), reloj, { versionEsquema: 3, migraciones: { 1: (d) => d, 2: (d) => d } });
    await nuevo.guardarPartida(partida());
    const bytes = await nuevo.empaquetarActual();
    const viejo = await almacenNuevo(new BackendMemoria(), reloj);
    const r = await viejo.analizarImportacion(bytes);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toMatch('versión más nueva');
  });

  it('el nombre del archivo exportado lleva la fecha', () => {
    expect(nombreExportacion('2026-01-10')).toMatch(/2026-01-10.*\.neura$/);
  });
});
