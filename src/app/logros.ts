/**
 * Vigilante de logros: cuando cambian los datos de los que dependen (una partida, una
 * sesión, un bloque de enfoque, una copia importada…), recalcula las medidas, anota los
 * logros nuevos y lo cuenta con un aviso.
 */
import { audio } from '../audio/motor';
import type { Almacen } from '../datos/almacen';
import { logroPorId, logrosNuevos, medirLogros, type MedidasLogros } from '../progreso/logros';
import { avisar } from './avisos';
import { areaDeJuego } from './entrenamiento';

/** Cambia solo cuando cambia algo que puede desbloquear un logro (no con cada ajuste). */
function firma(almacen: Almacen): string {
  const e = almacen.estado;
  let completadas = 0;
  for (const s of e.sesiones) if (s.completada) completadas++;
  return [almacen.partidas.length, e.enfoque.length, e.evaluaciones.length, completadas, Object.keys(e.retos.completados).length].join('|');
}

export function medidasActuales(almacen: Almacen): MedidasLogros {
  return medirLogros(almacen.estado, almacen.partidas, areaDeJuego);
}

/** Empieza a vigilar. Devuelve la función que deja de hacerlo. */
export function vigilarLogros(almacen: Almacen): () => void {
  let ultima = '';
  let pendiente: ReturnType<typeof setTimeout> | null = null;
  let primera = true;

  const comprobar = (): void => {
    pendiente = null;
    if (almacen.soloLectura) return;
    const actual = firma(almacen);
    if (actual === ultima) return;
    ultima = actual;
    const nuevos = logrosNuevos(almacen.estado, medidasActuales(almacen));
    const alAbrir = primera;
    primera = false;
    if (nuevos.length === 0) return;

    const ahora = Date.now();
    almacen
      .actualizar((e) => {
        for (const id of nuevos) if (e.logros[id] === undefined) e.logros[id] = ahora;
      })
      .catch((error) => console.error('No se han podido guardar los logros', error));

    // Al abrir la app o tras importar una copia pueden salir varios de golpe: un solo aviso.
    if (nuevos.length <= 2) {
      for (const id of nuevos) avisar(`Logro conseguido: ${logroPorId(id)?.nombre ?? id}`, 'ok', 5000);
    } else {
      avisar(`${nuevos.length} logros nuevos`, 'ok', 5000);
    }
    if (!alAbrir) audio.efecto('logro');
  };

  const programar = (): void => {
    if (pendiente === null) pendiente = setTimeout(comprobar, 700);
  };
  programar();
  const dejar = almacen.suscribir(programar);
  return () => {
    dejar();
    if (pendiente !== null) clearTimeout(pendiente);
  };
}
