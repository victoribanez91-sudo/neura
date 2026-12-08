/**
 * Sesión guiada: entrenamiento diario, evaluación o reto. Presenta el plan, lleva de un paso
 * al siguiente (respiración, juegos, pausa activa) y termina con un resumen. Si se cierra a
 * medias, se retoma en el paso que tocaba.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  abandonarSesion,
  abrirSesion,
  cerrarSesion,
  completarPaso,
  nivelDeSalida,
  retosDeHoy,
  type CierreSesion,
} from '../../app/entrenamiento';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import type { PasoSesion, RegistroPartida, SesionEntrenamiento } from '../../datos/esquema';
import { DESCRIPCION_FASE, NOMBRE_FASE, situacionDelPlan } from '../../entrenamiento/ciclo';
import type { Reto } from '../../entrenamiento/retos';
import { avanceSesion, opcionesDePaso, siguientePaso } from '../../entrenamiento/sesion';
import { juegoPorId } from '../../juegos/catalogo';
import { AREAS, INFO_AREA } from '../../nucleo/areas';
import { claveDia } from '../../nucleo/fechas';
import { entero, plural, porcentaje } from '../../nucleo/formato';
import { actividadPorDia, calcularRacha } from '../../progreso/actividad';
import type { Comparacion } from '../../progreso/resultado';
import { Boton } from '../componentes/Boton';
import { Contador } from '../componentes/Contador';
import { Estrellas } from '../componentes/Controles';
import { Icono } from '../Icono';
import { PantallaPartida } from '../partida/PartidaPerezosa';
import { Resultado } from '../partida/Resultado';
import { Pictograma } from '../Pictograma';
import { colorArea } from './Juegos';
import { guardarYComparar } from './Jugar';
import { PausaActiva, Respiracion } from './Respiracion';

const NOMBRE_PAPEL: Record<NonNullable<PasoSesion['papel']>, string> = {
  calentamiento: 'Calentamiento',
  nucleo: 'Núcleo',
  cierre: 'Cierre',
  prueba: 'Prueba',
};

type Fase = 'intro' | 'paso' | 'resultado' | 'resumen';

export function Sesion({ tipo, retoId }: { tipo: 'diaria' | 'evaluacion' | 'reto'; retoId?: string }) {
  const almacen = usarAlmacen();
  const reto = useMemo<Reto | undefined>(
    () => (tipo === 'reto' ? retosDeHoy(almacen).find((r) => r.id === retoId) : undefined),
    // Los retos de hoy no cambian mientras la pantalla está abierta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tipo, retoId],
  );
  // La sesión se abre (o se retoma) una sola vez al entrar; `undefined` = aún abriéndose.
  const [sesionId, setSesionId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    setSesionId(abrirSesion(almacen, tipo, reto)?.id ?? null);
    // Solo al montarse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const sesion = sesionId ? (almacen.estado.sesiones.find((s) => s.id === sesionId) ?? null) : null;

  const [fase, setFase] = useState<Fase>('intro');
  const [indice, setIndice] = useState(0);
  const [ultimo, setUltimo] = useState<{ registro: RegistroPartida; comparacion: Comparacion } | null>(null);
  const [cierre, setCierre] = useState<CierreSesion | null>(null);

  // Al salir de la sesión, el sonido se apaga con suavidad.
  useEffect(
    () => () => {
      audio.ponerAmbiente('silencio', 2.5);
      audio.ponerMusica('ninguna');
    },
    [],
  );

  // Si no se ha podido abrir (p. ej. un reto que ya no existe), se vuelve atrás.
  useEffect(() => {
    if (sesionId === null) nav.volver();
  }, [sesionId]);
  if (!sesion) return null;

  const avanzar = (): void => {
    const siguiente = siguientePaso(sesion);
    if (siguiente < 0) {
      setCierre(cerrarSesion(almacen, sesion.id, reto));
      audio.efecto('logro');
      setFase('resumen');
    } else {
      setIndice(siguiente);
      setFase('paso');
    }
  };

  const paso = sesion.pasos[indice];
  const juego = paso?.juego ? juegoPorId(paso.juego) : undefined;
  const avance = avanceSesion(sesion);

  return (
    <AnimatePresence mode="wait">
      {fase === 'intro' && (
        <Intro
          key="intro"
          sesion={sesion}
          reto={reto}
          alEmpezar={() => {
            void audio.desbloquear();
            avanzar();
          }}
          alSalir={() => nav.volver()}
          alAbandonar={() => {
            abandonarSesion(almacen, sesion.id);
            nav.volver();
          }}
        />
      )}

      {fase === 'paso' && paso?.tipo === 'respiracion' && (
        <Respiracion
          key={`respiracion-${indice}`}
          alTerminar={() => {
            completarPaso(almacen, sesion.id, indice);
            avanzar();
          }}
        />
      )}

      {fase === 'paso' && paso?.tipo === 'pausa' && (
        <PausaActiva
          key={`pausa-${indice}`}
          alTerminar={() => {
            completarPaso(almacen, sesion.id, indice);
            avanzar();
          }}
        />
      )}

      {fase === 'paso' && paso?.tipo === 'juego' && juego && (
        <PantallaPartida
          key={`juego-${indice}`}
          definicion={juego}
          opciones={opcionesDePaso(sesion, paso, almacen.estado.juegos[juego.id], nivelDeSalida(almacen, juego.id), juego.nivelPrueba)}
          alSalir={() => setFase('intro')}
          alTerminar={(r) => {
            const comparacion = guardarYComparar(r.registro, (registro) => completarPaso(almacen, sesion.id, indice, registro));
            setUltimo({ registro: r.registro, comparacion });
            setFase('resultado');
          }}
        />
      )}

      {/* Un paso cuyo juego ya no existe (catálogo cambiado) se da por hecho y se sigue. */}
      {fase === 'paso' && paso?.tipo === 'juego' && !juego && (
        <SaltarPaso
          key={`salto-${indice}`}
          alSaltar={() => {
            completarPaso(almacen, sesion.id, indice);
            avanzar();
          }}
        />
      )}

      {fase === 'resultado' && ultimo && juego && (
        <Resultado
          key={`resultado-${indice}`}
          juego={juego}
          registro={ultimo.registro}
          comparacion={ultimo.comparacion}
          principal={{ texto: avance.hechos >= avance.total ? 'Ver el resumen' : 'Siguiente', accion: avanzar }}
        >
          <Puntos sesion={sesion} />
        </Resultado>
      )}

      {fase === 'resumen' && <Resumen key="resumen" sesion={sesion} cierre={cierre} reto={reto} />}
    </AnimatePresence>
  );
}

