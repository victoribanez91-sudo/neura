/**
 * Progreso derivado del diario de partidas.
 *
 * El progreso por juego (mejores marcas, estrellas, nivel adaptativo) se actualiza al
 * guardar cada partida, pero siempre se puede reconstruir entero a partir del diario. Eso
 * garantiza la coherencia después de un cierre a medias, una restauración o una fusión
 * entre dispositivos: el diario manda.
 */
import type { MejorMarca, ProgresoJuego, RegistroPartida } from './esquema';
import { progresoVacio } from './esquema';

function mejor(actual: MejorMarca | undefined, p: RegistroPartida): MejorMarca {
  if (
    !actual ||
    p.estrellas > actual.estrellas ||
    (p.estrellas === actual.estrellas && p.puntuacion > actual.puntuacion)
  ) {
    return {
      puntuacion: Math.max(p.puntuacion, actual?.puntuacion ?? 0),
      estrellas: p.estrellas,
      fecha: p.fecha,
    };
  }
  if (p.puntuacion > actual.puntuacion) return { ...actual, puntuacion: p.puntuacion };
  return actual;
}

/** Aplica una partida al progreso de su juego (idempotente respecto al orden de llegada). */
export function aplicarPartida(prog: ProgresoJuego, p: RegistroPartida): void {
  prog.partidas++;
  if (p.fecha > prog.ultimaVez) prog.ultimaVez = p.fecha;
  prog.tutorialVisto = true;

  // El nivel adaptativo lo fija la partida adaptativa (o de evaluación) más reciente.
  if (
    (p.modo === 'adaptativo' || p.modo === 'evaluacion') &&
    typeof p.nivelSiguiente === 'number' &&
    p.fecha >= prog.fechaNivel
  ) {
    prog.nivelAdaptativo = p.nivelSiguiente;
    prog.fechaNivel = p.fecha;
  }
  // El mejor nivel solo cuenta en la variante clásica (zen y contrarreloj cambian las condiciones).
  if ((p.modo === 'adaptativo' || p.modo === 'evaluacion') && p.variante === 'normal' && p.nivelFinal > prog.mejorNivel) {
    prog.mejorNivel = p.nivelFinal;
  }

  if (p.variante === 'contrarreloj') {
    if (p.puntuacion > prog.mejorContrarreloj) prog.mejorContrarreloj = p.puntuacion;
  } else if (p.variante === 'normal' && p.modo !== 'medidor') {
    if (p.puntuacion > prog.mejorPuntuacion) prog.mejorPuntuacion = p.puntuacion;
  }

  // Estrellas y marcas por nivel/dificultad: solo en la variante clásica.
  if (p.variante === 'normal') {
    if (p.modo === 'nivel') {
      const clave = String(p.nivel);
      prog.porNivel[clave] = mejor(prog.porNivel[clave], p);
    } else if (p.modo === 'fijo' && p.dificultad) {
      prog.porDificultad[p.dificultad] = mejor(prog.porDificultad[p.dificultad], p);
    }
  }
}

/**
 * Reconstruye el progreso de todos los juegos a partir del diario. Conserva del progreso
 * previo lo que no sale del diario: `tutorialVisto` y los niveles calibrados por una
 * evaluación que sean más recientes que la última partida.
 */
export function reconstruirProgreso(
  partidas: readonly RegistroPartida[],
  previo: Record<string, ProgresoJuego> = {},
): Record<string, ProgresoJuego> {
  const nuevo: Record<string, ProgresoJuego> = {};
  const ordenadas = partidas.slice().sort((a, b) => a.fecha - b.fecha);
  for (const p of ordenadas) {
    let prog = nuevo[p.juego];
    if (!prog) {
      prog = progresoVacio();
      nuevo[p.juego] = prog;
    }
    aplicarPartida(prog, p);
  }
  for (const id of Object.keys(previo)) {
    const antes = previo[id]!;
    let prog = nuevo[id];
    if (!prog) {
      prog = progresoVacio();
      nuevo[id] = prog;
    }
    if (antes.tutorialVisto) prog.tutorialVisto = true;
    if (antes.fechaNivel > prog.fechaNivel) {
      prog.nivelAdaptativo = antes.nivelAdaptativo;
      prog.fechaNivel = antes.fechaNivel;
    }
    if (antes.mejorNivel > prog.mejorNivel && prog.partidas === 0) prog.mejorNivel = antes.mejorNivel;
  }
  return nuevo;
}

/** ¿Tiene esto pinta de partida? (filtro defensivo al cargar e importar). */
export function esPartidaValida(x: unknown): x is RegistroPartida {
  if (typeof x !== 'object' || x === null) return false;
  const p = x as Partial<RegistroPartida>;
  return (
    typeof p.id === 'string' &&
    p.id.length > 0 &&
    typeof p.juego === 'string' &&
    typeof p.fecha === 'number' &&
    Number.isFinite(p.fecha) &&
    typeof p.puntuacion === 'number'
  );
}

/** Une listas de partidas sin duplicar (por id) y las deja ordenadas por fecha. */
export function unirPartidas(...listas: ReadonlyArray<readonly RegistroPartida[]>): RegistroPartida[] {
  const vistos = new Set<string>();
  const salida: RegistroPartida[] = [];
  for (const lista of listas) {
    for (const p of lista) {
      if (!esPartidaValida(p) || vistos.has(p.id)) continue;
      vistos.add(p.id);
      salida.push(p);
    }
  }
  salida.sort((a, b) => a.fecha - b.fecha);
  return salida;
}
