/**
 * Política de copias de seguridad (qué se conserva y qué se rota). Funciones puras para
 * poder probarlas sin tocar disco.
 *
 *  - PC (carpeta NeuraData): una copia por día jugado; se conservan las 30 últimas diarias
 *    y una por mes para siempre.
 *  - iPhone (IndexedDB): 10 copias diarias internas (más el aviso semanal para exportar).
 *  - "seguridad": copia automática que se hace justo antes de importar, restaurar o migrar.
 *  - "manual": la que crea el usuario desde Ajustes; no se rota sola.
 */
import type { Backend, EntradaCopia } from './backend';

export type TipoCopia = 'diaria' | 'mensual' | 'seguridad' | 'manual';

export interface InfoCopia extends EntradaCopia {
  tipo: TipoCopia;
  /** Texto para la lista ("Copia diaria", "Antes de importar"…). */
  etiqueta: string;
}

export interface PoliticaCopias {
  diarias: number;
  mensuales: boolean;
  seguridad: number;
}

export const POLITICA_COPIAS: Record<Backend['tipo'], PoliticaCopias> = {
  tauri: { diarias: 30, mensuales: true, seguridad: 10 },
  indexeddb: { diarias: 10, mensuales: false, seguridad: 3 },
  memoria: { diarias: 30, mensuales: true, seguridad: 10 },
};

export function idDiaria(dia: string): string {
  return `diaria-${dia}`;
}

export function idMensual(mes: string): string {
  return `mensual-${mes}`;
}

export function idSeguridad(ms: number, motivo: string): string {
  return `seguridad-${ms}-${motivo.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
}

export function idManual(ms: number): string {
  return `manual-${ms}`;
}

export function tipoDeCopia(id: string): TipoCopia {
  if (id.startsWith('diaria-')) return 'diaria';
  if (id.startsWith('mensual-')) return 'mensual';
  if (id.startsWith('seguridad-')) return 'seguridad';
  return 'manual';
}

const MOTIVOS: Record<string, string> = {
  'antes-de-importar': 'Antes de importar',
  'antes-de-restaurar': 'Antes de restaurar',
  'antes-de-migrar': 'Antes de actualizar el formato',
  'antes-de-borrar': 'Antes de borrar los datos',
};

export function describirCopia(e: EntradaCopia): InfoCopia {
  const tipo = tipoDeCopia(e.id);
  let etiqueta = 'Copia manual';
  if (tipo === 'diaria') etiqueta = 'Copia diaria';
  else if (tipo === 'mensual') etiqueta = 'Copia mensual';
  else if (tipo === 'seguridad') {
    const motivo = e.id.replace(/^seguridad-\d+-/, '');
    etiqueta = MOTIVOS[motivo] ?? 'Copia de seguridad';
  }
  return { ...e, tipo, etiqueta };
}

/**
 * Decide qué copias sobran según la política. Las diarias y las de seguridad se ordenan
 * por su clave (que lleva la fecha), no por la fecha de escritura del archivo, para que
 * copiar la carpeta a otro PC no altere el orden.
 */
export function copiasSobrantes(copias: readonly EntradaCopia[], politica: PoliticaCopias): string[] {
  const sobrantes: string[] = [];

  const diarias = copias
    .filter((c) => tipoDeCopia(c.id) === 'diaria')
    .map((c) => c.id)
    .sort()
    .reverse();
  sobrantes.push(...diarias.slice(politica.diarias));

  const seguridad = copias
    .filter((c) => tipoDeCopia(c.id) === 'seguridad')
    .map((c) => ({ id: c.id, ms: parseInt(c.id.split('-')[1] ?? '0', 10) || 0 }))
    .sort((a, b) => b.ms - a.ms)
    .map((c) => c.id);
  sobrantes.push(...seguridad.slice(politica.seguridad));

  if (!politica.mensuales) {
    for (const c of copias) if (tipoDeCopia(c.id) === 'mensual') sobrantes.push(c.id);
  }
  return sobrantes;
}
