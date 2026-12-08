import { describe, expect, it } from 'vitest';
import { aBase64, comprimir, deBase64, descomprimir, esGzip } from '../../src/datos/compresion';
import { abrirSobre, canonico, envolver, sha256Puro, sumar } from '../../src/datos/integridad';

const utf8 = new TextEncoder();

describe('Suma de comprobación', () => {
  it('SHA-256 propio: vectores de prueba conocidos', () => {
    expect(sha256Puro(utf8.encode(''))).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Puro(utf8.encode('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Puro(utf8.encode('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'))).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('sumar() coincide con la implementación propia (con o sin crypto.subtle)', async () => {
    const texto = 'El progreso del usuario: ñ, á, 日本, 🙂'.repeat(50);
    expect(await sumar(texto)).toBe('sha256:' + sha256Puro(utf8.encode(texto)));
  });

  it('el JSON canónico no depende del orden de las claves', () => {
    const a = { b: 1, a: [3, { z: 1, y: 2 }], c: { '10': 'x', '2': 'y' } };
    const b = { c: { '2': 'y', '10': 'x' }, a: [3, { y: 2, z: 1 }], b: 1 };
    expect(canonico(a)).toBe(canonico(b));
    expect(canonico({ a: 1 })).not.toBe(canonico({ a: 2 }));
  });
});

describe('Sobre con suma (documentos guardados)', () => {
  const datos = { nombre: 'prueba', lista: [1, 2, 3], anidado: { x: 0.25, texto: 'añil' } };

  it('lo que se guarda se puede abrir y es idéntico', async () => {
    const texto = await envolver('estado', 1, datos, 1234);
    const r = await abrirSobre<typeof datos>(texto, 'estado');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sobre.datos).toEqual(datos);
    expect(r.sobre.version).toBe(1);
    expect(r.sobre.guardado).toBe(1234);
  });

  it('si los datos cambian mientras se calcula la suma, el archivo sigue siendo coherente', async () => {
    const vivo = { contador: 1, lista: [1, 2, 3] };
    const promesa = envolver('estado', 1, vivo, 1);
    // Cambio síncrono justo después de pedir el guardado (antes de que termine la suma).
    vivo.contador = 2;
    vivo.lista.push(4);
    const r = await abrirSobre<typeof vivo>(await promesa, 'estado');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.sobre.datos).toEqual({ contador: 1, lista: [1, 2, 3] });
  });

  it('cambiar el sangrado o el orden de las claves no rompe la suma', async () => {
    const texto = await envolver('estado', 1, datos, 1234);
    const objeto = JSON.parse(texto) as Record<string, unknown>;
    const reordenado: Record<string, unknown> = {};
    for (const k of Object.keys(objeto).reverse()) reordenado[k] = objeto[k];
    const r = await abrirSobre(JSON.stringify(reordenado, null, 4), 'estado');
    expect(r.ok).toBe(true);
  });

  it('detecta un contenido manipulado', async () => {
    const texto = await envolver('partidas', 1, [{ id: 'a', puntuacion: 100 }], 1);
    const manipulado = texto.replace('100', '999');
    expect(manipulado).not.toBe(texto);
    const r = await abrirSobre(manipulado, 'partidas');
    expect(r).toEqual({ ok: false, motivo: 'suma' });
  });

  it('detecta un archivo cortado a medias', async () => {
    const texto = await envolver('estado', 1, datos, 1);
    const r = await abrirSobre(texto.slice(0, Math.floor(texto.length / 2)), 'estado');
    expect(r).toEqual({ ok: false, motivo: 'json' });
  });

  it('distingue vacío, otro JSON y otro tipo de documento', async () => {
    expect(await abrirSobre(null)).toEqual({ ok: false, motivo: 'vacio' });
    expect(await abrirSobre('   ')).toEqual({ ok: false, motivo: 'vacio' });
    expect(await abrirSobre('{"hola":1}')).toEqual({ ok: false, motivo: 'formato' });
    const texto = await envolver('estado', 1, datos, 1);
    expect(await abrirSobre(texto, 'partidas')).toEqual({ ok: false, motivo: 'formato' });
  });
});

describe('Compresión (.neura)', () => {
  it('comprimir y descomprimir devuelve el mismo texto', async () => {
    const texto = JSON.stringify({ partidas: Array.from({ length: 300 }, (_, i) => ({ id: i, texto: 'añil' })) });
    const bytes = await comprimir(texto);
    expect(esGzip(bytes)).toBe(true);
    expect(bytes.length).toBeLessThan(texto.length / 3);
    expect(await descomprimir(bytes)).toBe(texto);
  });

  it('base64: ida y vuelta con bytes arbitrarios', () => {
    const bytes = new Uint8Array(1000);
    for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 37 + 11) & 0xff;
    expect(deBase64(aBase64(bytes))).toEqual(bytes);
  });
});
