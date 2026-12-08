/**
 * Áreas cognitivas y familias de juegos: nombre, color de identidad y descripción.
 * El color de cada área se usa con coherencia en toda la app (tarjetas, gráficas, juegos).
 */
import type { AreaId, CategoriaId } from './tipos';

export interface InfoArea {
  id: AreaId;
  nombre: string;
  /** Color de identidad en CSS (#rrggbb). */
  color: string;
  /** El mismo color como número (para PixiJS). */
  colorNum: number;
  /** Qué es, en una línea y sin promesas. */
  descripcion: string;
}

function area(id: AreaId, nombre: string, color: string, descripcion: string): InfoArea {
  return { id, nombre, color, colorNum: parseInt(color.slice(1), 16), descripcion };
}

export const AREAS: readonly AreaId[] = [
  'memoria',
  'atencion',
  'velocidad',
  'reflejos',
  'flexibilidad',
  'razonamiento',
  'calculo',
  'lenguaje',
];

export const INFO_AREA: Record<AreaId, InfoArea> = {
  memoria: area(
    'memoria',
    'Memoria',
    '#a78bfa',
    'Mantener y manipular información durante unos segundos: posiciones, secuencias y sonidos.',
  ),
  atencion: area(
    'atencion',
    'Atención',
    '#22d3ee',
    'Seleccionar lo relevante, ignorar lo que distrae y sostener el foco.',
  ),
  velocidad: area(
    'velocidad',
    'Velocidad',
    '#fbbf24',
    'Rapidez con la que percibes, comparas y decides sobre información sencilla.',
  ),
  reflejos: area(
    'reflejos',
    'Reflejos',
    '#ff6b57',
    'Tiempo de reacción, precisión del movimiento y capacidad de anticipar.',
  ),
  flexibilidad: area(
    'flexibilidad',
    'Flexibilidad',
    '#34d399',
    'Cambiar de regla o de punto de vista con el menor coste posible.',
  ),
  razonamiento: area(
    'razonamiento',
    'Razonamiento',
    '#60a5fa',
    'Encontrar patrones, deducir relaciones y planificar varios pasos.',
  ),
  calculo: area(
    'calculo',
    'Cálculo',
    '#a3e635',
    'Operar con números y estimar cantidades con soltura.',
  ),
  lenguaje: area(
    'lenguaje',
    'Lenguaje',
    '#f472b6',
    'Acceso al vocabulario, ortografía y precisión con las palabras.',
  ),
};

export interface InfoCategoria {
  id: CategoriaId;
  nombre: string;
  color: string;
  colorNum: number;
  areas: readonly AreaId[];
}

function categoria(id: CategoriaId, nombre: string, color: string, areas: readonly AreaId[]): InfoCategoria {
  return { id, nombre, color, colorNum: parseInt(color.slice(1), 16), areas };
}

export const CATEGORIAS: readonly CategoriaId[] = [
  'memoria',
  'atencion',
  'velocidad',
  'flexibilidad',
  'razonamiento',
  'lenguaje',
];

export const INFO_CATEGORIA: Record<CategoriaId, InfoCategoria> = {
  memoria: categoria('memoria', 'Memoria', '#a78bfa', ['memoria']),
  atencion: categoria('atencion', 'Atención', '#22d3ee', ['atencion']),
  velocidad: categoria('velocidad', 'Velocidad y reflejos', '#fbbf24', ['velocidad', 'reflejos']),
  flexibilidad: categoria('flexibilidad', 'Flexibilidad', '#34d399', ['flexibilidad']),
  razonamiento: categoria('razonamiento', 'Razonamiento y cálculo', '#60a5fa', ['razonamiento', 'calculo']),
  lenguaje: categoria('lenguaje', 'Lenguaje', '#f472b6', ['lenguaje']),
};
