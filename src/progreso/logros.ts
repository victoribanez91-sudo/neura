/**
 * Logros. Código puro: cada logro es una meta sobre una medida que se calcula del diario de
 * partidas y del estado, de modo que se pueden recalcular en cualquier momento (también
 * tras importar o restaurar una copia) y nunca se «pierden».
 *
 * Criterio: premian la constancia y el progreso propio, no la comparación con nadie, y no
 * hay ninguno que empuje a jugar de más en un día.
 */
import type { EstadoApp, RegistroPartida } from '../datos/esquema';
import { fechaDeClave, horaLocal } from '../nucleo/fechas';
import { entero, milisegundos, minutosTexto } from '../nucleo/formato';
import { actividadPorDia, calcularRacha, diaDePartida } from './actividad';
import { calcularIndices, type AreaDeJuego } from './indices';

export type GrupoLogro = 'constancia' | 'practica' | 'exploracion' | 'dominio' | 'enfoque';

export const NOMBRE_GRUPO_LOGRO: Record<GrupoLogro, string> = {
  constancia: 'Constancia',
  practica: 'Práctica',
  exploracion: 'Exploración',
  dominio: 'Dominio',
  enfoque: 'Enfoque y calma',
};

export const ORDEN_GRUPOS_LOGRO: readonly GrupoLogro[] = ['constancia', 'practica', 'exploracion', 'dominio', 'enfoque'];

/** Todo lo que miden los logros, calculado de una vez. */
export interface MedidasLogros {
  partidas: number;
  diasActivos: number;
  rachaMejor: number;
  minutosJuego: number;
  sesiones: number;
  evaluaciones: number;
  reevaluaciones: number;
  juegosDistintos: number;
  areasConDatos: number;
  /** Variantes distintas jugadas (clásico, zen, contrarreloj). */
  variantes: number;
  retos: number;
  /** Nivel más alto alcanzado en cualquier juego. */
  nivelMax: number;
  /** Juegos en los que se ha llegado al nivel 20. */
  juegosNivel20: number;
  /** Estrellas reunidas en el selector de niveles. */
  estrellas: number;
  /** 1 si hay alguna partida sin fallos (con al menos 12 ensayos). */
  partidaPerfecta: number;
  /** Racha de aciertos más larga dentro de una partida. */
  rachaAciertos: number;
  /** Mejor mediana de reacción simple en Rayo, en ms (0 si no hay datos). */
  reaccion: number;
  indiceGlobal: number;
  minutosEnfoque: number;
  /** Bloques de enfoque de 20 minutos o más. */
  bloquesEnfoque: number;
  respiraciones: number;
  /** Días en los que se ha entrenado antes de las ocho de la mañana. */
  diasMadrugador: number;
  /** Fines de semana con actividad el sábado y el domingo. */
  findesCompletos: number;
}

/** Ensayos mínimos para que una partida sin fallos cuente como «perfecta». */
const ENSAYOS_PERFECTA = 12;
/** Respuestas mínimas para que una mediana de reacción sea fiable. */
const RESPUESTAS_REACCION = 8;

