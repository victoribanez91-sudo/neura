/**
 * Pantalla de partida: monta el motor sobre un lienzo a pantalla completa y pone alrededor
 * lo que es interfaz (marcador, tutorial, cuenta atrás, pausa). El tablero en sí lo dibuja
 * el motor en el lienzo.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { nav } from '../../app/navegacion';
import { VERSION_APP, esTactil, movimientoReducido, neura, usarAjustes } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import { sonidoDeJuego } from '../../audio/seleccion';
import { progresoVacio } from '../../datos/esquema';
import { Partida } from '../../motor/partida';
import type { JuegoCualquiera, OpcionesPartida, ResultadoPartida } from '../../motor/tipos';
import type { EstadoVista } from '../../motor/vista';
import { INFO_AREA, INFO_CATEGORIA } from '../../nucleo/areas';
import { reloj } from '../../nucleo/fechas';
import { decimal } from '../../nucleo/formato';
import { Boton } from '../componentes/Boton';
import { Contador } from '../componentes/Contador';
import { Deslizador } from '../componentes/Controles';
import { Icono } from '../Icono';

export interface PropsPartida {
  definicion: JuegoCualquiera;
  opciones: OpcionesPartida;
  alTerminar(r: ResultadoPartida): void;
  alSalir(): void;
}

const MUELLE = { type: 'spring', stiffness: 380, damping: 30 } as const;

export function PantallaPartida({ definicion, opciones, alTerminar, alSalir }: PropsPartida) {
  const contenedor = useRef<HTMLDivElement>(null);
  const tablero = useRef<HTMLDivElement>(null);
  const retorno = useRef({ alTerminar, alSalir });
  retorno.current = { alTerminar, alSalir };

  // La partida se crea una sola vez por montaje (para otra partida se remonta con `key`).
  const [partida] = useState(() => {
    const { almacen, entorno } = neura();
    const estado = almacen.estado;
    return new Partida<unknown>({
      definicion,
      opciones,
      ajustes: estado.ajustes,
      progreso: estado.juegos[definicion.id],
      dispositivo: entorno.dispositivo,
      version: VERSION_APP,
      movimientoReducido: movimientoReducido(estado.ajustes),
      tactil: esTactil(),
      alTerminar: (r) => retorno.current.alTerminar(r),
      alSalir: () => retorno.current.alSalir(),
      alVerTutorial: () => {
        void almacen.actualizar((e) => {
          const j = e.juegos[definicion.id] ?? progresoVacio();
          j.tutorialVisto = true;
          e.juegos[definicion.id] = j;
        });
      },
    });
  });

  useEffect(() => {
    void partida.iniciar(contenedor.current!, tablero.current!);
    // Solo en desarrollo: deja la partida a mano para las pruebas automáticas del navegador.
    if (import.meta.env.DEV) (window as unknown as { __partida?: unknown }).__partida = partida;
    // El «atrás» del sistema pausa la partida en vez de sacarte de ella (desde la pausa sí sale).
    nav.guardia = () => {
      const fase = partida.vista.estado.fase;
      if (fase === 'jugando' || fase === 'cuenta' || fase === 'practica') {
        partida.pausar();
        return true;
      }
      return false;
    };
    return () => {
      nav.guardia = null;
      partida.destruir();
    };
  }, [partida]);

  const v = useSyncExternalStore(partida.vista.suscribir, partida.vista.leer);
  const area = INFO_AREA[definicion.area as keyof typeof INFO_AREA];
  const enJuego = v.fase === 'jugando' || v.fase === 'cuenta' || v.fase === 'pausa' || v.fase === 'final';

  return (
    <div className="partida" ref={contenedor} style={{ '--area': area.color } as CSSProperties}>
      <Marcador partida={partida} v={v} mostrarDatos={enJuego && v.practica === null} alSalir={alSalir} />
      <div className="partida__tablero" ref={tablero}>
        <AnimatePresence>
          {v.practica && v.fase === 'practica' && (
            <motion.div
              key="practica"
              className="cartel cartel--practica"
              initial={{ opacity: 0, y: -12, x: '-50%' }}
              animate={{ opacity: 1, y: 0, x: '-50%' }}
              exit={{ opacity: 0, y: -12, x: '-50%' }}
              transition={MUELLE}
            >
              <span>Práctica</span>
              <span className="cartel__puntos" aria-label={`${v.practica.hechos} de ${v.practica.total}`}>
                {Array.from({ length: v.practica.total }, (_, i) => (
                  <span key={i} className="cartel__punto" data-hecho={i < v.practica!.hechos ? 'si' : 'no'} />
                ))}
              </span>
              <button type="button" className="cartel__saltar" onClick={() => partida.saltarTutorial()}>
                Saltar
              </button>
            </motion.div>
          )}
          {v.indicacion && v.fase !== 'practica' && (
            <motion.div
              key={'ind-' + v.indicacion}
              className="cartel"
              initial={{ opacity: 0, y: -12, x: '-50%' }}
              animate={{ opacity: 1, y: 0, x: '-50%' }}
              exit={{ opacity: 0, y: -12, x: '-50%' }}
              transition={MUELLE}
            >
              {v.indicacion}
            </motion.div>
          )}
        </AnimatePresence>
        <AvisoPasajero v={v} />
      </div>

      <AnimatePresence>
        {v.fase === 'cargando' && (
          <motion.div key="carga" className="capa capa--paso" exit={{ opacity: 0 }}>
            <p style={{ color: 'var(--tinta-3)' }}>Preparando…</p>
          </motion.div>
        )}
        {v.fase === 'instrucciones' && (
          <Instrucciones key="instrucciones" definicion={definicion} partida={partida} />
        )}
        {v.cuenta !== null && v.fase !== 'pausa' && (
          <Cuenta key="cuenta" numero={v.cuenta} recordatorio={v.fase === 'cuenta' ? definicion.lema : null} />
        )}
        {v.fase === 'pausa' && <Pausa key="pausa" partida={partida} v={v} alSalir={alSalir} />}
        {v.fase === 'final' && v.mensajeFinal && (
          <motion.div
            key="final"
            className="capa capa--paso"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={MUELLE}
          >
            <div className="final">{v.mensajeFinal}</div>
          </motion.div>
        )}
        {v.fase === 'error' && (
          <motion.div key="error" className="capa capa--velo" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="ficha" role="alert">
              <h2 className="ficha__titulo">Algo ha fallado</h2>
              <p className="ficha__lema">{v.error}</p>
              <Boton variante="primario" ancho onClick={alSalir}>
                Volver
              </Boton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ───────────────────────────── Marcador ─────────────────────────────

function Marcador({
  partida,
  v,
  mostrarDatos,
  alSalir,
}: {
  partida: Partida<unknown>;
  v: EstadoVista;
  mostrarDatos: boolean;
  alSalir(): void;
}) {
  const relleno = useRef<HTMLDivElement>(null);
  const tiempo = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let ultimo = Number.NaN;
    const pintar = (fraccion: number, segundos: number): void => {
      if (relleno.current) relleno.current.style.transform = `scaleX(${fraccion})`;
      const s = Number.isFinite(segundos) ? Math.ceil(segundos) : -1;
      if (s !== ultimo && tiempo.current) {
        ultimo = s;
        tiempo.current.textContent = s < 0 ? '' : reloj(s);
        tiempo.current.dataset.apuro = s >= 0 && s <= 10 ? 'si' : 'no';
      }
    };
    partida.vista.alTiempo = pintar;
    pintar(partida.vista.fraccion, partida.vista.segundos);
    return () => {
      partida.vista.alTiempo = null;
    };
  }, [partida, mostrarDatos]);

  const fuera = v.fase === 'instrucciones' || v.fase === 'cargando' || v.fase === 'error';
  return (
    <header className="marcador">
      {fuera ? (
        <button type="button" className="marcador__pausa" aria-label="Salir" onClick={alSalir}>
          <Icono nombre="cerrar" />
        </button>
      ) : (
        <button
          type="button"
          className="marcador__pausa"
          aria-label="Pausa (Esc)"
          tabIndex={-1}
          onPointerDown={(e) => {
            // Sin `click`: la pausa responde al bajar el dedo y el botón no se queda con el foco.
            e.preventDefault();
            if (v.fase === 'pausa') partida.reanudar();
            else partida.pausar();
          }}
        >
          <Icono nombre="pausa" />
        </button>
      )}
      <div className="marcador__centro" aria-live="off">
        {mostrarDatos && (
          <>
            <Contador valor={v.puntos} className="marcador__puntos num" duracion={450} />
            <AnimatePresence>
              {v.racha >= 2 && (
                <motion.span
                  key="racha"
                  className="marcador__racha num"
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={MUELLE}
                >
                  <Icono nombre="fuego" tam={0.95} relleno grosor={0} />
                  <motion.span key={v.racha} initial={{ y: -6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} transition={MUELLE}>
                    {v.racha}
                  </motion.span>
                  <span style={{ opacity: 0.75, fontWeight: 600 }}>×{decimal(v.multiplicador, 2)}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
      <div className="marcador__derecha">
        {mostrarDatos && (
          <>
            <motion.span
              key={v.cambiosNivel}
              className="marcador__nivel num"
              initial={v.cambiosNivel === 0 ? false : { scale: 1.25, y: v.sentidoNivel > 0 ? 6 : -6 }}
              animate={{ scale: 1, y: 0 }}
              transition={MUELLE}
            >
              Nivel {v.nivel}
              {v.sentidoNivel !== 0 && (
                <Icono nombre={v.sentidoNivel > 0 ? 'arriba' : 'abajo'} tam={0.8} grosor={2.4} />
              )}
            </motion.span>
            {!v.sinReloj && <span ref={tiempo} className="marcador__tiempo num" />}
          </>
        )}
      </div>
      {mostrarDatos && (
        <div className="marcador__barra">
          <div className="marcador__relleno" ref={relleno} />
        </div>
      )}
      {v.fps !== null && <span className="marcador__fps num">{v.fps} fps</span>}
    </header>
  );
}

/** Aviso corto que aparece y se va solo («Demasiado pronto»). */
function AvisoPasajero({ v }: { v: EstadoVista }) {
  const [visible, setVisible] = useState<number | null>(null);
  useEffect(() => {
    if (v.avisos === 0) return;
    setVisible(v.avisos);
    const id = window.setTimeout(() => setVisible(null), 900);
    return () => window.clearTimeout(id);
  }, [v.avisos]);
  return (
    <AnimatePresence>
      {visible !== null && v.aviso && (
        <motion.div
          key={visible}
          className="aviso-juego"
          role="status"
          initial={{ opacity: 0, scale: 0.85, x: '-50%' }}
          animate={{ opacity: 1, scale: 1, x: '-50%' }}
          exit={{ opacity: 0, x: '-50%' }}
          transition={MUELLE}
        >
          {v.aviso}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ───────────────────────────── Capas ─────────────────────────────

function Instrucciones({ definicion, partida }: { definicion: JuegoCualquiera; partida: Partida<unknown> }) {
  const ajustes = usarAjustes();
  const sonido = sonidoDeJuego(definicion, ajustes.sonido);
  const tactil = esTactil();
  const categoria = INFO_CATEGORIA[definicion.categoria as keyof typeof INFO_CATEGORIA];
  return (
    <motion.div
      className="capa capa--velo"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="ficha"
        initial={{ y: 24, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 12, scale: 0.98 }}
        transition={MUELLE}
      >
        <div>
          <span className="pastilla pastilla--area">{categoria.nombre}</span>
          <h1 className="ficha__titulo" style={{ marginTop: '0.7rem' }}>
            {definicion.nombre}
          </h1>
          <p className="ficha__lema">{definicion.lema}</p>
        </div>
        <ol className="ficha__pasos">
          {definicion.instrucciones.map((paso) => (
            <li key={paso}>
              <span>{paso}</span>
            </li>
          ))}
        </ol>
        <div className="ficha__nota">
          <Icono nombre={tactil ? 'diana' : 'teclado'} tam={1.15} />
          <span>{tactil ? definicion.controles.tactil : `${definicion.controles.teclado} (o con el ratón)`}</span>
        </div>
        {sonido.nota && (
          <div className="ficha__nota">
            <Icono nombre="sonido" tam={1.15} />
            <span>{sonido.nota}</span>
          </div>
        )}
        <div className="ficha__acciones">
          <Boton variante="area" tam="g" ancho autoFocus onClick={() => partida.empezarPractica()}>
            Probar
          </Boton>
          <Boton variante="fantasma" ancho onClick={() => partida.saltarTutorial()}>
            Saltar la práctica
          </Boton>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Cuenta({ numero, recordatorio }: { numero: number; recordatorio: string | null }) {
  return (
    <motion.div className="capa capa--paso" exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
      <div className="cuenta">
        <motion.div
          key={numero}
          className="cuenta__numero num"
          initial={{ scale: 0.55, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        >
          {numero === 0 ? '¡Ya!' : numero}
        </motion.div>
        {recordatorio && <p className="cuenta__recordatorio">{recordatorio}</p>}
      </div>
    </motion.div>
  );
}

function Pausa({ partida, v, alSalir }: { partida: Partida<unknown>; v: EstadoVista; alSalir(): void }) {
  const ajustes = usarAjustes();
  const { almacen } = neura();
  const cambiar = (clave: 'musica' | 'ambiente' | 'efectos', valor: number): void => {
    void almacen.cambiarAjustes((a) => {
      a.sonido[clave] = valor;
    });
  };
  return (
    <motion.div
      className="capa capa--velo"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <motion.div
        className="ficha"
        role="dialog"
        aria-label="Pausa"
        initial={{ y: 20, scale: 0.96 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 10, scale: 0.98 }}
        transition={MUELLE}
      >
        <div>
          <h2 className="pausa__titulo">Pausa</h2>
          <p className="pausa__sub">El reloj está parado.</p>
        </div>
        <div className="ficha__acciones">
          <Boton variante="area" tam="g" ancho autoFocus icono="jugar" atajo="Esc" onClick={() => partida.reanudar()}>
            Seguir
          </Boton>
          {v.variante === 'zen' && v.practica === null && (
            <Boton ancho icono="check" onClick={() => partida.terminarYa()}>
              Terminar y guardar
            </Boton>
          )}
          <Boton ancho icono="reiniciar" onClick={() => partida.reiniciar()}>
            Empezar de nuevo
          </Boton>
          <Boton variante="fantasma" ancho icono="salir" onClick={alSalir}>
            Salir sin guardar
          </Boton>
        </div>
        <div className="ficha__sonido">
          <Deslizador etiqueta="Música" valor={ajustes.sonido.musica} alCambiar={(x) => cambiar('musica', x)} color="var(--area)" />
          <Deslizador etiqueta="Ambiente" valor={ajustes.sonido.ambiente} alCambiar={(x) => cambiar('ambiente', x)} color="var(--area)" />
          <Deslizador
            etiqueta="Efectos"
            valor={ajustes.sonido.efectos}
            alCambiar={(x) => {
              cambiar('efectos', x);
              audio.efecto('acierto');
            }}
            color="var(--area)"
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
