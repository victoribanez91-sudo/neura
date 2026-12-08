/**
 * Catálogo de juegos. Aquí solo se importan las definiciones (código ligero y puro); el
 * código de cada juego se descarga al jugar.
 */
import type { JuegoCualquiera } from '../motor/tipos';
import type { AreaId, CategoriaId } from '../nucleo/tipos';
import { anagramas } from './anagramas/definicion';
import { balanza } from './balanza/definicion';
import { cambio } from './cambio/definicion';
import { constelacion } from './constelacion/definicion';
import { diana } from './diana/definicion';
import { eco } from './eco/definicion';
import { enjambre } from './enjambre/definicion';
import { estimacion } from './estimacion/definicion';
import { flechas } from './flechas/definicion';
import { halcon } from './halcon/definicion';
import { igual } from './igual/definicion';
import { intruso } from './intruso/definicion';
import { lluvia } from './lluvia/definicion';
import { matrices } from './matrices/definicion';
import { milimetro } from './milimetro/definicion';
import { palabra } from './palabra/definicion';
import { pulso } from './pulso/definicion';
import { rayo } from './rayo/definicion';
import { regla } from './regla/definicion';
import { rotacion } from './rotacion/definicion';
import { rutas } from './rutas/definicion';
import { semaforo } from './semaforo/definicion';
import { tinta } from './tinta/definicion';
import { torre } from './torre/definicion';

/** Todos los juegos, por número de catálogo. */
export const JUEGOS: readonly JuegoCualquiera[] = (
  [
    constelacion,
    eco,
    pulso,
    cambio,
    rutas,
    flechas,
    enjambre,
    intruso,
    tinta,
    igual,
    semaforo,
    halcon,
    rayo,
    diana,
    milimetro,
    regla,
    rotacion,
    lluvia,
    balanza,
    torre,
    estimacion,
    matrices,
    anagramas,
    palabra,
  ] as JuegoCualquiera[]
).sort((a, b) => a.numero - b.numero);

const POR_ID = new Map<string, JuegoCualquiera>(JUEGOS.map((j) => [j.id, j]));

export function juegoPorId(id: string): JuegoCualquiera | undefined {
  return POR_ID.get(id);
}

export function juegosDeCategoria(categoria: CategoriaId): JuegoCualquiera[] {
  return JUEGOS.filter((j) => j.categoria === categoria);
}

export function juegosDeArea(area: AreaId): JuegoCualquiera[] {
  return JUEGOS.filter((j) => j.area === area);
}