export function medirLogros(
  estado: EstadoApp,
  partidas: readonly RegistroPartida[],
  areaDeJuego: AreaDeJuego,
  hoy?: string,
): MedidasLogros {
  const dias = actividadPorDia(partidas, estado.enfoque);
  const racha = calcularRacha(dias, hoy);
  const indices = calcularIndices(partidas, areaDeJuego);

  let segundos = 0;
  let perfecta = 0;
  let rachaAciertos = 0;
  let reaccion = 0;
  const juegos = new Set<string>();
  const variantes = new Set<string>();
  const madrugador = new Set<string>();
  for (const p of partidas) {
    segundos += p.duracion;
    if (p.ensayos > 0) juegos.add(p.juego);
    variantes.add(p.variante);
    if (p.ensayos >= ENSAYOS_PERFECTA && p.errores === 0 && p.variante !== 'zen') perfecta = 1;
    if (p.rachaMax > rachaAciertos) rachaAciertos = p.rachaMax;
    if (p.juego === 'rayo' && p.tr && p.tr.n >= RESPUESTAS_REACCION && p.variante !== 'zen') {
      if (reaccion === 0 || p.tr.mediana < reaccion) reaccion = p.tr.mediana;
    }
    if (horaLocal(p.fecha, p.desfase) < 8 && horaLocal(p.fecha, p.desfase) >= 5) madrugador.add(diaDePartida(p));
  }

  let nivelMax = 0;
  let juegosNivel20 = 0;
  let estrellas = 0;
  for (const prog of Object.values(estado.juegos)) {
    let nivel = Math.floor(prog.mejorNivel);
    for (const [clave, marca] of Object.entries(prog.porNivel)) {
      estrellas += marca.estrellas;
      // Superar un nivel fijo con dos estrellas o más también demuestra ese nivel.
      if (marca.estrellas >= 2) nivel = Math.max(nivel, parseInt(clave, 10) || 0);
    }
    if (nivel > nivelMax) nivelMax = nivel;
    if (nivel >= 20) juegosNivel20++;
  }

  let minutosEnfoque = 0;
  let bloquesEnfoque = 0;
  let respiraciones = 0;
  for (const s of estado.enfoque) {
    if (s.tipo === 'respiracion') {
      if (s.completada) respiraciones++;
      continue;
    }
    minutosEnfoque += s.minutos;
    if (s.minutos >= 20) bloquesEnfoque++;
  }

  // Fines de semana completos: sábado y domingo consecutivos con actividad.
  let findesCompletos = 0;
  for (const clave of dias.keys()) {
    const fecha = new Date(fechaDeClave(clave));
    if (fecha.getDay() !== 6) continue;
    const domingo = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 1);
    const claveDomingo = `${domingo.getFullYear()}-${String(domingo.getMonth() + 1).padStart(2, '0')}-${String(domingo.getDate()).padStart(2, '0')}`;
    if (dias.has(claveDomingo)) findesCompletos++;
  }

  return {
    partidas: partidas.length,
    diasActivos: dias.size,
    rachaMejor: racha.mejor,
    minutosJuego: Math.floor(segundos / 60),
    sesiones: estado.sesiones.filter((s) => s.completada && s.tipo === 'diaria').length,
    evaluaciones: estado.evaluaciones.length,
    reevaluaciones: estado.evaluaciones.filter((e) => e.tipo === 'reevaluacion').length,
    juegosDistintos: juegos.size,
    areasConDatos: indices.cobertura,
    variantes: variantes.size,
    retos: Object.keys(estado.retos.completados).length,
    nivelMax,
    juegosNivel20,
    estrellas,
    partidaPerfecta: perfecta,
    rachaAciertos,
    reaccion: Math.round(reaccion),
    indiceGlobal: indices.global ?? 0,
    minutosEnfoque: Math.floor(minutosEnfoque),
    bloquesEnfoque,
    respiraciones,
    diasMadrugador: madrugador.size,
    findesCompletos,
  };
}

export type IconoLogro =
  | 'fuego'
  | 'calendario'
  | 'jugar'
  | 'reloj'
  | 'check'
  | 'escalones'
  | 'juegos'
  | 'estadisticas'
  | 'trofeo'
  | 'estrella'
  | 'diana'
  | 'rayo'
  | 'tendencia'
  | 'enfoque'
  | 'aire'
  | 'sol'
  | 'reiniciar'
  | 'memoria';

export interface Logro {
  id: string;
  grupo: GrupoLogro;
  nombre: string;
  /** Qué hay que hacer, en una línea. */
  descripcion: string;
  icono: IconoLogro;
  medida: keyof MedidasLogros;
  meta: number;
  /** La medida mejora al bajar (tiempo de reacción). */
  menorEsMejor?: boolean;
  /** Cómo se escribe el valor de la medida (por defecto, entero). */
  formato?: (v: number) => string;
}

function serie(
  grupo: GrupoLogro,
  prefijo: string,
  icono: IconoLogro,
  medida: keyof MedidasLogros,
  niveles: ReadonlyArray<readonly [meta: number, nombre: string, descripcion: string]>,
  formato?: (v: number) => string,
): Logro[] {
  return niveles.map(([meta, nombre, descripcion]) => {
    const logro: Logro = { id: `${prefijo}-${meta}`, grupo, nombre, descripcion, icono, medida, meta };
    if (formato) logro.formato = formato;
    return logro;
  });
}

