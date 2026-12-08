/**
 * Tipos compartidos entre el hilo principal y el hilo de audio (worklet): identificadores
 * de ambientes y los mensajes que se cruzan por los puertos.
 */
import type { PerfilMusica } from './tonalidad';
import type { Nota } from './worklet/sinte';

export const IDS_AMBIENTE = [
  'lluvia',
  'tormenta',
  'bosque',
  'rio',
  'olas',
  'viento',
  'chimenea',
  'cafeteria',
  'biblioteca',
  'espacio',
  'flujo',
  'marron',
  'rosa',
  'blanco',
] as const;

export type IdAmbiente = (typeof IDS_AMBIENTE)[number];

/** Lo que puede sonar en la capa de ambiente: un ambiente o nada. */
export type EleccionAmbiente = IdAmbiente | 'silencio';

export function esIdAmbiente(x: unknown): x is IdAmbiente {
  return typeof x === 'string' && (IDS_AMBIENTE as readonly string[]).includes(x);
}

export type MensajeAmbiente =
  | { tipo: 'cambiar'; ambiente: IdAmbiente | null; semilla: number; fundido: number }
  | { tipo: 'tonica'; nota: number };

export type MensajeMusica =
  | { tipo: 'perfil'; perfil: PerfilMusica }
  | { tipo: 'parametros'; intensidad: number; tension: number; bpm: number }
  | { tipo: 'tonica'; nota: number }
  | { tipo: 'final' }
  | { tipo: 'reiniciar' }
  | { tipo: 'color' };

/** Nota con un retardo (en segundos) respecto al instante de referencia del mensaje. */
export type NotaProgramada = Nota & { t?: number };

export type MensajeSinte =
  /** `cuando`: instante del reloj del AudioContext (s). 0 = ya. */
  | { tipo: 'notas'; notas: NotaProgramada[]; cuando: number }
  | { tipo: 'callar'; r: number };
