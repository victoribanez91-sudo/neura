/**
 * Piezas fijas de la app: fondo animado, barra de navegación y avisos flotantes.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, type CSSProperties } from 'react';
import { usarAvisos } from '../app/avisos';
import { nav, type Pestana } from '../app/navegacion';
import { neura, usarAjustes } from '../app/nucleo';
import { audio } from '../audio/motor';
import { alternarPantallaCompleta, hayPantallaCompleta } from '../plataforma/ventana';
import { Icono, Logo, type NombreIcono } from './Icono';

// ───────────────────────────── Fondo ─────────────────────────────

/** Manchas de luz que derivan despacio; respiran muy suavemente con el sonido. */
export function Fondo({ color }: { color?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let ultimo = '';
    const id = window.setInterval(() => {
      const el = ref.current;
      if (!el || document.visibilityState !== 'visible') return;
      const energia = (audio.estado === 'activo' ? audio.nivel() : 0).toFixed(2);
      if (energia !== ultimo) {
        ultimo = energia;
        el.style.setProperty('--energia', energia);
      }
    }, 140);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="fondo" ref={ref} aria-hidden="true" style={color ? ({ '--area': color } as CSSProperties) : undefined}>
      <div className="fondo__mancha fondo__mancha--a" />
      <div className="fondo__mancha fondo__mancha--b" />
      <div className="fondo__mancha fondo__mancha--c" />
    </div>
  );
}

// ───────────────────────────── Navegación ─────────────────────────────

const PESTANAS: ReadonlyArray<{ p: Pestana; nombre: string; icono: NombreIcono }> = [
  { p: 'inicio', nombre: 'Inicio', icono: 'inicio' },
  { p: 'juegos', nombre: 'Juegos', icono: 'juegos' },
  { p: 'estadisticas', nombre: 'Progreso', icono: 'estadisticas' },
  { p: 'enfoque', nombre: 'Enfoque', icono: 'enfoque' },
  { p: 'mas', nombre: 'Más', icono: 'ajustes' },
];

export function BarraNavegacion({ actual }: { actual: Pestana }) {
  const ajustes = usarAjustes();
  const silencio = ajustes.sonido.silencio;
  return (
    <nav className="nav" aria-label="Secciones">
      <div className="nav__logo">
        <Logo tam={2.5} />
      </div>
      {PESTANAS.map((t) => {
        const activa = t.p === actual;
        return (
          <button
            key={t.p}
            type="button"
            className="nav__boton"
            aria-current={activa ? 'page' : undefined}
            onClick={() => {
              void audio.desbloquear();
              audio.efecto('navegar');
              nav.irAPestana(t.p);
            }}
          >
            {activa && (
              <motion.span layoutId="nav-marca" className="nav__marca" transition={{ type: 'spring', stiffness: 460, damping: 36 }} />
            )}
            <Icono nombre={t.icono} tam={1.45} grosor={activa ? 2.1 : 1.75} />
            <span>{t.nombre}</span>
          </button>
        );
      })}
      <div className="nav__fin">
        <button
          type="button"
          className="pantalla__atras"
          style={{ margin: 0 }}
          aria-label={silencio ? 'Activar el sonido' : 'Silenciar'}
          aria-pressed={silencio}
          onClick={() => {
            void audio.desbloquear();
            void neura().almacen.cambiarAjustes((a) => {
              a.sonido.silencio = !a.sonido.silencio;
            });
          }}
        >
          <Icono nombre={silencio ? 'silencio' : 'sonido'} />
        </button>
        {hayPantallaCompleta() && (
          <button
            type="button"
            className="pantalla__atras"
            style={{ margin: 0 }}
            aria-label="Pantalla completa (F11)"
            title="Pantalla completa (F11)"
            onClick={() => void alternarPantallaCompleta()}
          >
            <Icono nombre="completa" />
          </button>
        )}
      </div>
    </nav>
  );
}

// ───────────────────────────── Avisos ─────────────────────────────

export function Tostadas() {
  const avisos = usarAvisos();
  return (
    <div className="tostadas" role="status" aria-live="polite">
      <AnimatePresence>
        {avisos.map((a) => (
          <motion.div
            key={a.id}
            layout
            className="tostada"
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            {a.tono === 'ok' && <Icono nombre="check" style={{ color: 'var(--ok)' }} />}
            {a.tono === 'mal' && <Icono nombre="aviso" style={{ color: 'var(--mal)' }} />}
            <span>{a.texto}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
