/*
 * Sustituto mínimo de Vitest para ejecutar las pruebas en el navegador cuando no hay Node
 * (ver herramientas/servidor.ps1). Cubre el subconjunto de la API que usan las pruebas de
 * Neura: describe / it / expect (+ not, rejects, resolves) y los ganchos before/after.
 * Con Node instalado se usa el Vitest de verdad (`npm test`).
 */

function nuevaSuite(nombre, padre) {
  return { nombre, padre, hijos: [], pruebas: [], antesCada: [], despuesCada: [], antesTodo: [], despuesTodo: [] };
}

let raiz = nuevaSuite('', null);
let actual = raiz;

export function describe(nombre, fn) {
  const suite = nuevaSuite(nombre, actual);
  actual.hijos.push(suite);
  const previa = actual;
  actual = suite;
  try {
    fn();
  } finally {
    actual = previa;
  }
}
describe.skip = () => {};

export function it(nombre, fn) {
  actual.pruebas.push({ nombre, fn });
}
it.skip = () => {};
export const test = it;

export const beforeEach = (fn) => actual.antesCada.push(fn);
export const afterEach = (fn) => actual.despuesCada.push(fn);
export const beforeAll = (fn) => actual.antesTodo.push(fn);
export const afterAll = (fn) => actual.despuesTodo.push(fn);

// ───────────────────────────── Igualdad profunda ─────────────────────────────

function iguales(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
    return true;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!iguales(a[i], b[i])) return false;
    return true;
  }
  if (a instanceof Map && b instanceof Map) {
    if (a.size !== b.size) return false;
    for (const [k, v] of a) if (!b.has(k) || !iguales(v, b.get(k))) return false;
    return true;
  }
  if (a instanceof Set && b instanceof Set) {
    if (a.size !== b.size) return false;
    for (const v of a) if (!b.has(v)) return false;
    return true;
  }
  // Como toEqual de Vitest: las propiedades con valor undefined no cuentan.
  const ka = Object.keys(a).filter((k) => a[k] !== undefined);
  const kb = Object.keys(b).filter((k) => b[k] !== undefined);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (!iguales(a[k], b[k])) return false;
  return true;
}

function ver(v) {
  try {
    const t = typeof v === 'string' ? JSON.stringify(v) : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return t && t.length > 300 ? t.slice(0, 300) + '…' : t;
  } catch {
    return String(v);
  }
}

// ───────────────────────────── expect ─────────────────────────────

const COMPROBADORES = {
  toBe: (v, e) => [Object.is(v, e), `ser ${ver(e)}`],
  toEqual: (v, e) => [iguales(v, e), `ser igual a ${ver(e)}`],
  toStrictEqual: (v, e) => [iguales(v, e), `ser estrictamente igual a ${ver(e)}`],
  toBeCloseTo: (v, e, d = 2) => [Math.abs(e - v) < Math.pow(10, -d) / 2, `estar cerca de ${e}`],
  toBeGreaterThan: (v, e) => [v > e, `ser > ${e}`],
  toBeGreaterThanOrEqual: (v, e) => [v >= e, `ser >= ${e}`],
  toBeLessThan: (v, e) => [v < e, `ser < ${e}`],
  toBeLessThanOrEqual: (v, e) => [v <= e, `ser <= ${e}`],
  toBeTruthy: (v) => [!!v, 'ser verdadero'],
  toBeFalsy: (v) => [!v, 'ser falso'],
  toBeNull: (v) => [v === null, 'ser null'],
  toBeUndefined: (v) => [v === undefined, 'ser undefined'],
  toBeDefined: (v) => [v !== undefined, 'estar definido'],
  toBeNaN: (v) => [Number.isNaN(v), 'ser NaN'],
  toContain: (v, e) => [typeof v === 'string' ? v.includes(e) : Array.from(v).some((x) => Object.is(x, e)), `contener ${ver(e)}`],
  toContainEqual: (v, e) => [Array.from(v).some((x) => iguales(x, e)), `contener algo igual a ${ver(e)}`],
  toHaveLength: (v, e) => [v != null && v.length === e, `tener longitud ${e}`],
  toMatch: (v, e) => [typeof e === 'string' ? String(v).includes(e) : e.test(String(v)), `coincidir con ${e}`],
  toBeInstanceOf: (v, e) => [v instanceof e, `ser instancia de ${e && e.name}`],
  toThrow: (v, e) => {
    let lanzado = null;
    try {
      v();
    } catch (error) {
      lanzado = error ?? new Error('undefined');
    }
    return [lanzado !== null && coincideError(lanzado, e), 'lanzar un error'];
  },
};

