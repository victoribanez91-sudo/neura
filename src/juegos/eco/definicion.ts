/**
 * Juego 2 · Eco (memoria auditiva).
 *
 * Amplitud de memoria con sonidos: suena una serie de tonos, cada uno ligado a un pulsador, y
 * hay que repetirla en el mismo orden. Es el formato del clásico juego de luces y tonos, pero
 * aquí manda el oído: según se sube de nivel los pulsadores dejan de iluminarse y la serie
 * solo se puede retener escuchándola.
 *
 * Curva de dificultad (50 niveles):
 *  - la serie crece de 3 a 9 tonos;
 *  - hay más pulsadores entre los que elegir (4 → 8), es decir, tonos más parecidos entre sí;
 *  - el ritmo se acelera (0,70 s → 0,38 s por tono);
 *  - hasta el nivel 19 cada pulsador se ilumina al sonar; del 20 al 29 esa luz se va apagando
 *    y desde el 30 no hay ninguna pista visual: memoria puramente auditiva.
 */
import type { GameDefinition } from '../../motor/tipos';
import type { Azar } from '../../nucleo/azar';
import { escalar } from '../../nucleo/estadistica';
import { decimal, porcentaje, segundos } from '../../nucleo/formato';

export interface ParamsEco {
  /** Tonos de la serie. */
  longitud: number;
  /** Pulsadores (y tonos distintos) en juego. */
  pulsadores: number;
  /** Tiempo entre tono y tono (ms). */
  ritmo: number;
  /** Cuánto se ilumina el pulsador al sonar durante la escucha: 1 del todo, 0 nada. */
  luz: number;
}

export const MAX_PULSADORES = 8;

export function nivelesEco(n: number): ParamsEco {
  return {
    longitud: n < 5 ? 3 : n < 11 ? 4 : n < 18 ? 5 : n < 26 ? 6 : n < 34 ? 7 : n < 42 ? 8 : 9,
    pulsadores: n <= 12 ? 4 : n <= 22 ? 5 : n <= 32 ? 6 : n <= 41 ? 7 : MAX_PULSADORES,
    ritmo: Math.round(escalar(n, 1, 50, 700, 380) / 5) * 5,
    luz: n <= 19 ? 1 : n >= 30 ? 0 : Math.round(escalar(n, 19, 30, 1, 0) * 100) / 100,
  };
}

/**
 * Serie de pulsadores al azar. Nunca se repite el mismo dos veces seguidas: dos tonos
 * iguales pegados se oirían como uno solo más largo.
 */
export function generarSecuencia(azar: Azar, longitud: number, pulsadores: number): number[] {
  const serie: number[] = [];
  let previo = -1;
  for (let i = 0; i < longitud; i++) {
    let valor = azar.entero(0, pulsadores - 1);
    if (pulsadores > 1 && valor === previo) valor = (valor + azar.entero(1, pulsadores - 1)) % pulsadores;
    serie.push(valor);
    previo = valor;
  }
  return serie;
}

export const eco: GameDefinition<ParamsEco> = {
  id: 'eco',
  numero: 2,
  nombre: 'Eco',
  categoria: 'memoria',
  area: 'memoria',
  lema: 'Escucha la serie de tonos y repítela.',
  descripcion:
    'Suena una serie de tonos, cada uno en su pulsador. Cuando termine, repítela tocando los pulsadores en el mismo orden. En los niveles altos los pulsadores ya no se iluminan: solo cuenta el oído.',
  entrena:
    'Memoria de trabajo auditiva: retener durante unos segundos una serie de sonidos y el orden en que han sonado.',
  base: 'Tareas de amplitud de memoria auditiva (repetir series), con el formato del clásico juego de luces y tonos.',
  instrucciones: [
    'Escucha la serie: cada pulsador tiene siempre el mismo tono.',
    'Cuando sea tu turno, toca los pulsadores en ese mismo orden.',
    'Un acierto alarga la serie siguiente; un fallo la acorta.',
  ],
  controles: { tactil: 'Toca los pulsadores', teclado: 'Teclas 1 a 8' },
  duracion: 90,
  auditivo: true,
  adaptacion: 'ensayo',
  pasoEscalera: 1.5,
  alAgotar: 'terminar-ensayo',
  contrarreloj: { inicio: 40, premio: 8, castigo: 6 },
  ensayosZen: 10,
  aciertosTutorial: 2,
  niveles: nivelesEco,
  columnas: [
    { titulo: 'Serie', valor: (p) => `${p.longitud} tonos` },
    { titulo: 'Pulsadores', valor: (p) => `${p.pulsadores} pulsadores` },
    { titulo: 'Ritmo', valor: (p) => segundos(p.ritmo, 2) },
    {
      titulo: 'Luz',
      valor: (p) => (p.luz >= 1 ? 'Con luz' : p.luz <= 0 ? 'Solo sonido' : `Luz al ${porcentaje(p.luz)}`),
    },
  ],
  metricas: [
    {
      clave: 'amplitudMax',
      titulo: 'Amplitud máxima',
      formato: (v) => `${Math.round(v)} tonos`,
      ayuda: 'La serie más larga que has repetido sin fallar.',
    },
    { clave: 'amplitudMedia', titulo: 'Amplitud media', formato: (v) => decimal(v, 1) },
  ],
  cargar: () => import('./juego'),
};
