/**
 * Lectura de una partida recién terminada frente al historial del jugador: ¿es récord?,
 * ¿ha subido de nivel?, ¿ha ganado estrellas? Código puro.
 */
import type { ProgresoJuego, RegistroPartida } from '../datos/esquema';
import { media } from '../nucleo/estadistica';

export interface Comparacion {
  /** Primera partida de este juego. */
  primeraVez: boolean;
  /** Supera la mejor puntuación anterior de su variante (clásico o contrarreloj). */
  esRecord: boolean;
  /**
   * Récord que merece celebrarse: había una marca anterior que batir. La primera partida del
   * juego, o la primera en contrarreloj, bate un cero: es récord, pero no se anuncia.
   */
  superaMarca: boolean;
  mejorAnterior: number;
  /** Nivel adaptativo (entero) antes y después; null si la partida no lo mueve. */
  nivelAntes: number | null;
  nivelDespues: number | null;
  /** Estrellas que ya tenía en ese nivel o dificultad. */
  estrellasAntes: number;
  /** Ha conseguido más estrellas que nunca en ese nivel o dificultad. */
  masEstrellas: boolean;
  /** Índice medio de sus últimas partidas clásicas de este juego (null si no hay). */
  indiceHabitual: number | null;
  /** Frase corta que interpreta el resultado, sin exagerar. */
  comentario: string;
}

/** Partidas que cuentan para medir el rendimiento (condiciones normales). */
export function cuentaParaIndice(p: RegistroPartida): boolean {
  return (
    p.variante === 'normal' &&
    p.ensayos > 0 &&
    (p.modo === 'adaptativo' || p.modo === 'evaluacion' || p.modo === 'fijo' || p.modo === 'nivel')
  );
}

function comentar(r: RegistroPartida, c: { superaMarca: boolean; masEstrellas: boolean }): string {
  if (r.ensayos === 0) return 'No ha habido respuestas en esta partida, así que no se guarda.';
  if (r.variante === 'zen') return 'Sesión sin reloj completada. El nivel guardado no cambia en zen.';
  if (c.superaMarca) {
    return r.variante === 'contrarreloj' ? 'Tu mejor contrarreloj hasta ahora en este juego.' : 'Tu mejor puntuación hasta ahora en este juego.';
  }
  if (c.masEstrellas && r.estrellas === 3) return 'Tres estrellas: precisión y rapidez a la vez.';
  if (r.variante === 'contrarreloj') return 'En contrarreloj cada acierto suma tiempo y cada fallo lo resta.';
  const adaptativo = r.modo === 'adaptativo' || r.modo === 'evaluacion';
  if (r.precision >= 0.93) {
    return adaptativo ? 'Muy por encima del 85 %: el nivel sube para que siga siendo un reto.' : 'Casi perfecto. Prueba un nivel más alto.';
  }
  if (r.precision >= 0.72) {
    return adaptativo
      ? 'Entre el 75 y el 85 % de aciertos: la zona en la que la tarea exige sin frustrar.'
      : 'Buen equilibrio entre precisión y dificultad.';
  }
  if (r.precision >= 0.55) {
    return adaptativo ? 'Hoy ha costado un poco más: el nivel se ajusta solo.' : 'Este nivel aún te exige. Con práctica irá saliendo.';
  }
  return adaptativo
    ? 'Partida difícil. La próxima empezará algo más abajo para que recuperes el ritmo.'
    : 'Demasiado exigente por ahora: prueba un nivel más bajo o el modo adaptativo.';
}

/**
 * Compara una partida con el progreso que había ANTES de guardarla y con las partidas
 * anteriores del mismo juego.
 */
export function compararResultado(
  r: RegistroPartida,
  previo: ProgresoJuego | undefined,
  anteriores: readonly RegistroPartida[],
): Comparacion {
  const primeraVez = !previo || previo.partidas === 0;
  const mejorAnterior = previo ? (r.variante === 'contrarreloj' ? previo.mejorContrarreloj : previo.mejorPuntuacion) : 0;
  const puntua = r.variante !== 'zen' && r.modo !== 'medidor';
  const esRecord = puntua && r.ensayos > 0 && r.puntuacion > mejorAnterior;
  const superaMarca = esRecord && mejorAnterior > 0;

  let estrellasAntes = 0;
  if (previo && r.variante === 'normal') {
    if (r.modo === 'nivel') estrellasAntes = previo.porNivel[String(r.nivel)]?.estrellas ?? 0;
    else if (r.modo === 'fijo' && r.dificultad) estrellasAntes = previo.porDificultad[r.dificultad]?.estrellas ?? 0;
  }
  const conEstrellas = r.variante === 'normal' && (r.modo === 'nivel' || r.modo === 'fijo');
  const masEstrellas = conEstrellas && r.estrellas > estrellasAntes;

  const mueveNivel = typeof r.nivelSiguiente === 'number';
  const nivelAntes = mueveNivel ? Math.round(r.nivel) : null;
  const nivelDespues = mueveNivel ? Math.round(r.nivelSiguiente!) : null;

  const indices = anteriores.filter((p) => p.juego === r.juego && cuentaParaIndice(p)).slice(-8).map((p) => p.indice);
  const indiceHabitual = indices.length >= 3 ? Math.round(media(indices)) : null;

  return {
    primeraVez,
    esRecord,
    superaMarca,
    mejorAnterior,
    nivelAntes,
    nivelDespues,
    estrellasAntes,
    masEstrellas,
    indiceHabitual,
    comentario: comentar(r, { superaMarca, masEstrellas }),
  };
}