function coincideError(error, esperado) {
  if (esperado === undefined) return true;
  const mensaje = error && error.message !== undefined ? String(error.message) : String(error);
  if (typeof esperado === 'string') return mensaje.includes(esperado);
  if (esperado instanceof RegExp) return esperado.test(mensaje);
  if (typeof esperado === 'function') return error instanceof esperado;
  return true;
}

function afirmar(valor, negada, nombre, args, contexto) {
  const [ok, texto] = COMPROBADORES[nombre](valor, ...args);
  if (ok === negada) {
    throw new Error(`${contexto ? contexto + ': ' : ''}se esperaba que ${ver(valor)} ${negada ? 'NO pudiera ' : 'pudiera '}${texto}`);
  }
}

function crear(valor, negada, contexto) {
  const obj = {};
  for (const nombre of Object.keys(COMPROBADORES)) {
    obj[nombre] = (...args) => afirmar(valor, negada, nombre, args, contexto);
  }
  Object.defineProperty(obj, 'not', { get: () => crear(valor, !negada, contexto) });
  Object.defineProperty(obj, 'resolves', {
    get: () => asincrona(Promise.resolve(valor), negada, contexto),
  });
  Object.defineProperty(obj, 'rejects', {
    get: () => {
      const invertida = Promise.resolve(valor).then(
        () => {
          throw new Error(`${contexto ? contexto + ': ' : ''}se esperaba que la promesa fallara`);
        },
        (error) => error,
      );
      const obj2 = {};
      for (const nombre of Object.keys(COMPROBADORES)) {
        obj2[nombre] = async (...args) => {
          const error = await invertida;
          if (nombre === 'toThrow') {
            if (coincideError(error, args[0]) === negada) throw new Error(`el error ${ver(String(error))} no es el esperado`);
          } else {
            afirmar(error, negada, nombre, args, contexto);
          }
        };
      }
      return obj2;
    },
  });
  return obj;
}

function asincrona(promesa, negada, contexto) {
  const obj = {};
  for (const nombre of Object.keys(COMPROBADORES)) {
    obj[nombre] = async (...args) => afirmar(await promesa, negada, nombre, args, contexto);
  }
  return obj;
}

export function expect(valor, contexto) {
  return crear(valor, false, contexto);
}

export const vi = {
  fn(impl) {
    const f = (...args) => {
      f.mock.calls.push(args);
      return impl ? impl(...args) : undefined;
    };
    f.mock = { calls: [] };
    return f;
  },
};

// ───────────────────────────── Ejecución ─────────────────────────────

/** Marca el comienzo de un archivo de pruebas (lo llama herramientas/pruebas.html). */
export function __archivo(nombre) {
  const suite = nuevaSuite(nombre, raiz);
  raiz.hijos.push(suite);
  actual = suite;
}

async function correrSuite(suite, ruta, heredadas, informe) {
  const antes = [...heredadas.antes, ...suite.antesCada];
  const despues = [...suite.despuesCada, ...heredadas.despues];
  try {
    for (const fn of suite.antesTodo) await fn();
  } catch (error) {
    informe.fallos.push({ nombre: [...ruta, 'beforeAll'].join(' › '), error });
  }
  for (const prueba of suite.pruebas) {
    const nombre = [...ruta, prueba.nombre].join(' › ');
    informe.total++;
    try {
      for (const fn of antes) await fn();
      await prueba.fn();
      for (const fn of despues) await fn();
    } catch (error) {
      informe.fallos.push({ nombre, error });
    }
  }
  for (const hija of suite.hijos) {
    await correrSuite(hija, [...ruta, hija.nombre], { antes, despues }, informe);
  }
  try {
    for (const fn of suite.despuesTodo) await fn();
  } catch (error) {
    informe.fallos.push({ nombre: [...ruta, 'afterAll'].join(' › '), error });
  }
}

/** Ejecuta todo lo registrado y devuelve { total, fallos }. */
export async function __ejecutar() {
  const informe = { total: 0, fallos: [] };
  await correrSuite(raiz, [], { antes: [], despues: [] }, informe);
  raiz = nuevaSuite('', null);
  actual = raiz;
  return informe;
}