/** Catálogo de logros. Los identificadores son estables: se guardan en los datos del usuario. */
export const LOGROS: readonly Logro[] = [
  // ── Constancia ──
  ...serie('constancia', 'racha', 'fuego', 'rachaMejor', [
    [3, 'Tres seguidos', 'Entrena tres días seguidos.'],
    [7, 'Semana completa', 'Entrena siete días seguidos.'],
    [14, 'Dos semanas', 'Entrena catorce días seguidos.'],
    [30, 'Un mes sin faltar', 'Entrena treinta días seguidos.'],
    [100, 'Cien días seguidos', 'Entrena cien días seguidos.'],
  ]),
  ...serie('constancia', 'dias', 'calendario', 'diasActivos', [
    [10, 'Diez días', 'Entrena diez días en total.'],
    [50, 'Cincuenta días', 'Entrena cincuenta días en total.'],
    [150, 'Ciento cincuenta días', 'Entrena ciento cincuenta días en total.'],
    [365, 'Un año de días', 'Entrena 365 días en total.'],
  ]),
  ...serie('constancia', 'madrugador', 'sol', 'diasMadrugador', [[5, 'Antes de las ocho', 'Entrena antes de las ocho de la mañana cinco días.']]),
  ...serie('constancia', 'findes', 'calendario', 'findesCompletos', [[4, 'También en fin de semana', 'Entrena sábado y domingo cuatro fines de semana.']]),

  // ── Práctica ──
  ...serie('practica', 'partidas', 'jugar', 'partidas', [
    [1, 'Primer paso', 'Termina tu primera partida.'],
    [50, 'Cincuenta partidas', 'Juega cincuenta partidas.'],
    [250, 'Doscientas cincuenta', 'Juega 250 partidas.'],
    [1000, 'Mil partidas', 'Juega mil partidas.'],
  ]),
  ...serie('practica', 'sesiones', 'check', 'sesiones', [
    [1, 'Primera sesión', 'Completa un entrenamiento diario.'],
    [10, 'Diez sesiones', 'Completa diez entrenamientos diarios.'],
    [50, 'Cincuenta sesiones', 'Completa cincuenta entrenamientos diarios.'],
    [150, 'Ciento cincuenta sesiones', 'Completa 150 entrenamientos diarios.'],
  ]),
  ...serie(
    'practica',
    'minutos',
    'reloj',
    'minutosJuego',
    [
      [60, 'Una hora', 'Acumula una hora de juego.'],
      [600, 'Diez horas', 'Acumula diez horas de juego.'],
      [3000, 'Cincuenta horas', 'Acumula cincuenta horas de juego.'],
    ],
    minutosTexto,
  ),

  // ── Exploración ──
  ...serie('exploracion', 'evaluacion', 'estadisticas', 'evaluaciones', [[1, 'Punto de partida', 'Completa la evaluación inicial.']]),
  ...serie('exploracion', 'ciclo', 'reiniciar', 'reevaluaciones', [
    [1, 'Ciclo cerrado', 'Termina un ciclo de cuatro semanas y reevalúate.'],
    [6, 'Medio año de ciclos', 'Completa seis reevaluaciones.'],
  ]),
  ...serie('exploracion', 'juegos', 'juegos', 'juegosDistintos', [
    [6, 'Probando', 'Juega a seis juegos distintos.'],
    [12, 'Curiosidad', 'Juega a doce juegos distintos.'],
    [24, 'Catálogo completo', 'Juega a los veinticuatro juegos.'],
  ]),
  ...serie('exploracion', 'areas', 'memoria', 'areasConDatos', [[8, 'Ocho de ocho', 'Ten datos en las ocho áreas.']]),
  ...serie('exploracion', 'variantes', 'escalones', 'variantes', [[3, 'Tres maneras', 'Juega en clásico, zen y contrarreloj.']]),
  ...serie('exploracion', 'retos', 'trofeo', 'retos', [
    [1, 'Reto superado', 'Supera un reto semanal o de fin de semana.'],
    [10, 'Diez retos', 'Supera diez retos.'],
    [40, 'Cuarenta retos', 'Supera cuarenta retos.'],
  ]),

  // ── Dominio ──
  ...serie('dominio', 'nivel', 'escalones', 'nivelMax', [
    [10, 'Nivel 10', 'Llega al nivel 10 en cualquier juego.'],
    [20, 'Nivel 20', 'Llega al nivel 20 en cualquier juego.'],
    [30, 'Nivel 30', 'Llega al nivel 30 en cualquier juego.'],
    [40, 'Nivel 40', 'Llega al nivel 40 en cualquier juego.'],
    [50, 'Nivel 50', 'Llega al último nivel de un juego.'],
  ]),
  ...serie('dominio', 'amplitud', 'juegos', 'juegosNivel20', [
    [5, 'Cinco a nivel 20', 'Llega al nivel 20 en cinco juegos.'],
    [12, 'Doce a nivel 20', 'Llega al nivel 20 en doce juegos.'],
    [24, 'Todos a nivel 20', 'Llega al nivel 20 en los veinticuatro juegos.'],
  ]),
  ...serie('dominio', 'estrellas', 'estrella', 'estrellas', [
    [30, 'Treinta estrellas', 'Reúne treinta estrellas en el selector de niveles.'],
    [150, 'Ciento cincuenta estrellas', 'Reúne 150 estrellas en el selector de niveles.'],
    [600, 'Seiscientas estrellas', 'Reúne 600 estrellas en el selector de niveles.'],
  ]),
  ...serie('dominio', 'perfecta', 'diana', 'partidaPerfecta', [[1, 'Sin un fallo', 'Termina una partida de doce ensayos o más sin fallar.']]),
  ...serie('dominio', 'seguidos', 'fuego', 'rachaAciertos', [
    [20, 'Veinte seguidos', 'Encadena veinte aciertos en una partida.'],
    [40, 'Cuarenta seguidos', 'Encadena cuarenta aciertos en una partida.'],
  ]),
  {
    id: 'reaccion-250',
    grupo: 'dominio',
    nombre: 'Un cuarto de segundo',
    descripcion: 'Baja de 250 ms de mediana en una partida de Rayo.',
    icono: 'rayo',
    medida: 'reaccion',
    meta: 250,
    menorEsMejor: true,
    formato: milisegundos,
  },
  {
    id: 'reaccion-220',
    grupo: 'dominio',
    nombre: 'Reflejos afinados',
    descripcion: 'Baja de 220 ms de mediana en una partida de Rayo.',
    icono: 'rayo',
    medida: 'reaccion',
    meta: 220,
    menorEsMejor: true,
    formato: milisegundos,
  },
  ...serie('dominio', 'indice', 'tendencia', 'indiceGlobal', [
    [300, 'Índice 300', 'Alcanza un índice global de 300.'],
    [500, 'Índice 500', 'Alcanza un índice global de 500.'],
    [700, 'Índice 700', 'Alcanza un índice global de 700.'],
  ]),

  // ── Enfoque y calma ──
  ...serie('enfoque', 'bloques', 'enfoque', 'bloquesEnfoque', [
    [1, 'Primer bloque', 'Completa un bloque de enfoque de 20 minutos o más.'],
    [25, 'Veinticinco bloques', 'Completa veinticinco bloques de enfoque.'],
    [100, 'Cien bloques', 'Completa cien bloques de enfoque.'],
  ]),
  ...serie(
    'enfoque',
    'enfoque',
    'reloj',
    'minutosEnfoque',
    [
      [600, 'Diez horas de enfoque', 'Acumula diez horas en el modo Enfoque.'],
      [3000, 'Cincuenta horas de enfoque', 'Acumula cincuenta horas en el modo Enfoque.'],
    ],
    minutosTexto,
  ),
  ...serie('enfoque', 'respiracion', 'aire', 'respiraciones', [
    [10, 'Diez respiraciones', 'Completa diez ejercicios de respiración.'],
    [100, 'Cien respiraciones', 'Completa cien ejercicios de respiración.'],
  ]),
];

