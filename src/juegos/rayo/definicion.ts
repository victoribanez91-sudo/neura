/**
 * Juego 13 · Rayo (reflejos).
 *
 * Tiempo de reacción simple: esperar una señal imprevisible y responder cuanto antes. Es la
 * medida más directa de la rapidez con la que se detecta un estímulo y se inicia un
 * movimiento, y la que usa el «medidor de reflejos» diario.
 *
 * Curva de dificultad (50 niveles):
 *  - el plazo para que la respuesta cuente baja de 900 ms a 250 ms;
 *  - la espera antes de la señal se hace más larga e imprevisible (hasta 5 s);
 *  - el rayo es cada vez más pequeño;
 *  - desde el nivel 11 aparecen señuelos (chispas grises o chasquidos) que hay que ignorar;
 *  - desde el 26, parte de las señales son sonoras (un trueno): hay que reaccionar a lo que
 *    llegue, luz o sonido;
 *  - desde el 41 el rayo cae en cualquier punto del tablero.
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsRayo {
  /** Plazo para responder (ms). */
  limite: number;
  /** Espera antes de la señal (ms). */
  esperaMin: number;
  esperaMax: number;
  /** Tamaño del rayo (unidades del tablero). */
  tam: number;
  /** Probabilidad de que un señuelo preceda a la señal. */
  senuelos: number;
  /** Proporción de señales sonoras. */
  sonoras: number;
  /** El rayo aparece en un punto al azar. */
  disperso: boolean;
}

export function nivelesRayo(n: number): ParamsRayo {
  const k = (n - 1) / 49;
  return {
    limite: Math.round((250 + 650 * Math.pow(1 - k, 1.5)) / 10) * 10,
    esperaMin: n < 11 ? 1500 : 1000,
    esperaMax: Math.round(escalar(n, 1, 50, 3000, 5000) / 100) * 100,
    tam: Math.round(escalar(n, 1, 50, 230, 90)),
    senuelos: n < 11 ? 0 : Math.round(escalar(n, 11, 50, 0.1, 0.45) * 100) / 100,
    sonoras: n < 26 ? 0 : Math.round(escalar(n, 26, 50, 0.25, 0.5) * 100) / 100,
    disperso: n >= 41,
  };
}

export const rayo: GameDefinition<ParamsRayo> = {
  id: 'rayo',
  numero: 13,
  nombre: 'Rayo',
  categoria: 'velocidad',
  area: 'reflejos',
  lema: 'Reacciona en cuanto caiga el rayo.',
  descripcion:
    'Espera con calma. En un momento imprevisible caerá un rayo: toca la pantalla (o pulsa Espacio) lo antes posible. Si te adelantas, no cuenta.',
  entrena:
    'Tiempo de reacción simple: la rapidez con la que detectas una señal y pones en marcha la respuesta. Es sensible al sueño, al cansancio y a la hora del día.',
  base: 'Tarea de tiempo de reacción simple con periodo de espera variable.',
  instrucciones: ['Espera sin tocar nada.', 'En cuanto veas el rayo, toca la pantalla.', 'Si tocas antes de tiempo, no cuenta.'],
  controles: { tactil: 'Toca en cualquier sitio', teclado: 'Barra espaciadora' },
  duracion: 60,
  adaptacion: 'ensayo',
  pasoEscalera: 0.8,
  alAgotar: 'cortar',
  contrarreloj: { inicio: 25, premio: 2.5, castigo: 4 },
  ensayosZen: 20,
  niveles: nivelesRayo,
  columnas: [
    { titulo: 'Plazo', valor: (p) => milisegundos(p.limite) },
    { titulo: 'Espera', valor: (p) => `${segundos(p.esperaMin, 0)}–${segundos(p.esperaMax, 0)}` },
    { titulo: 'Señuelos', valor: (p) => (p.senuelos === 0 ? 'Sin señuelos' : porcentaje(p.senuelos)) },
    { titulo: 'Sonoras', valor: (p) => (p.sonoras === 0 ? 'Solo luz' : `${porcentaje(p.sonoras)} sonoras`) },
  ],
  metricas: [
    { clave: 'trMejor', titulo: 'Tu reacción más rápida', formato: milisegundos, menorEsMejor: true },
    {
      clave: 'variabilidad',
      titulo: 'Variabilidad',
      formato: milisegundos,
      ayuda: 'Cuánto cambian tus tiempos de una vez a otra. Cuanto menor, más constante eres.',
      menorEsMejor: true,
    },
  ],
  cargar: () => import('./juego'),
};
