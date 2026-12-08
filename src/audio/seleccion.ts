/**
 * Qué ambiente y qué música suenan en cada juego: la elección del usuario para ese juego,
 * si la hay, y si no el sonido por defecto de su categoría (o el de los juegos de oído).
 */
import type { AjustesSonido } from '../datos/esquema';
import type { CategoriaId } from '../nucleo/tipos';
import { ORDEN_MUSICA, SONIDO_AUDITIVO, SONIDO_DE_CATEGORIA, type SonidoPorDefecto } from './catalogo';
import { esIdAmbiente, type EleccionAmbiente } from './tipos';
import type { PerfilMusica } from './tonalidad';

export interface JuegoConSonido {
  id: string;
  categoria: CategoriaId;
  auditivo?: boolean;
  sonido?: SonidoPorDefecto;
}

export interface SonidoElegido {
  ambiente: EleccionAmbiente;
  musica: PerfilMusica;
  /** Explicación de una línea cuando el sonido por defecto es deliberadamente escaso. */
  nota?: string;
  /** Verdadero si el usuario lo ha cambiado para este juego. */
  personalizado: boolean;
}

export function esEleccionAmbiente(x: unknown): x is EleccionAmbiente {
  return x === 'silencio' || esIdAmbiente(x);
}

export function esPerfilMusica(x: unknown): x is PerfilMusica {
  return typeof x === 'string' && (ORDEN_MUSICA as readonly string[]).includes(x);
}

/** Sonido por defecto de un juego (sin mirar los ajustes del usuario). */
export function sonidoPorDefecto(juego: JuegoConSonido): SonidoPorDefecto {
  if (juego.sonido) return juego.sonido;
  return juego.auditivo ? SONIDO_AUDITIVO : SONIDO_DE_CATEGORIA[juego.categoria];
}

export function sonidoDeJuego(juego: JuegoConSonido, ajustes: AjustesSonido): SonidoElegido {
  const base = sonidoPorDefecto(juego);
  const propio = ajustes.porJuego[juego.id];
  const ambiente = esEleccionAmbiente(propio?.ambiente) ? propio.ambiente : base.ambiente;
  const musica = esPerfilMusica(propio?.musica) ? propio.musica : base.musica;
  const personalizado = ambiente !== base.ambiente || musica !== base.musica;
  const elegido: SonidoElegido = { ambiente, musica, personalizado };
  if (!personalizado && base.nota) elegido.nota = base.nota;
  return elegido;
}