function SaltarPaso({ alSaltar }: { alSaltar(): void }) {
  useEffect(() => {
    alSaltar();
    // Solo al montarse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/** Puntos de avance de la sesión: uno por juego. */
function Puntos({ sesion }: { sesion: SesionEntrenamiento }) {
  const juegos = sesion.pasos.filter((p) => p.tipo === 'juego');
  const hechos = juegos.filter((p) => p.hecho).length;
  return (
    <div className="sesion__puntos" role="img" aria-label={`${hechos} de ${juegos.length} juegos`}>
      {juegos.map((p, i) => (
        <span key={i} className="sesion__punto" data-hecho={p.hecho ? 'si' : 'no'} />
      ))}
    </div>
  );
}

function tituloDe(sesion: SesionEntrenamiento, reto?: Reto): string {
  if (sesion.tipo === 'evaluacion') return sesion.evaluacion === 'reevaluacion' ? 'Reevaluación' : 'Evaluación inicial';
  if (sesion.tipo === 'reto') return reto?.titulo ?? 'Reto';
  return 'Entrenamiento de hoy';
}

function Intro({
  sesion,
  reto,
  alEmpezar,
  alSalir,
  alAbandonar,
}: {
  sesion: SesionEntrenamiento;
  reto?: Reto;
  alEmpezar(): void;
  alSalir(): void;
  alAbandonar(): void;
}) {
  const almacen = usarAlmacen();
  const avance = avanceSesion(sesion);
  const empezada = sesion.pasos.some((p) => p.hecho);
  const situacion = sesion.tipo === 'diaria' ? situacionDelPlan(almacen.estado.plan, sesion.dia) : null;
  let segundos = 0;
  for (const p of sesion.pasos) {
    if (p.hecho) continue;
    if (p.tipo === 'respiracion') segundos += 64;
    else if (p.tipo === 'pausa') segundos += 30;
    else segundos += (sesion.tipo === 'evaluacion' ? 70 : (juegoPorId(p.juego ?? '')?.duracion ?? 75)) + 22;
  }

  return (
    <motion.div className="sesion" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="sesion__caja">
        <button type="button" className="pantalla__atras" aria-label="Volver" onClick={alSalir} style={{ justifySelf: 'start' }}>
          <Icono nombre="atras" tam={1.4} />
        </button>
        <div>
          {situacion && <span className="pastilla">{NOMBRE_FASE[situacion.fase]}</span>}
          <h1 className="sesion__titulo">{tituloDe(sesion, reto)}</h1>
          <p className="tenue" style={{ marginTop: '0.4rem' }}>
            {sesion.tipo === 'reto' && reto ? reto.descripcion : sesion.motivo}
          </p>
          {sesion.tipo === 'reto' && reto && (
            <p style={{ marginTop: '0.5rem', fontWeight: 650 }}>
              <Icono nombre="diana" tam={1} style={{ display: 'inline', verticalAlign: '-0.15rem', marginRight: '0.35rem' }} />
              {reto.objetivo}
            </p>
          )}
          {situacion && <p className="muy-tenue pequeno" style={{ marginTop: '0.4rem' }}>{DESCRIPCION_FASE[situacion.fase]}</p>}
        </div>

        <ol className="sesion__pasos">
          {sesion.pasos.map((p, i) => {
            const juego = p.juego ? juegoPorId(p.juego) : undefined;
            const estilo = juego ? ({ '--area': colorArea(juego.area) } as CSSProperties) : undefined;
            return (
              <li key={i} className="sesion__paso" data-hecho={p.hecho ? 'si' : 'no'} style={estilo}>
                <span className="juego-icono" style={{ width: '2.6rem', height: '2.6rem', borderRadius: '0.75rem' }}>
                  {p.tipo === 'juego' && juego ? (
                    <Pictograma juego={juego.id} tam={1.7} />
                  ) : (
                    <Icono nombre={p.tipo === 'respiracion' ? 'aire' : 'corazon'} tam={1.3} />
                  )}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span className="sesion__paso-nombre">
                    {p.tipo === 'respiracion' ? 'Respiración' : p.tipo === 'pausa' ? 'Pausa activa' : (juego?.nombre ?? 'Juego')}
                  </span>
                  <span className="sesion__paso-nota">
                    {p.tipo === 'respiracion'
                      ? 'Un minuto para llegar con calma'
                      : p.tipo === 'pausa'
                        ? '30 segundos para moverte'
                        : juego
                          ? `${p.papel ? NOMBRE_PAPEL[p.papel] + ' · ' : ''}${INFO_AREA[juego.area].nombre}`
                          : ''}
                  </span>
                </span>
                {p.hecho && <Icono nombre="check" tam={1.2} style={{ color: 'var(--ok)', marginLeft: 'auto' }} />}
              </li>
            );
          })}
        </ol>

        <div className="sesion__acciones">
          <Boton variante="primario" tam="g" ancho icono="jugar" atajo="Intro" autoFocus sonido="navegar" onClick={alEmpezar}>
            {empezada ? `Continuar (${avance.hechos} de ${avance.total})` : `Empezar · unos ${Math.max(1, Math.round(segundos / 60))} min`}
          </Boton>
          {empezada && (
            <Boton variante="fantasma" ancho onClick={alAbandonar}>
              Dejarlo por hoy
            </Boton>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function Resumen({ sesion, cierre, reto }: { sesion: SesionEntrenamiento; cierre: CierreSesion | null; reto?: Reto }) {
  const almacen = usarAlmacen();
  const partidas = cierre?.partidas ?? [];
  const racha = useMemo(
    () => calcularRacha(actividadPorDia(almacen.partidas, almacen.estado.enfoque), claveDia()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [almacen.revision],
  );
  const puntos = partidas.reduce((s, p) => s + p.puntuacion, 0);
  const aciertos = partidas.reduce((s, p) => s + p.aciertos, 0);
  const ensayos = partidas.reduce((s, p) => s + p.ensayos, 0);
  const segundos = partidas.reduce((s, p) => s + p.duracion, 0);
  const evaluacion = sesion.tipo === 'evaluacion' ? almacen.estado.evaluaciones.find((e) => e.id === sesion.id) : undefined;
  const superado = cierre?.retoSuperado;

  const titulo =
    sesion.tipo === 'evaluacion'
      ? 'Evaluación completada'
      : sesion.tipo === 'reto'
        ? superado
          ? '¡Reto superado!'
          : 'Reto no superado, por ahora'
        : 'Sesión completada';
  const texto =
    sesion.tipo === 'evaluacion'
      ? 'Ya tenemos tu punto de partida en cada área. Hoy empieza un ciclo de 4 semanas; al terminarlo repetiremos estas pruebas para ver qué ha cambiado.'
      : sesion.tipo === 'reto'
        ? superado
          ? 'Objetivo cumplido. Queda apuntado en tus logros.'
          : `${reto?.objetivo ?? ''} Puedes volver a intentarlo cuando quieras mientras siga activo.`
        : racha.actual > 1
          ? `Llevas ${plural(racha.actual, 'día seguido', 'días seguidos')}. La constancia es lo que más cuenta.`
          : 'Hecho. Mañana, otra sesión corta: la constancia es lo que más cuenta.';

  return (
    <motion.div className="sesion" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        className="sesion__caja"
        style={{ textAlign: 'center', justifyItems: 'center' }}
        initial="oculto"
        animate="visible"
        variants={{ visible: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } }}
      >
        <motion.div
          className="sesion__sello"
          variants={{ oculto: { scale: 0.3, opacity: 0 }, visible: { scale: 1, opacity: 1 } }}
          transition={{ type: 'spring', stiffness: 260, damping: 15 }}
        >
          <Icono nombre={sesion.tipo === 'reto' && !superado ? 'reiniciar' : 'check'} tam={2.6} grosor={2.4} />
        </motion.div>
        <motion.div variants={{ oculto: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}>
          <h1 className="sesion__titulo">{titulo}</h1>
          <p className="tenue" style={{ marginTop: '0.5rem', maxWidth: '32rem' }}>
            {texto}
          </p>
        </motion.div>

        <motion.div className="resultado__datos" variants={{ oculto: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}>
          <div className="resultado__dato">
            <span className="dato__valor num">
              <Contador valor={puntos} desde={0} duracion={1000} />
            </span>
            <span className="dato__nombre">Puntos</span>
          </div>
          <div className="resultado__dato">
            <span className="dato__valor num">{ensayos > 0 ? porcentaje(aciertos / ensayos) : '—'}</span>
            <span className="dato__nombre">Precisión</span>
          </div>
          <div className="resultado__dato">
            <span className="dato__valor num">{Math.max(1, Math.round(segundos / 60))} min</span>
            <span className="dato__nombre">De juego</span>
          </div>
          <div className="resultado__dato">
            <span className="dato__valor num" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: racha.actual > 0 ? 'var(--racha)' : undefined }}>
              <Icono nombre="fuego" tam={1.1} relleno={racha.actual > 0} grosor={racha.actual > 0 ? 0 : 1.75} />
              {racha.actual}
            </span>
            <span className="dato__nombre">{racha.actual === 1 ? 'Día de racha' : 'Días de racha'}</span>
          </div>
        </motion.div>

        {evaluacion ? (
          <motion.div className="tarjeta" style={{ width: '100%', textAlign: 'left' }} variants={{ oculto: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}>
            <div className="sesion__areas">
              {AREAS.map((a) => {
                const r = evaluacion.areas[a];
                return (
                  <div key={a} className="sesion__area" style={{ '--area': colorArea(a) } as CSSProperties}>
                    <span className="sesion__area-nombre">{INFO_AREA[a].nombre}</span>
                    <span className="sesion__area-barra">
                      <motion.span
                        className="sesion__area-relleno"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: r ? Math.max(0.03, r.indice / 1000) : 0 }}
                        transition={{ duration: 0.9, delay: 0.5, ease: 'easeOut' }}
                      />
                    </span>
                    <span className="num sesion__area-valor">{r ? entero(r.indice) : '—'}</span>
                  </div>
                );
              })}
            </div>
            <p className="muy-tenue pequeno" style={{ marginTop: '0.8rem' }}>
              El índice (0-1000) sitúa tu nivel en cada juego para compararte contigo a lo largo del tiempo. No es una
              medida de capacidad ni sirve para compararse con otras personas.
            </p>
          </motion.div>
        ) : (
          <motion.ul className="sesion__lista" variants={{ oculto: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}>
            {partidas.map((p) => {
              const juego = juegoPorId(p.juego);
              const sube = typeof p.nivelSiguiente === 'number' ? Math.round(p.nivelSiguiente) - Math.round(p.nivel) : 0;
              return (
                <li key={p.id} className="sesion__fila" style={juego ? ({ '--area': colorArea(juego.area) } as CSSProperties) : undefined}>
                  <span className="juego-icono" style={{ width: '2.2rem', height: '2.2rem', borderRadius: '0.65rem' }}>
                    <Pictograma juego={p.juego} tam={1.45} />
                  </span>
                  <span style={{ fontWeight: 650, minWidth: 0, textAlign: 'left' }}>{juego?.nombre ?? p.juego}</span>
                  <span className="num muy-tenue pequeno" style={{ marginLeft: 'auto' }}>
                    {porcentaje(p.precision)}
                  </span>
                  {sesion.tipo === 'reto' && p.variante === 'normal' && <Estrellas valor={p.estrellas} tam={0.8} />}
                  {sube !== 0 && (
                    <span className="num pequeno" style={{ color: sube > 0 ? 'var(--ok)' : 'var(--aviso)', display: 'inline-flex', alignItems: 'center' }}>
                      <Icono nombre={sube > 0 ? 'arriba' : 'abajo'} tam={0.8} grosor={2.4} />
                      {Math.abs(sube)}
                    </span>
                  )}
                  <span className="num" style={{ fontWeight: 700, minWidth: '4.2rem', textAlign: 'right' }}>
                    {entero(p.puntuacion)}
                  </span>
                </li>
              );
            })}
          </motion.ul>
        )}

        <motion.div className="sesion__acciones" variants={{ oculto: { opacity: 0 }, visible: { opacity: 1 } }}>
          <Boton variante="primario" tam="g" ancho autoFocus atajo="Intro" onClick={() => nav.volver()}>
            Hecho
          </Boton>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
