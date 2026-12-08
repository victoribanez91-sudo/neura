/**
 * Juego 15 · Al milímetro (anticipación temporal).
 *
 * Tarea de anticipación de coincidencia: un punto avanza a velocidad constante hacia una
 * línea y hay que responder en el instante exacto en que la cruza. No es un tiempo de
 * reacción (la señal se ve venir), sino una estimación de cuándo va a ocurrir algo. En los
 * niveles altos el punto se esconde antes de llegar y hay que extrapolar su marcha: es la
 * estimación del «tiempo hasta el contacto».
 *
 * Curva de dificultad (50 niveles):
 *  - el margen de acierto se estrecha de ±120 ms a ±25 ms (deprisa al principio, fino al final);
 *  - el punto llega cada vez antes (2,2 s → 1,2 s de media) y, en todos los niveles, cada
 *    recorrido dura un ±25 % distinto del anterior, para que no se pueda aprender el ritmo;
 *  - desde el nivel 15 el tramo final queda tapado por una cortina (15 % → 60 % del camino);
 *  - desde el nivel 30 la pista cambia de dirección en cada ensayo (rectas y diagonales).
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar, limitar } from '../../nucleo/estadistica';
import { conSigno, milisegundos, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsMilimetro {
  /** Margen de acierto: la respuesta vale si cae a menos de estos ms del cruce. */
  tolerancia: number;
  /** Tiempo medio que tarda el punto en llegar a la línea (ms). */
  recorrido: number;
  /** Fracción final del camino que queda tapada (0 = todo a la vista). */
  oculto: number;
  /** La pista cambia de dirección entre ensayos. */
  direcciones: boolean;
}

export function nivelesMilimetro(n: number): ParamsMilimetro {
  const k = (n - 1) / 49;
  return {
    tolerancia: Math.round(25 + 95 * Math.pow(1 - k, 1.4)),
    recorrido: Math.round(escalar(n, 1, 50, 2200, 1200) / 10) * 10,
    oculto: n < 15 ? 0 : Math.round(escalar(n, 15, 50, 0.15, 0.6) * 100) / 100,
    direcciones: n >= 30,
  };
}

/** Finura de una respuesta: 1 = en el instante exacto, 0 = en el borde del margen o fuera. */
export function finura(error: number, tolerancia: number): number {
  if (tolerancia <= 0) return 0;
  return limitar(1 - Math.abs(error) / tolerancia, 0, 1);
}

/** Peso del acierto: de 1 (en el borde del margen) a 1,5 (clavado). */
export function pesoDeError(error: number, tolerancia: number): number {
  return 1 + 0.5 * finura(error, tolerancia);
}

/** Texto del error con signo: «+34 ms tarde», «−20 ms antes». */
export function textoDeError(error: number): string {
  const ms = Math.round(Math.abs(error));
  if (ms === 0) return '¡Exacto!';
  return error > 0 ? `+${ms} ms tarde` : `−${ms} ms antes`;
}

export const milimetro: GameDefinition<ParamsMilimetro> = {
  id: 'milimetro',
  numero: 15,
  nombre: 'Al milímetro',
  categoria: 'velocidad',
  area: 'reflejos',
  lema: 'Toca justo cuando el punto cruce la línea.',
  descripcion:
    'Un punto avanza por una pista hacia una línea. Toca la pantalla (o pulsa Espacio) en el instante exacto en que la cruza. En niveles altos el punto se esconde antes de llegar y tendrás que calcular cuándo lo hace.',
  entrena:
    'Anticipación temporal: estimar cuándo va a ocurrir algo que se mueve y sincronizar tu respuesta con ello, también cuando dejas de verlo.',
  base: 'Tareas de anticipación de coincidencia y de estimación del tiempo hasta el contacto.',
  instrucciones: [
    'Sigue el punto con la mirada.',
    'Toca justo cuando cruce la línea: ni antes ni después.',
    'Si el punto se esconde, imagina que sigue a la misma velocidad.',
  ],
  controles: { tactil: 'Toca en cualquier sitio', teclado: 'Barra espaciadora' },
  duracion: 60,
  adaptacion: 'ensayo',
  pasoEscalera: 0.8,
  alAgotar: 'cortar',
  contrarreloj: { inicio: 30, premio: 3, castigo: 4 },
  ensayosZen: 15,
  niveles: nivelesMilimetro,
  columnas: [
    { titulo: 'Margen', valor: (p) => `± ${p.tolerancia} ms` },
    { titulo: 'Recorrido', valor: (p) => segundos(p.recorrido, 1) },
    { titulo: 'Tramo oculto', valor: (p) => (p.oculto === 0 ? 'A la vista' : `${porcentaje(p.oculto)} oculto`) },
    { titulo: 'Pista', valor: (p) => (p.direcciones ? 'Dirección variable' : 'Siempre igual') },
  ],
  metricas: [
    {
      clave: 'errorAbsoluto',
      titulo: 'Error medio',
      formato: milisegundos,
      ayuda: 'Cuánto te desvías, de media, del instante exacto del cruce.',
      menorEsMejor: true,
    },
    {
      clave: 'sesgo',
      titulo: 'Tendencia',
      formato: (v) => `${conSigno(v)} ms`,
      ayuda: 'Positivo: sueles llegar tarde. Negativo: sueles adelantarte.',
    },
  ],
  cargar: () => import('./juego'),
};
