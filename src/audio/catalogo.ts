/**
 * Catálogo de sonido: nombres y descripciones de los ambientes y de los perfiles de música,
 * y el sonido por defecto de cada categoría de juegos.
 */
import type { CategoriaId } from '../nucleo/tipos';
import type { EleccionAmbiente, IdAmbiente } from './tipos';
import type { PerfilMusica } from './tonalidad';

export type GrupoAmbiente = 'naturaleza' | 'lugares' | 'tonal' | 'ruido';

export interface InfoAmbiente {
  id: IdAmbiente;
  nombre: string;
  descripcion: string;
  grupo: GrupoAmbiente;
}

export const AMBIENTES: Record<IdAmbiente, InfoAmbiente> = {
  lluvia: { id: 'lluvia', nombre: 'Lluvia suave', descripcion: 'Lluvia fina y constante, con gotas sueltas.', grupo: 'naturaleza' },
  tormenta: { id: 'tormenta', nombre: 'Tormenta lejana', descripcion: 'Lluvia densa y truenos a lo lejos.', grupo: 'naturaleza' },
  bosque: { id: 'bosque', nombre: 'Bosque con pájaros', descripcion: 'Brisa entre las hojas y cantos de aves.', grupo: 'naturaleza' },
  rio: { id: 'rio', nombre: 'Río', descripcion: 'Agua que corre entre piedras.', grupo: 'naturaleza' },
  olas: { id: 'olas', nombre: 'Olas', descripcion: 'El mar rompiendo despacio en la orilla.', grupo: 'naturaleza' },
  viento: { id: 'viento', nombre: 'Viento en la montaña', descripcion: 'Ráfagas lentas y un silbido lejano.', grupo: 'naturaleza' },
  chimenea: { id: 'chimenea', nombre: 'Chimenea', descripcion: 'Fuego que crepita.', grupo: 'lugares' },
  cafeteria: { id: 'cafeteria', nombre: 'Cafetería tranquila', descripcion: 'Murmullo de fondo, tazas y vapor.', grupo: 'lugares' },
  biblioteca: { id: 'biblioteca', nombre: 'Biblioteca', descripcion: 'Silencio habitado: páginas, pasos, un lápiz.', grupo: 'lugares' },
  espacio: { id: 'espacio', nombre: 'Estación espacial', descripcion: 'Zumbido cósmico grave y profundo.', grupo: 'tonal' },
  flujo: { id: 'flujo', nombre: 'Flujo profundo', descripcion: 'Colchón sonoro lento y cálido para concentrarse.', grupo: 'tonal' },
  marron: { id: 'marron', nombre: 'Ruido marrón', descripcion: 'Grave y envolvente; aísla sin cansar.', grupo: 'ruido' },
  rosa: { id: 'rosa', nombre: 'Ruido rosa', descripcion: 'Equilibrado, como una cascada lejana.', grupo: 'ruido' },
  blanco: { id: 'blanco', nombre: 'Ruido blanco', descripcion: 'Uniforme y brillante; tapa el ruido de fuera.', grupo: 'ruido' },
};

export const NOMBRE_GRUPO: Record<GrupoAmbiente, string> = {
  naturaleza: 'Naturaleza',
  lugares: 'Lugares',
  tonal: 'Sonido envolvente',
  ruido: 'Ruidos de color',
};

export const ORDEN_GRUPOS: readonly GrupoAmbiente[] = ['naturaleza', 'lugares', 'tonal', 'ruido'];

export function nombreAmbiente(id: EleccionAmbiente): string {
  return id === 'silencio' ? 'Silencio' : AMBIENTES[id].nombre;
}

export const NOMBRE_MUSICA: Record<PerfilMusica, string> = {
  ninguna: 'Sin música',
  pads: 'Acordes suaves',
  drone: 'Nota grave sostenida',
  pulso: 'Pulso electrónico',
  texturas: 'Texturas cambiantes',
  piano: 'Piano generativo',
};

export const DESCRIPCION_MUSICA: Record<PerfilMusica, string> = {
  ninguna: 'Solo el ambiente y los efectos.',
  pads: 'Acordes lentos y cálidos, sin melodía que distraiga.',
  drone: 'Un fondo casi inmóvil que ayuda a sostener la atención.',
  pulso: 'Ritmo que acelera y gana capas con tu racha y la dificultad.',
  texturas: 'Timbres que cambian de color poco a poco.',
  piano: 'Frases de piano que no se repiten nunca.',
};

export const ORDEN_MUSICA: readonly PerfilMusica[] = ['ninguna', 'pads', 'drone', 'pulso', 'texturas', 'piano'];

export interface SonidoPorDefecto {
  ambiente: EleccionAmbiente;
  musica: PerfilMusica;
  /** Explicación de una línea cuando el sonido es deliberadamente escaso. */
  nota?: string;
}

/** Sonido por defecto de cada categoría (el usuario puede cambiarlo por juego). */
export const SONIDO_DE_CATEGORIA: Record<CategoriaId, SonidoPorDefecto> = {
  memoria: { ambiente: 'silencio', musica: 'pads' },
  atencion: { ambiente: 'marron', musica: 'drone' },
  velocidad: { ambiente: 'silencio', musica: 'pulso' },
  flexibilidad: { ambiente: 'silencio', musica: 'texturas' },
  razonamiento: { ambiente: 'silencio', musica: 'piano' },
  lenguaje: {
    ambiente: 'biblioteca',
    musica: 'ninguna',
    nota: 'Sonido muy suave: con palabras conviene oír tu voz interior.',
  },
};

/** Sonido de los juegos auditivos: nada que tape los estímulos. */
export const SONIDO_AUDITIVO: SonidoPorDefecto = {
  ambiente: 'silencio',
  musica: 'ninguna',
  nota: 'Juego de oído: sin música ni ambiente para que distingas bien los sonidos.',
};
