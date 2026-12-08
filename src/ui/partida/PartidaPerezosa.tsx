/**
 * Puerta de entrada a la pantalla de partida. `PantallaPartida` arrastra el motor de juego y
 * PixiJS (más de medio megabyte de código): no hace falta para pintar el inicio, así que va en
 * un paquete aparte que se descarga después.
 *
 * En cuanto la app queda en reposo se adelanta esa descarga, de modo que al pulsar «Jugar» lo
 * normal es que ya esté lista (en la PWA instalada y en el .exe sale de la copia local).
 */
import { Suspense, lazy } from 'react';
import type { PropsPartida } from './PantallaPartida';

const cargar = () => import('./PantallaPartida');
const Perezosa = lazy(() => cargar().then((m) => ({ default: m.PantallaPartida })));

if (typeof window !== 'undefined') {
  const adelantar = (): void => void cargar().catch(() => undefined);
  // Safari no tiene `requestIdleCallback`: allí se espera un par de segundos.
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(adelantar, { timeout: 4000 });
  else window.setTimeout(adelantar, 2500);
}

export function PantallaPartida(props: PropsPartida) {
  return (
    // Mientras llega el paquete se ve el mismo fondo oscuro del tablero: no hay salto.
    <Suspense fallback={<div className="partida" />}>
      <Perezosa {...props} />
    </Suspense>
  );
}
