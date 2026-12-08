/**
 * Protocolo de la evaluación: orden fijo, textos de cada prueba, edad y la recomendación de
 * no repetirla antes de tres meses. Código puro.
 */
import { MS_DIA } from '../nucleo/fechas';
import { compararNN, compararReaccion, type Comparacion } from './baremos';
import type { EvaluacionNeuro, IdPrueba, ResultadoPrueba } from './tipos';

/** Días que se recomienda dejar pasar entre dos evaluaciones. */
export const DIAS_ENTRE_EVALUACIONES = 90;

export interface InfoPrueba {
  nombre: string;
  /** Qué explora, en pocas palabras. */
  mide: string;
  /** ¿Se compara con población de referencia? */
  conBaremo: boolean;
  instrucciones: string[];
}

export const PRUEBAS: Record<IdPrueba, InfoPrueba> = {
  digitosDirectos: {
    nombre: 'Dígitos directos',
    mide: 'Atención y memoria inmediata verbal',
    conBaremo: true,
    instrucciones: [
      'Vas a oír una serie de números, uno por segundo. Cuando termine, escríbelos en el mismo orden.',
      'Las series son cada vez más largas. Hay dos intentos de cada longitud y la prueba acaba cuando fallas los dos de una misma longitud.',
      'No se puede repetir una serie. Sube el volumen antes de empezar.',
    ],
  },
  digitosInversos: {
    nombre: 'Dígitos inversos',
    mide: 'Memoria de trabajo verbal',
    conBaremo: true,
    instrucciones: [
      'Ahora, cuando termine la serie, escribe los números en orden inverso: del último al primero.',
      'Por ejemplo, si oyes «tres, ocho», la respuesta es 8 3.',
    ],
  },
  corsiDirecto: {
    nombre: 'Cubos de Corsi, orden directo',
    mide: 'Memoria inmediata visoespacial',
    conBaremo: true,
    instrucciones: [
      'Se iluminarán varios cubos, uno por segundo. Cuando termine, pulsa los mismos cubos en el mismo orden.',
      'Dos intentos de cada longitud; la prueba acaba cuando fallas los dos de una misma longitud.',
    ],
  },
  corsiInverso: {
    nombre: 'Cubos de Corsi, orden inverso',
    mide: 'Memoria de trabajo visoespacial',
    conBaremo: true,
    instrucciones: ['Ahora pulsa los cubos en orden inverso: del último que se iluminó al primero.'],
  },
  letrasNumeros: {
    nombre: 'Letras y números',
    mide: 'Memoria de trabajo',
    conBaremo: true,
    instrucciones: [
      'Vas a oír números y letras mezclados. Cuando termine, escribe primero los números de menor a mayor y después las letras por orden alfabético.',
      'Por ejemplo, si oyes «ese, dos, a», la respuesta es 2 A S.',
      'Tres intentos de cada longitud; la prueba acaba cuando fallas los tres de una misma longitud.',
    ],
  },
  tmtA: {
    nombre: 'Trail Making Test, parte A',
    mide: 'Velocidad de rastreo visual y atención',
    conBaremo: true,
    instrucciones: [
      'Pulsa los círculos por orden: 1, 2, 3… hasta el 25, lo más rápido que puedas sin equivocarte.',
      'Si te equivocas, el círculo se marca en rojo: sigue desde el último correcto. El reloj no se para.',
      'Primero harás un ejemplo corto que no puntúa.',
    ],
  },
  tmtB: {
    nombre: 'Trail Making Test, parte B',
    mide: 'Flexibilidad y atención alternante',
    conBaremo: true,
    instrucciones: [
      'Ahora hay números y letras. Altérnalos por orden: 1, A, 2, B, 3, C… hasta el 13.',
      'Lo más rápido que puedas sin equivocarte. Primero, un ejemplo corto que no puntúa.',
    ],
  },
  reaccion: {
    nombre: 'Tiempo de reacción simple',
    mide: 'Velocidad de respuesta a un estímulo visual',
    conBaremo: true,
    instrucciones: [
      'Mira la cruz del centro. Cada vez que aparezca una diana, a un lado o al otro, pulsa la barra espaciadora (o el botón del ratón) lo antes posible.',
      'No pulses antes de verla. Son 20 ensayos de práctica y 100 de prueba: unos tres minutos.',
    ],
  },
  matrices: {
    nombre: 'Matrices',
    mide: 'Razonamiento abstracto',
    conBaremo: false,
    instrucciones: [
      'En cada cuadro falta la última figura. Descubre la regla que siguen filas y columnas y elige la figura que falta.',
      'Son 12 cuadros, de menos a más difíciles. No hay vuelta atrás.',
    ],
  },
  series: {
    nombre: 'Series lógicas',
    mide: 'Razonamiento numérico',
    conBaremo: false,
    instrucciones: ['Cada serie de números sigue una regla. Escribe el número que va a continuación.', 'Son 12 series, de menos a más difíciles.'],
  },
  rotacion: {
    nombre: 'Rotación mental 3D',
    mide: 'Razonamiento espacial',
    conBaremo: false,
    instrucciones: [
      'Verás dos figuras de cubos. Decide si son la misma figura girada o si una es el reflejo de la otra, que no se puede obtener girándola.',
      'Son 16 parejas. Responde con cuidado, pero sin entretenerte.',
    ],
  },
  verbal: {
    nombre: 'Razonamiento verbal',
    mide: 'Relaciones entre conceptos',
    conBaremo: false,
    instrucciones: ['Completa cada analogía: «A es a B como C es a…». Elige la palabra que guarda la misma relación.', 'Son 15 analogías, de menos a más difíciles.'],
  },
};

