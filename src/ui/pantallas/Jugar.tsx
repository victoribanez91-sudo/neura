/**
 * Partida suelta: partida → resultado → otra vez. Guarda la partida al instante al terminar.
 */
import { AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { nav } from '../../app/navegacion';
import { neura } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import type { RegistroPartida } from '../../datos/esquema';
import { juegoPorId } from '../../juegos/catalogo';
import type { OpcionesPartida } from '../../motor/tipos';
import { compararResultado, type Comparacion } from '../../progreso/resultado';
import { PantallaPartida } from '../partida/PartidaPerezosa';
import { Resultado } from '../partida/Resultado';

interface Fin {
  registro: RegistroPartida;
  comparacion: Comparacion;
}

/**
 * Guarda una partida terminada y devuelve su comparación con el historial previo. Una
 * partida sin ninguna respuesta no se guarda. `guardar` permite guardarla de otra forma
 * (las sesiones la guardan junto con el avance del paso).
 */
export function guardarYComparar(registro: RegistroPartida, guardar?: (registro: RegistroPartida) => void): Comparacion {
  const { almacen } = neura();
  const previo = almacen.estado.juegos[registro.juego];
  // La comparación se hace con el progreso de ANTES de guardar.
  const copiaPrevia = previo ? structuredClone(previo) : undefined;
  const comparacion = compararResultado(registro, copiaPrevia, almacen.partidas);
  if (guardar) {
    guardar(registro);
  } else if (registro.ensayos > 0) {
    almacen.guardarPartida(registro).catch((e) => console.error('No se ha podido guardar la partida', e));
  }
  return comparacion;
}

export function Jugar({ id, opciones }: { id: string; opciones: OpcionesPartida }) {
  const juego = juegoPorId(id);
  const [ronda, setRonda] = useState(0);
  const [fin, setFin] = useState<Fin | null>(null);

  // Al salir del juego, el ambiente y la música se apagan con suavidad.
  useEffect(
    () => () => {
      audio.ponerAmbiente('silencio', 2.5);
      audio.ponerMusica('ninguna');
    },
    [],
  );

  useEffect(() => {
    if (!juego) nav.volver();
  }, [juego]);
  if (!juego) return null;

  return (
    <AnimatePresence mode="wait">
      {fin ? (
        <Resultado
          key={`resultado-${ronda}`}
          juego={juego}
          registro={fin.registro}
          comparacion={fin.comparacion}
          principal={{
            texto: 'Otra vez',
            accion: () => {
              setFin(null);
              setRonda((r) => r + 1);
            },
          }}
          secundario={{ texto: 'Volver', accion: () => nav.volver() }}
        />
      ) : (
        <PantallaPartida
          key={`partida-${ronda}`}
          definicion={juego}
          // Tras la primera ronda ya no se repite el tutorial.
          opciones={ronda === 0 ? opciones : { ...opciones, tutorial: 'no' }}
          alSalir={() => nav.volver()}
          alTerminar={(r) => setFin({ registro: r.registro, comparacion: guardarYComparar(r.registro) })}
        />
      )}
    </AnimatePresence>
  );
}
