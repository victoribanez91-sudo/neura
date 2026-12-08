/**
 * Juego 11 · Semáforo (velocidad con control inhibitorio).
 *
 * Tarea «go/no-go»: llegan señales una tras otra, casi todas de PASO (círculo verde: toca
 * cuanto antes) y unas pocas de ALTO (otra forma: no toques). Como casi siempre toca
 * responder, la mano «se lanza sola», y lo difícil es frenarla a tiempo en las de alto.
 *
 * Curva de dificultad (50 niveles):
 *  - las señales llegan cada vez más seguidas (1,5 s → 0,7 s) y hay menos tiempo para
 *    responder (900 ms → 380 ms);
 *  - desde el nivel 15 aparecen en cualquier punto del tablero;
 *  - desde el 25 la señal de alto se parece cada vez más a la de paso: primero pierde el
 *    rojo (hexágono verde) y, desde el 35, es un círculo verde con un hueco en el centro que
 *    se va cerrando;
 *  - desde el 30 hay algo más de señales de alto (20 % → 25 %);
 *  - desde el 38, parte de las señales de alto empiezan como paso y cambian a alto un
 *    instante después (tarea de señal de stop): hay que frenar una respuesta ya lanzada.
 *
 * Decisión de diseño: no hay tramos de «regla invertida». Cambiar de regla es otra
 * capacidad (la ejercita «Cambio de regla») y con la regla invertida la respuesta frecuente
 * pasa a ser no tocar, que ya no mide inhibición. La señal de alto tardía mantiene la misma
 * regla de siempre y exige más control, que es de lo que va este juego.
 */
import type { GameDefinition } from '../../motor/tipos';
import { escalar } from '../../nucleo/estadistica';
import { milisegundos, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsSemaforo {
  /** Proporción de señales de paso. */
  paso: number;
  /** Tiempo entre el comienzo de una señal y el de la siguiente (ms). */
  intervalo: number;
  /** Tiempo que dura la señal y que hay para responder (ms). */
  ventana: number;
  /** La señal aparece en un punto distinto cada vez. */
  disperso: boolean;
  /** Parecido de la señal de alto con la de paso (0 = roja y con otra forma; 1 = casi igual). */
  parecido: number;
  /** De las señales de alto, proporción que empieza como paso y cambia después. */
  tardias: number;
  /** Cuánto tarda en cambiar una señal de alto tardía (ms). */
  retardo: number;
}

export function nivelesSemaforo(n: number): ParamsSemaforo {
  const k = (n - 1) / 49;
  return {
    paso: n < 30 ? 0.8 : 0.75,
    intervalo: Math.round((700 + 800 * Math.pow(1 - k, 1.3)) / 10) * 10,
    ventana: Math.round((380 + 520 * Math.pow(1 - k, 1.4)) / 10) * 10,
    disperso: n >= 15,
    parecido: n < 25 ? 0 : Math.round(escalar(n, 25, 50, 0.2, 1) * 100) / 100,
    tardias: n < 38 ? 0 : Math.round(escalar(n, 38, 50, 0.15, 0.5) * 100) / 100,
    retardo: n < 38 ? 0 : Math.round(escalar(n, 38, 50, 80, 200) / 10) * 10,
  };
}

/** Aspecto de la señal de alto según el parecido. */
export type AspectoAlto = 'hexagono-rojo' | 'hexagono-verde' | 'hueco';

export function aspectoAlto(parecido: number): AspectoAlto {
  if (parecido <= 0) return 'hexagono-rojo';
  return parecido < 0.5 ? 'hexagono-verde' : 'hueco';
}

/** Radio del hueco central (fracción del radio de la señal) cuando el alto es un círculo con hueco. */
export function huecoAlto(parecido: number): number {
  const t = Math.min(1, Math.max(0, (parecido - 0.5) / 0.5));
  return 0.55 - 0.35 * t;
}

export const semaforo: GameDefinition<ParamsSemaforo> = {
  id: 'semaforo',
  numero: 11,
  nombre: 'Semáforo',
  categoria: 'velocidad',
  area: 'velocidad',
  otrasAreas: ['atencion'],
  lema: 'Toca si es de paso. Frena si es de alto.',
  descripcion:
    'Las señales llegan una tras otra. Si es de paso (círculo verde), toca lo antes posible. Si es de alto (otra forma), no toques. Casi todas son de paso: lo difícil es frenar a tiempo.',
  entrena:
    'Velocidad de respuesta con control inhibitorio: reaccionar rápido sin dejarse llevar cuando toca parar.',
  base: 'Tarea go/no-go y, en los niveles altos, tarea de señal de stop (Logan y Cowan, 1984).',
  instrucciones: [
    'Círculo verde: toca enseguida.',
    'Señal de alto (otra forma): no toques.',
    'Ve rápido, pero sin lanzarte: las de alto llegan cuando menos lo esperas.',
  ],
  controles: { tactil: 'Toca en cualquier sitio', teclado: 'Barra espaciadora' },
  duracion: 60,
  adaptacion: 'ensayo',
  alAgotar: 'cortar',
  contrarreloj: { inicio: 25, premio: 0.5, castigo: 3 },
  ensayosZen: 40,
  niveles: nivelesSemaforo,
  columnas: [
    { titulo: 'Ritmo', valor: (p) => `cada ${segundos(p.intervalo, 2)}` },
    { titulo: 'Plazo', valor: (p) => milisegundos(p.ventana) },
    {
      titulo: 'Señal de alto',
      valor: (p) => {
        const aspecto = aspectoAlto(p.parecido);
        const texto =
          aspecto === 'hexagono-rojo' ? 'Alto en rojo' : aspecto === 'hexagono-verde' ? 'Alto en verde' : 'Alto casi igual';
        return p.tardias === 0 ? texto : `${texto}, ${porcentaje(p.tardias)} tardíos`;
      },
    },
    { titulo: 'Posición', valor: (p) => (p.disperso ? 'Posición variable' : 'En el centro') },
  ],
  metricas: [
    {
      clave: 'falsasAlarmas',
      titulo: 'Toques en alto',
      formato: porcentaje,
      ayuda: 'De las señales de alto, en cuántas se te escapó el toque. Cuanto menor, mejor frenas.',
      menorEsMejor: true,
    },
    { clave: 'trPaso', titulo: 'Tiempo en las de paso', formato: milisegundos, menorEsMejor: true },
  ],
  cargar: () => import('./juego'),
};