const POR_ID = new Map(LOGROS.map((l) => [l.id, l]));

export function logroPorId(id: string): Logro | undefined {
  return POR_ID.get(id);
}

/** ¿Está cumplida la meta de un logro con estas medidas? */
export function logroCumplido(logro: Logro, m: MedidasLogros): boolean {
  const v = m[logro.medida];
  return logro.menorEsMejor ? v > 0 && v <= logro.meta : v >= logro.meta;
}

/** Avance hacia un logro, de 0 a 1. */
export function avanceDeLogro(logro: Logro, m: MedidasLogros): number {
  const v = m[logro.medida];
  if (logro.menorEsMejor) {
    if (v <= 0) return 0;
    // De 500 ms (nada) a la meta (todo): solo orientativo.
    return Math.max(0, Math.min(1, (500 - v) / (500 - logro.meta)));
  }
  return Math.max(0, Math.min(1, v / logro.meta));
}

/** Texto del avance: «12 de 50», «262 ms (meta: 250 ms)». */
export function textoDeAvance(logro: Logro, m: MedidasLogros): string {
  const f = logro.formato ?? entero;
  const v = m[logro.medida];
  if (logro.menorEsMejor) return v > 0 ? `Tu mejor marca: ${f(v)}` : 'Aún sin marca';
  if (logro.meta === 1) return v >= 1 ? 'Conseguido' : 'Pendiente';
  return `${f(Math.min(v, logro.meta))} de ${f(logro.meta)}`;
}

