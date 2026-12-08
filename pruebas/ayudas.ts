// Utilidades comunes de las pruebas.
import { Almacen, type OpcionesAlmacen } from '../src/datos/almacen';
import { BackendMemoria } from '../src/datos/backend';
import type { InfoDispositivo, RegistroPartida } from '../src/datos/esquema';

export const PC: InfoDispositivo = { id: 'pc-pruebas', tipo: 'pc', nombre: 'PC de pruebas' };
export const IPHONE: InfoDispositivo = { id: 'iphone-pruebas', tipo: 'iphone', nombre: 'iPhone de pruebas' };

/** 10 de enero de 2026, 12:00 UTC. */
export const T0 = Date.UTC(2026, 0, 10, 12, 0, 0);

let contador = 0;

/** Una partida válida; `cambios` sustituye los campos que interesen a cada prueba. */
export function partida(cambios: Partial<RegistroPartida> = {}): RegistroPartida {
  contador++;
  return {
    id: `partida-${contador}`,
    fecha: T0 + contador * 60_000,
    desfase: -60,
    dispositivo: PC,
    juego: 'constelacion',
    modo: 'adaptativo',
    variante: 'normal',
    nivel: 5,
    nivelFinal: 6,
    nivelSiguiente: 5.5,
    puntuacion: 1000 + contador,
    precision: 0.8,
    estrellas: 0,
    indice: 120,
    tr: { media: 500, mediana: 480, desviacion: 90, n: 20 },
    trEntrada: { raton: { media: 500, mediana: 480, desviacion: 90, n: 20 } },
    entrada: 'raton',
    ensayos: 25,
    aciertos: 20,
    errores: 5,
    omisiones: 1,
    comisiones: 4,
    anticipadas: 0,
    pausasLargas: 0,
    rachaMax: 7,
    duracion: 90,
    ambiente: 'flujo',
    musica: 'pads',
    semilla: 12345,
    app: 'pruebas',
    ...cambios,
  };
}

/** Reloj manual para las pruebas. */
export class Reloj {
  t: number;
  constructor(inicio: number = T0) {
    this.t = inicio;
  }
  ahora = (): number => this.t;
  avanzar(ms: number): void {
    this.t += ms;
  }
}

/** Almacén sobre un backend en memoria, ya abierto. */
export async function almacenNuevo(
  backend: BackendMemoria = new BackendMemoria(),
  reloj: Reloj = new Reloj(),
  opciones: OpcionesAlmacen = {},
  dispositivo: InfoDispositivo = PC,
): Promise<Almacen> {
  backend.reloj = reloj.ahora;
  const almacen = new Almacen(backend, dispositivo, { ahora: reloj.ahora, ...opciones });
  await almacen.abrir();
  return almacen;
}

/** Espera a que terminen las escrituras encoladas (incluida la copia automática). */
export async function asentar(almacen: Almacen): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await almacen.vaciar();
    await new Promise<void>((r) => setTimeout(r, 0));
  }
}