/** Edad en años cumplidos en una fecha, a partir de la fecha de nacimiento (AAAA-MM-DD). */
export function edadEn(nacimiento: string | null, fecha: number): number | null {
  if (!nacimiento || !/^\d{4}-\d{2}-\d{2}$/.test(nacimiento)) return null;
  const [a, m, d] = nacimiento.split('-').map(Number) as [number, number, number];
  const f = new Date(fecha);
  let edad = f.getFullYear() - a;
  if (f.getMonth() + 1 < m || (f.getMonth() + 1 === m && f.getDate() < d)) edad--;
  return edad >= 0 && edad < 130 ? edad : null;
}

export function ultimaEvaluacion(evaluaciones: readonly EvaluacionNeuro[]): EvaluacionNeuro | null {
  let ultima: EvaluacionNeuro | null = null;
  for (const e of evaluaciones) if (!ultima || e.fecha > ultima.fecha) ultima = e;
  return ultima;
}

/** Días que faltan para la fecha recomendada (0 si ya ha llegado o no hay evaluación previa). */
export function diasParaRepetir(evaluaciones: readonly EvaluacionNeuro[], ahora: number): number {
  const ultima = ultimaEvaluacion(evaluaciones);
  if (!ultima) return 0;
  return Math.max(0, DIAS_ENTRE_EVALUACIONES - Math.floor((ahora - ultima.fecha) / MS_DIA));
}

export interface LineaResultado {
  /** Qué puntuación es («Amplitud», «Total», «Tiempo»…). */
  etiqueta: string;
  valor: string;
  comparacion?: Comparacion;
  /** Valor numérico para comparar con evaluaciones anteriores (mayor = mejor si `mejorAlto`). */
  numero: number;
  mejorAlto: boolean;
  /** Dato secundario que acompaña a la puntuación («1 error»). */
  nota?: string;
  /** La puntuación principal de la prueba (la que va al gráfico). */
  principal?: boolean;
}

const coma = (n: number, d = 1): string => n.toFixed(d).replace('.', ',');

/**
 * Las puntuaciones de una prueba con su comparación, si la hay. La comparación se calcula
 * siempre al mostrarla (con la edad y los estudios de aquella evaluación): lo guardado son
 * solo las puntuaciones brutas.
 */
export function lineasDeResultado(id: IdPrueba, r: ResultadoPrueba, ev: EvaluacionNeuro): LineaResultado[] {
  const { edad, estudios } = ev;
  const sinVoz = (c: Comparacion): Comparacion =>
    r.tipo === 'span' && r.modalidad === 'visual'
      ? { disponible: false, motivo: 'Los estímulos se mostraron en pantalla (no había voz en español), y el baremo es de presentación oral.' }
      : c;
  if (r.tipo === 'span') {
    switch (id) {
      case 'digitosDirectos':
      case 'digitosInversos':
        return [{ etiqueta: 'Amplitud', valor: String(r.span), numero: r.span, mejorAlto: true, principal: true, comparacion: sinVoz(compararNN(id, r.span, edad, estudios)) }];
      case 'corsiDirecto':
        return [
          { etiqueta: 'Total de aciertos', valor: `${r.total} de 16`, numero: r.total, mejorAlto: true, principal: true, comparacion: compararNN('corsiDirectoTotal', r.total, edad, estudios) },
          { etiqueta: 'Amplitud', valor: String(r.span), numero: r.span, mejorAlto: true, comparacion: compararNN('corsiDirectoSpan', r.span, edad, estudios) },
        ];
      case 'corsiInverso':
        return [
          { etiqueta: 'Total de aciertos', valor: `${r.total} de 16`, numero: r.total, mejorAlto: true, principal: true, comparacion: compararNN('corsiInversoTotal', r.total, edad, estudios) },
          { etiqueta: 'Amplitud', valor: String(r.span), numero: r.span, mejorAlto: true, comparacion: compararNN('corsiInversoSpan', r.span, edad, estudios) },
        ];
      default:
        return [
          { etiqueta: 'Total de aciertos', valor: `${r.total} de 21`, numero: r.total, mejorAlto: true, principal: true, comparacion: sinVoz(compararNN('lnsTotal', r.total, edad, estudios)) },
          { etiqueta: 'Amplitud', valor: String(r.span), numero: r.span, mejorAlto: true, comparacion: sinVoz(compararNN('lnsSpan', r.span, edad, estudios)) },
        ];
    }
  }
  if (r.tipo === 'tmt') {
    return [
      {
        etiqueta: 'Tiempo',
        valor: `${coma(r.segundos)} s`,
        ...(r.errores ? { nota: `${r.errores} ${r.errores === 1 ? 'error' : 'errores'}` } : {}),
        numero: r.segundos,
        mejorAlto: false,
        principal: true,
        comparacion: compararNN(id === 'tmtA' ? 'tmtA' : 'tmtB', r.segundos, edad, estudios),
      },
    ];
  }
  if (r.tipo === 'reaccion') {
    const pocos = r.validos < 60;
    return [
      {
        etiqueta: 'Media',
        valor: `${Math.round(r.media)} ms`,
        numero: r.media,
        mejorAlto: false,
        principal: true,
        comparacion: pocos
          ? { disponible: false, motivo: 'Hubo demasiado pocas respuestas válidas para comparar.' }
          : !ev.calibracion.fiable
            ? { disponible: false, motivo: 'La pantalla iba irregular durante la calibración: el tiempo medido no es fiable.' }
            : compararReaccion(r.media, ev.calibracion.retardoEstimado, ev.calibracion.duda, edad),
      },
    ];
  }
  return [
    {
      etiqueta: 'Aciertos',
      valor: `${r.aciertos} de ${r.total}`,
      numero: r.aciertos,
      mejorAlto: true,
      principal: true,
    },
  ];
}