/** Identificadores de los logros cumplidos que aún no están anotados en el estado. */
export function logrosNuevos(estado: EstadoApp, m: MedidasLogros): string[] {
  const nuevos: string[] = [];
  for (const l of LOGROS) {
    if (estado.logros[l.id] === undefined && logroCumplido(l, m)) nuevos.push(l.id);
  }
  return nuevos;
}

// ───────────────────────────── Récords ─────────────────────────────

export interface Records {
  /** Mejor puntuación en una partida clásica. */
  mejorPartida: { juego: string; puntuacion: number; fecha: number } | null;
  /** Mejor mediana de reacción simple (Rayo). */
  reaccion: { ms: number; fecha: number } | null;
  /** Racha de aciertos más larga en una partida. */
  rachaAciertos: { juego: string; racha: number; fecha: number } | null;
  /** Día con más minutos de actividad. */
  mejorDia: { dia: string; minutos: number } | null;
  /** Racha de días más larga. */
  rachaDias: number;
  /** Nivel más alto alcanzado y en qué juego. */
  nivel: { juego: string; nivel: number } | null;
}

export function calcularRecords(estado: EstadoApp, partidas: readonly RegistroPartida[], hoy?: string): Records {
  let mejorPartida: Records['mejorPartida'] = null;
  let reaccion: Records['reaccion'] = null;
  let rachaAciertos: Records['rachaAciertos'] = null;
  for (const p of partidas) {
    if (p.variante === 'normal' && p.modo !== 'medidor' && (!mejorPartida || p.puntuacion > mejorPartida.puntuacion)) {
      mejorPartida = { juego: p.juego, puntuacion: p.puntuacion, fecha: p.fecha };
    }
    if (p.juego === 'rayo' && p.tr && p.tr.n >= RESPUESTAS_REACCION && p.variante !== 'zen' && (!reaccion || p.tr.mediana < reaccion.ms)) {
      reaccion = { ms: Math.round(p.tr.mediana), fecha: p.fecha };
    }
    if (!rachaAciertos || p.rachaMax > rachaAciertos.racha) rachaAciertos = { juego: p.juego, racha: p.rachaMax, fecha: p.fecha };
  }
  if (mejorPartida && mejorPartida.puntuacion <= 0) mejorPartida = null;
  if (rachaAciertos && rachaAciertos.racha <= 0) rachaAciertos = null;

  const dias = actividadPorDia(partidas, estado.enfoque);
  let mejorDia: Records['mejorDia'] = null;
  for (const d of dias.values()) {
    const minutos = Math.round(d.segundos / 60 + d.minutosEnfoque);
    if (minutos > 0 && (!mejorDia || minutos > mejorDia.minutos)) mejorDia = { dia: d.dia, minutos };
  }

  let nivel: Records['nivel'] = null;
  for (const [juego, prog] of Object.entries(estado.juegos)) {
    const n = Math.floor(prog.mejorNivel);
    if (n > 0 && (!nivel || n > nivel.nivel)) nivel = { juego, nivel: n };
  }

  return { mejorPartida, reaccion, rachaAciertos, mejorDia, rachaDias: calcularRacha(dias, hoy).mejor, nivel };
}
