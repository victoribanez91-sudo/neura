/**
 * Resultado de una partida: puntuación con contador, estrellas, récord con celebración y
 * los datos que importan (precisión, tiempo de respuesta, nivel), explicados sin exagerar.
 */
import { motion } from 'framer-motion';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { movimientoReducido, usarAjustes } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import type { RegistroPartida } from '../../datos/esquema';
import type { JuegoCualquiera } from '../../motor/tipos';
import { conSigno, entero, milisegundos, porcentaje } from '../../nucleo/formato';
import { NOMBRE_DIFICULTAD, NOMBRE_VARIANTE } from '../../nucleo/tipos';
import type { Comparacion } from '../../progreso/resultado';
import { Boton } from '../componentes/Boton';
import { Contador } from '../componentes/Contador';
import { Icono } from '../Icono';
import { Pictograma } from '../Pictograma';
import { colorArea } from '../pantallas/Juegos';

export interface PropsResultado {
  juego: JuegoCualquiera;
  registro: RegistroPartida;
  comparacion: Comparacion;
  /** Botón principal (por defecto «Otra vez»). */
  principal: { texto: string; accion(): void };
  /** Botón secundario (por defecto «Volver»). */
  secundario?: { texto: string; accion(): void };
  /** Contenido extra bajo los datos (p. ej. el progreso de la sesión). */
  children?: ReactNode;
}

function etiquetaModo(r: RegistroPartida): string {
  const modo =
    r.modo === 'fijo' && r.dificultad
      ? NOMBRE_DIFICULTAD[r.dificultad]
      : r.modo === 'nivel'
        ? `Nivel ${Math.round(r.nivel)}`
        : r.modo === 'evaluacion'
          ? 'Evaluación'
          : r.modo === 'reto'
            ? 'Reto'
            : r.modo === 'medidor'
              ? 'Medidor'
              : 'Adaptativo';
  return r.variante === 'normal' ? modo : `${modo} · ${NOMBRE_VARIANTE[r.variante]}`;
}

export function Resultado({ juego, registro: r, comparacion: c, principal, secundario, children }: PropsResultado) {
  const ajustes = usarAjustes();
  const reducido = movimientoReducido(ajustes);
  const conEstrellas = r.variante === 'normal' && (r.modo === 'nivel' || r.modo === 'fijo');
  const [estrellasVistas, setEstrellasVistas] = useState(0);
  const vacio = r.ensayos === 0;

  // Sonido: récord, o las estrellas una a una.
  useEffect(() => {
    const ids: number[] = [];
    if (c.superaMarca) ids.push(window.setTimeout(() => audio.efecto('record'), 650));
    if (conEstrellas) {
      for (let i = 0; i < r.estrellas; i++) {
        ids.push(
          window.setTimeout(
            () => {
              setEstrellasVistas(i + 1);
              audio.efecto('estrella', { indice: i });
            },
            700 + i * 330,
          ),
        );
      }
    }
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [c.superaMarca, conEstrellas, r.estrellas]);

  // Intro = botón principal.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent): void => {
      const destino = e.target as HTMLElement | null;
      if (e.key === 'Enter' && !e.repeat && !(destino && destino.tagName === 'BUTTON')) principal.accion();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  });

  const datos: Array<{ nombre: string; valor: ReactNode; nota?: string }> = [];
  if (!vacio) {
    datos.push({ nombre: 'Precisión', valor: porcentaje(r.precision), nota: `${r.aciertos} de ${r.ensayos}` });
    if (r.tr) datos.push({ nombre: 'Tiempo de respuesta', valor: milisegundos(r.tr.mediana), nota: 'mediana' });
    datos.push({ nombre: 'Racha más larga', valor: entero(r.rachaMax) });
    if (c.nivelAntes !== null && c.nivelDespues !== null) {
      datos.push({
        nombre: 'Nivel',
        valor: (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            {c.nivelAntes}
            <Icono
              nombre={c.nivelDespues > c.nivelAntes ? 'arriba' : c.nivelDespues < c.nivelAntes ? 'abajo' : 'menos'}
              tam={0.9}
              grosor={2.4}
              style={{
                color: c.nivelDespues > c.nivelAntes ? 'var(--ok)' : c.nivelDespues < c.nivelAntes ? 'var(--aviso)' : 'var(--tinta-3)',
              }}
            />
            {c.nivelDespues}
          </span>
        ),
        nota: c.nivelDespues > c.nivelAntes ? 'sube' : c.nivelDespues < c.nivelAntes ? 'baja' : 'se mantiene',
      });
    }
    if (c.indiceHabitual !== null && r.variante === 'normal') {
      datos.push({
        nombre: 'Índice',
        valor: entero(r.indice),
        nota: `${conSigno(r.indice - c.indiceHabitual)} sobre tu media`,
      });
    }
    for (const m of juego.metricas ?? []) {
      const v = r.extra?.[m.clave];
      if (typeof v === 'number') datos.push({ nombre: m.titulo, valor: m.formato(v) });
    }
  }

  return (
    <motion.div
      className="resultado"
      style={{ '--area': colorArea(juego.area) } as CSSProperties}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      {c.superaMarca && !reducido && <Confeti />}
      <motion.div
        className="resultado__caja"
        initial="oculto"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.07, delayChildren: 0.08 } } }}
      >
        <Aparece>
          <div className="resultado__juego">
            <span className="juego-icono" style={{ width: '2.4rem', height: '2.4rem', borderRadius: '0.7rem' }}>
              <Pictograma juego={juego.id} tam={1.6} />
            </span>
            <span>{juego.nombre}</span>
            <span className="pastilla">{etiquetaModo(r)}</span>
          </div>
        </Aparece>

        <Aparece>
          <div>
            <div className="resultado__puntos num">
              <Contador valor={r.puntuacion} desde={0} duracion={1100} />
            </div>
            <div className="resultado__etiqueta">Puntos</div>
          </div>
        </Aparece>

        {c.superaMarca && (
          <motion.div
            className="resultado__record"
            initial={{ scale: 0.4, opacity: 0, rotate: -6 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.7 }}
          >
            <Icono nombre="trofeo" tam={1.15} />
            Nuevo récord personal
            <span className="num" style={{ opacity: 0.7, fontWeight: 600 }}>
              (antes {entero(c.mejorAnterior)})
            </span>
          </motion.div>
        )}

        {conEstrellas && (
          <Aparece>
            <div className="resultado__estrellas" role="img" aria-label={`${r.estrellas} de 3 estrellas`}>
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className={i < estrellasVistas ? undefined : 'resultado__estrella--vacia'}
                  animate={i < estrellasVistas ? { scale: [1, 1.5, 1], rotate: [0, -14, 0] } : { scale: 1 }}
                  transition={{ duration: 0.45 }}
                >
                  <Icono nombre="estrella" tam={2.6} relleno={i < estrellasVistas} grosor={1.4} />
                </motion.span>
              ))}
            </div>
          </Aparece>
        )}

        {datos.length > 0 && (
          <Aparece>
            <div className="resultado__datos">
              {datos.map((d) => (
                <div key={d.nombre} className="resultado__dato">
                  <span className="dato__valor num">{d.valor}</span>
                  <span className="dato__nombre">{d.nombre}</span>
                  {d.nota && <span className="muy-tenue num" style={{ fontSize: '0.72rem' }}>{d.nota}</span>}
                </div>
              ))}
            </div>
          </Aparece>
        )}

        <Aparece>
          <p className="resultado__comentario">{c.comentario}</p>
        </Aparece>

        {children && <Aparece>{children}</Aparece>}

        <Aparece>
          <div className="resultado__acciones">
            {secundario && (
              <Boton tam="g" ancho onClick={secundario.accion}>
                {secundario.texto}
              </Boton>
            )}
            <Boton variante="area" tam="g" ancho atajo="Intro" autoFocus onClick={principal.accion}>
              {principal.texto}
            </Boton>
          </div>
        </Aparece>
      </motion.div>
    </motion.div>
  );
}

