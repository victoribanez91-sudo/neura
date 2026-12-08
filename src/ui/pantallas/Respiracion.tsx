/**
 * Respiración en caja 4-4-4-4 (inspira, mantén, espira, mantén) y pausa activa de 30 s.
 * Se usan sueltas o como pasos de la sesión diaria.
 */
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { anotarEnfoque } from '../../app/entrenamiento';
import { nav } from '../../app/navegacion';
import { neura } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import { Boton } from '../componentes/Boton';
import { Icono } from '../Icono';

const FASES = [
  { nombre: 'Inspira', efecto: 'inspira', escala: 1 },
  { nombre: 'Mantén', efecto: 'manten', escala: 1 },
  { nombre: 'Espira', efecto: 'espira', escala: 0.45 },
  { nombre: 'Mantén', efecto: 'manten', escala: 0.45 },
] as const;
const SEGUNDOS_FASE = 4;

export interface PropsRespiracion {
  /** Ciclos completos de 16 s (por defecto 4 ≈ un minuto). */
  ciclos?: number;
  /** Se llama al terminar o al saltarla. */
  alTerminar(completada: boolean): void;
}

export function Respiracion({ ciclos = 4, alTerminar }: PropsRespiracion) {
  const [empezada, setEmpezada] = useState(false);
  const [paso, setPaso] = useState(0);
  const [cuenta, setCuenta] = useState(SEGUNDOS_FASE);
  const total = ciclos * FASES.length;
  const inicio = useRef(0);
  const terminar = useRef(alTerminar);
  terminar.current = alTerminar;
  const pusoAmbiente = useRef(false);

  // Avance de fases: un temporizador por segundo, anclado al reloj real para no derivar.
  useEffect(() => {
    if (!empezada) return;
    inicio.current = performance.now();
    if (audio.ambiente === 'silencio') {
      audio.ponerAmbiente('flujo', 3);
      pusoAmbiente.current = true;
    }
    audio.efecto(FASES[0].efecto, { duracion: SEGUNDOS_FASE });
    let ultimoPaso = 0;
    const id = window.setInterval(() => {
      const t = (performance.now() - inicio.current) / 1000;
      const actual = Math.floor(t / SEGUNDOS_FASE);
      if (actual >= total) {
        window.clearInterval(id);
        audio.efecto('campana');
        anotarEnfoque(neura().almacen, 'respiracion', (total * SEGUNDOS_FASE) / 60, 'flujo', true);
        terminar.current(true);
        return;
      }
      if (actual !== ultimoPaso) {
        ultimoPaso = actual;
        setPaso(actual);
        audio.efecto(FASES[actual % FASES.length]!.efecto, { duracion: SEGUNDOS_FASE });
      }
      setCuenta(SEGUNDOS_FASE - Math.floor(t - actual * SEGUNDOS_FASE));
    }, 100);
    return () => {
      window.clearInterval(id);
      if (pusoAmbiente.current) audio.ponerAmbiente('silencio', 2);
    };
  }, [empezada, total]);

  const fase = FASES[paso % FASES.length]!;
  const ciclo = Math.floor(paso / FASES.length) + 1;

  return (
    <motion.div className="respiracion" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="respiracion__caja">
        <div className="respiracion__marco" aria-hidden="true">
          <motion.div
            className="respiracion__circulo"
            animate={{ scale: empezada ? fase.escala : 0.45 }}
            transition={{ duration: empezada ? SEGUNDOS_FASE : 0.6, ease: 'easeInOut' }}
          />
        </div>
        {empezada ? (
          <div className="respiracion__texto" role="status" aria-live="polite">
            <div className="respiracion__fase">{fase.nombre}</div>
            <div className="respiracion__cuenta num">{Math.max(1, cuenta)}</div>
            <div className="muy-tenue pequeno">
              Ciclo {ciclo} de {ciclos}
            </div>
          </div>
        ) : (
          <div className="respiracion__texto">
            <h1 style={{ fontSize: '1.7rem' }}>Un minuto de respiración</h1>
            <p className="tenue" style={{ maxWidth: '26rem' }}>
              Respiración en caja: inspira 4 segundos, mantén 4, espira 4 y mantén 4. Sigue el círculo y deja que el
              resto se aquiete.
            </p>
          </div>
        )}
        <div className="respiracion__acciones">
          {!empezada && (
            <Boton
              variante="primario"
              tam="g"
              icono="aire"
              autoFocus
              onClick={() => {
                void audio.desbloquear();
                setEmpezada(true);
              }}
            >
              Empezar
            </Boton>
          )}
          <Boton variante="fantasma" onClick={() => alTerminar(false)}>
            {empezada ? 'Terminar ya' : 'Ahora no'}
          </Boton>
        </div>
      </div>
    </motion.div>
  );
}

/** Pantalla suelta de respiración (desde Inicio o «Más»). */
export function PantallaRespiracion() {
  return <Respiracion alTerminar={() => nav.volver()} />;
}

const MOVIMIENTOS = [
  { texto: 'Gira el cuello despacio, a un lado y a otro', icono: 'reiniciar' },
  { texto: 'Sube los hombros, aguanta un momento y suéltalos', icono: 'arriba' },
  { texto: 'Mira a lo lejos y parpadea despacio', icono: 'ojo' },
] as const;

/** Pausa activa: 30 segundos para mover el cuerpo y descansar la vista. */
export function PausaActiva({ alTerminar }: { alTerminar(): void }) {
  const [resta, setResta] = useState(30);
  const terminar = useRef(alTerminar);
  terminar.current = alTerminar;

  useEffect(() => {
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const quedan = 30 - Math.floor((performance.now() - t0) / 1000);
      if (quedan <= 0) {
        window.clearInterval(id);
        audio.efecto('campana', { volumen: 0.6 });
        terminar.current();
      } else {
        setResta(quedan);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  const indice = Math.min(MOVIMIENTOS.length - 1, Math.floor((30 - resta) / 10));
  const movimiento = MOVIMIENTOS[indice]!;
  return (
    <motion.div className="respiracion" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="respiracion__caja">
        <div className="respiracion__texto" role="status" aria-live="polite">
          <div className="muy-tenue" style={{ fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', fontSize: '0.8rem' }}>
            Pausa activa
          </div>
          <motion.div key={indice} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'grid', gap: '1rem', justifyItems: 'center' }}>
            <Icono nombre={movimiento.icono} tam={3} grosor={1.4} style={{ color: 'var(--acento-2)' }} />
            <h1 style={{ fontSize: '1.6rem', maxWidth: '24rem' }}>{movimiento.texto}</h1>
          </motion.div>
          <div className="respiracion__cuenta num">{resta}</div>
        </div>
        <div className="respiracion__acciones">
          <Boton variante="fantasma" onClick={alTerminar}>
            Saltar
          </Boton>
        </div>
      </div>
    </motion.div>
  );
}
