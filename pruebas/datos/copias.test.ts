import { describe, expect, it } from 'vitest';
import { BackendMemoria, type EntradaCopia } from '../../src/datos/backend';
import {
  POLITICA_COPIAS,
  copiasSobrantes,
  describirCopia,
  idDiaria,
  idManual,
  idMensual,
  idSeguridad,
  tipoDeCopia,
} from '../../src/datos/copias';
import { desempaquetar } from '../../src/datos/paquete';
import { claveDia, MS_DIA } from '../../src/nucleo/fechas';
import { Reloj, T0, almacenNuevo, asentar, partida } from '../ayudas';

function entrada(id: string, creada = 0): EntradaCopia {
  return { id, creada, bytes: 100 };
}

describe('Política de copias (rotación)', () => {
  const copias: EntradaCopia[] = [];
  for (let d = 0; d < 40; d++) copias.push(entrada(idDiaria(claveDia(T0 + d * MS_DIA))));
  for (const mes of ['2025-11', '2025-12', '2026-01', '2026-02']) copias.push(entrada(idMensual(mes)));
  for (let i = 0; i < 12; i++) copias.push(entrada(idSeguridad(T0 + i * 1000, 'antes-de-importar')));
  copias.push(entrada(idManual(T0)));

  it('PC: conserva 30 diarias, todas las mensuales, 10 de seguridad y las manuales', () => {
    const sobran = copiasSobrantes(copias, POLITICA_COPIAS.tauri);
    const quedan = copias.filter((c) => !sobran.includes(c.id));
    expect(quedan.filter((c) => tipoDeCopia(c.id) === 'diaria')).toHaveLength(30);
    expect(quedan.filter((c) => tipoDeCopia(c.id) === 'mensual')).toHaveLength(4);
    expect(quedan.filter((c) => tipoDeCopia(c.id) === 'seguridad')).toHaveLength(10);
    expect(quedan.filter((c) => tipoDeCopia(c.id) === 'manual')).toHaveLength(1);
    // Se van las más antiguas, no las más nuevas.
    expect(sobran).toContain(idDiaria(claveDia(T0)));
    expect(sobran).not.toContain(idDiaria(claveDia(T0 + 39 * MS_DIA)));
    expect(sobran).toContain(idSeguridad(T0, 'antes-de-importar'));
    expect(sobran).not.toContain(idSeguridad(T0 + 11_000, 'antes-de-importar'));
  });

  it('iPhone: 10 copias internas y sin mensuales', () => {
    const sobran = copiasSobrantes(copias, POLITICA_COPIAS.indexeddb);
    const quedan = copias.filter((c) => !sobran.includes(c.id));
    expect(quedan.filter((c) => tipoDeCopia(c.id) === 'diaria')).toHaveLength(10);
    expect(quedan.filter((c) => tipoDeCopia(c.id) === 'mensual')).toHaveLength(0);
    expect(quedan.filter((c) => tipoDeCopia(c.id) === 'seguridad')).toHaveLength(3);
  });

  it('etiquetas legibles', () => {
    expect(describirCopia(entrada(idDiaria('2026-01-10'))).etiqueta).toBe('Copia diaria');
    expect(describirCopia(entrada(idMensual('2026-01'))).etiqueta).toBe('Copia mensual');
    expect(describirCopia(entrada(idSeguridad(5, 'antes-de-importar'))).etiqueta).toBe('Antes de importar');
    expect(describirCopia(entrada(idManual(5))).tipo).toBe('manual');
  });
});

describe('Copias automáticas del almacén', () => {
  it('45 días jugando: quedan 30 diarias y una por mes', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj(T0);
    const a = await almacenNuevo(backend, reloj);
    for (let d = 0; d < 45; d++) {
      reloj.t = T0 + d * MS_DIA;
      await a.guardarPartida(partida({ fecha: reloj.t }));
      await a.copiaAutomatica(true);
    }
    await asentar(a);
    const lista = await a.listarCopias();
    expect(lista.filter((c) => c.tipo === 'diaria')).toHaveLength(30);
    const mensuales = lista.filter((c) => c.tipo === 'mensual').map((c) => c.id).sort();
    expect(mensuales).toEqual(['mensual-2026-01', 'mensual-2026-02']);
    // La copia más reciente contiene todo el historial.
    const ultima = await a.leerCopia(idDiaria(claveDia(reloj.t)));
    const r = await desempaquetar(ultima!);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.datos.partidas).toHaveLength(45);
  });

  it('dentro de una misma sesión no reescribe la copia más de una vez cada 3 minutos', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj(T0);
    const a = await almacenNuevo(backend, reloj);
    await a.guardarPartida(partida());
    await asentar(a);
    const marca = a.estado.copias.ultimaAutomatica;
    expect(marca).toBe(T0);
    reloj.avanzar(60_000);
    await a.guardarPartida(partida());
    await asentar(a);
    expect(a.estado.copias.ultimaAutomatica).toBe(marca);
    reloj.avanzar(3 * 60_000);
    await a.guardarPartida(partida());
    await asentar(a);
    expect(a.estado.copias.ultimaAutomatica).toBe(reloj.t);
  });

  it('restaurar una copia se puede deshacer (copia previa automática)', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj(T0);
    const a = await almacenNuevo(backend, reloj);
    await a.guardarPartida(partida());
    await a.guardarPartida(partida());
    await asentar(a);
    reloj.avanzar(1000);
    await a.crearCopiaManual();
    const manual = (await a.listarCopias()).find((c) => c.tipo === 'manual')!;
    reloj.avanzar(1000);
    await a.guardarPartida(partida());
    await asentar(a);
    expect(a.partidas).toHaveLength(3);

    reloj.avanzar(1000);
    await a.restaurar(manual.id);
    expect(a.partidas).toHaveLength(2);
    expect(a.estado.juegos['constelacion']!.partidas).toBe(2);

    const previa = (await a.listarCopias()).find((c) => c.id.includes('antes-de-restaurar'))!;
    expect(previa.etiqueta).toBe('Antes de restaurar');
    reloj.avanzar(1000);
    await a.restaurar(previa.id);
    expect(a.partidas).toHaveLength(3);

    const b = await almacenNuevo(backend, reloj);
    expect(b.partidas).toHaveLength(3);
    expect(b.avisos).toEqual([]);
  });

  it('restaurar una copia inexistente o dañada no cambia nada', async () => {
    const backend = new BackendMemoria();
    const reloj = new Reloj(T0);
    const a = await almacenNuevo(backend, reloj);
    await a.guardarPartida(partida());
    await asentar(a);
    await expect(a.restaurar('no-existe')).rejects.toThrow();
    backend.copias.set('manual-1', { datos: new Uint8Array([9, 9, 9]), creada: 1 });
    await expect(a.restaurar('manual-1')).rejects.toThrow();
    expect(a.partidas).toHaveLength(1);
  });
});