function Aparece({ children }: { children: ReactNode }) {
  return (
    <motion.div
      style={{ width: '100%', display: 'grid', justifyItems: 'center' }}
      variants={{ oculto: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0 } }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
    >
      {children}
    </motion.div>
  );
}

/** Lluvia de confeti para los récords (un lienzo 2D que se apaga solo). */
function Confeti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const lienzo = ref.current;
    const g = lienzo?.getContext('2d');
    if (!lienzo || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    lienzo.width = Math.round(w * dpr);
    lienzo.height = Math.round(h * dpr);
    g.scale(dpr, dpr);
    const colores = ['#fbbf24', '#ffe08a', '#8b9cff', '#5eead4', '#f472b6', '#ffffff'];
    const piezas = Array.from({ length: 110 }, () => {
      const angulo = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
      const v = (0.55 + Math.random() * 0.75) * Math.min(1500, h * 1.6);
      return {
        x: w / 2 + (Math.random() - 0.5) * w * 0.25,
        y: h * 0.62,
        vx: Math.cos(angulo) * v,
        vy: Math.sin(angulo) * v,
        giro: Math.random() * Math.PI,
        vg: (Math.random() - 0.5) * 12,
        tam: 5 + Math.random() * 7,
        color: colores[Math.floor(Math.random() * colores.length)]!,
      };
    });
    let raf = 0;
    let ultimo = performance.now();
    let inicio = ultimo;
    const paso = (ahora: number): void => {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      const vida = (ahora - inicio) / 1000;
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.max(0, Math.min(1, (3.2 - vida) / 0.8));
      for (const p of piezas) {
        p.vy += 1500 * dt;
        p.vx *= Math.exp(-1.1 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.giro += p.vg * dt;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.giro);
        g.fillStyle = p.color;
        g.fillRect(-p.tam / 2, -p.tam / 4, p.tam, p.tam / 2);
        g.restore();
      }
      if (vida < 3.2) raf = requestAnimationFrame(paso);
      else g.clearRect(0, 0, w, h);
    };
    const espera = window.setTimeout(() => {
      ultimo = performance.now();
      inicio = ultimo;
      raf = requestAnimationFrame(paso);
    }, 600);
    return () => {
      window.clearTimeout(espera);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <canvas ref={ref} className="confeti" style={{ width: '100%', height: '100%' }} aria-hidden="true" />;
}
