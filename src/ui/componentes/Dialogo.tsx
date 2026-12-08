/**
 * Diálogo modal: fondo desenfocado, caja centrada, cierre con Escape. Úsalo dentro de un
 * `AnimatePresence` para que tenga animación de salida.
 */
import { motion } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';

export interface PropsDialogo {
  titulo: ReactNode;
  children?: ReactNode;
  /** Botones (de menos a más importante). */
  acciones: ReactNode;
  /** Se llama con Escape o al tocar fuera (si falta, el diálogo no se puede descartar así). */
  alCerrar?: () => void;
}

export function Dialogo({ titulo, children, acciones, alCerrar }: PropsDialogo) {
  useEffect(() => {
    if (!alCerrar) return;
    const alTeclear = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        alCerrar();
      }
    };
    window.addEventListener('keydown', alTeclear, true);
    return () => window.removeEventListener('keydown', alTeclear, true);
  }, [alCerrar]);

  return (
    <motion.div
      className="dialogo"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) alCerrar?.();
      }}
    >
      <motion.div
        className="dialogo__caja"
        role="dialog"
        aria-modal="true"
        initial={{ y: 24, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 12, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      >
        <h2 style={{ fontSize: '1.35rem' }}>{titulo}</h2>
        {children && <div className="tenue" style={{ display: 'grid', gap: '0.6rem' }}>{children}</div>}
        <div className="dialogo__acciones">{acciones}</div>
      </motion.div>
    </motion.div>
  );
}
