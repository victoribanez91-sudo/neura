/**
 * Modo Enfoque: bloques de concentración con descansos (25/5, 50/10 o a medida), con el
 * ambiente sonoro que elijas y una interfaz mínima. Los minutos de concentración se anotan
 * en las estadísticas.
 *
 * El reloj se calcula siempre con la hora real (no contando tics): si el móvil se bloquea o
 * la app pasa a segundo plano, al volver está donde debe.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { anotarEnfoque } from '../../app/entrenamiento';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { AMBIENTES, nombreAmbiente } from '../../audio/catalogo';
import { audio } from '../../audio/motor';
import { esEleccionAmbiente } from '../../audio/seleccion';
import { IDS_AMBIENTE, type EleccionAmbiente } from '../../audio/tipos';
import { claveDia, reloj } from '../../nucleo/fechas';
import { entero, minutosTexto } from '../../nucleo/formato';
import { esIOS } from '../../plataforma/entorno';
import { Boton } from '../componentes/Boton';
import { Deslizador, Segmentos } from '../componentes/Controles';
import { Pantalla, Seccion } from '../componentes/Pantalla';
import { Icono } from '../Icono';

interface Bloque {
  tipo: 'trabajo' | 'descanso';
  /** Segundos. */
  duracion: number;
}

function crearBloques(trabajo: number, descanso: number, ciclos: number): Bloque[] {
  const bloques: Bloque[] = [];
  for (let i = 0; i < ciclos; i++) {
    bloques.push({ tipo: 'trabajo', duracion: trabajo * 60 });
    // Tras el último bloque de trabajo no hay descanso: se termina.
    if (i < ciclos - 1) bloques.push({ tipo: 'descanso', duracion: descanso * 60 });
  }
  return bloques;
}

type Preajuste = '25-5' | '50-10' | 'medida';

export function Enfoque() {
  const almacen = usarAlmacen();
  const e = almacen.estado.ajustes.enfoque;
  // Los bloques se fijan al empezar: cambiar los ajustes no altera un temporizador en marcha.
  const [bloques, setBloques] = useState<Bloque[] | null>(null);
  const preajuste: Preajuste = e.trabajo === 25 && e.descanso === 5 ? '25-5' : e.trabajo === 50 && e.descanso === 10 ? '50-10' : 'medida';
  const [aMedida, setAMedida] = useState(preajuste === 'medida');
  const ambiente: EleccionAmbiente = esEleccionAmbiente(e.ambiente) ? e.ambiente : 'lluvia';

  const cambiar = (trabajo: number, descanso: number, ciclos: number = e.ciclos): void => {
    void almacen.cambiarAjustes((a) => {
      a.enfoque.trabajo = trabajo;
      a.enfoque.descanso = descanso;
      a.enfoque.ciclos = ciclos;
    });
  };

  const hoy = claveDia();
  const { minutosHoy, minutosTotal } = useMemo(() => {
    let dia = 0;
    let total = 0;
    for (const s of almacen.estado.enfoque) {
      if (s.tipo !== 'enfoque') continue;
      total += s.minutos;
      if (claveDia(s.fecha) === hoy) dia += s.minutos;
    }
    return { minutosHoy: Math.round(dia), minutosTotal: Math.round(total) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [almacen.revision, hoy]);

  const favoritos = almacen.estado.ajustes.sonido.favoritos.filter(esEleccionAmbiente);
  const orden: EleccionAmbiente[] = ['silencio', ...favoritos, ...IDS_AMBIENTE.filter((a) => !favoritos.includes(a))];
  const totalMin = e.trabajo * e.ciclos + e.descanso * Math.max(0, e.ciclos - 1);

  return (
    <>
      <Pantalla titulo="Modo Enfoque" subtitulo="Bloques de concentración con descansos, con tu ambiente de fondo." ancho="estrecha" color="var(--atencion)">
        <div className="tarjeta opciones">
          <Segmentos
            etiqueta="Duración de los bloques"
            valor={aMedida ? 'medida' : preajuste}
            alCambiar={(v) => {
              setAMedida(v === 'medida');
              if (v === '25-5') cambiar(25, 5);
              else if (v === '50-10') cambiar(50, 10);
            }}
            opciones={[
              { valor: '25-5', texto: '25 / 5' },
              { valor: '50-10', texto: '50 / 10' },
              { valor: 'medida', texto: 'A medida' },
            ]}
          />
          {aMedida && (
            <div>
              <Deslizador etiqueta="Trabajo" valor={e.trabajo} min={5} max={90} paso={5} alCambiar={(v) => cambiar(v, e.descanso)} texto={(v) => `${v} min`} color="var(--atencion)" />
              <Deslizador etiqueta="Descanso" valor={e.descanso} min={1} max={30} paso={1} alCambiar={(v) => cambiar(e.trabajo, v)} texto={(v) => `${v} min`} color="var(--atencion)" />
            </div>
          )}
          <Deslizador etiqueta="Bloques" valor={e.ciclos} min={1} max={8} paso={1} alCambiar={(v) => cambiar(e.trabajo, e.descanso, v)} texto={(v) => String(v)} color="var(--atencion)" />
          <p className="opciones__explicacion" style={{ minHeight: 0 }}>
            {e.ciclos === 1
              ? `Un bloque de ${e.trabajo} minutos.`
              : `${e.ciclos} bloques de ${e.trabajo} minutos con descansos de ${e.descanso}: ${totalMin} minutos en total.`}
          </p>
        </div>

        <Seccion titulo="Ambiente" nota={nombreAmbiente(ambiente)}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {orden.map((a) => (
              <button
                key={a}
                type="button"
                className="pastilla"
                aria-pressed={a === ambiente}
                onClick={() => {
                  audio.efecto('toque');
                  void almacen.cambiarAjustes((x) => {
                    x.enfoque.ambiente = a;
                  });
                }}
              >
                {a !== 'silencio' && favoritos.includes(a) && <Icono nombre="estrella" tam={0.8} relleno />}
                {a === 'silencio' ? 'Silencio' : AMBIENTES[a].nombre}
              </button>
            ))}
          </div>
        </Seccion>

        <Boton
          variante="area"
          tam="g"
          ancho
          icono="jugar"
          sonido="navegar"
          onClick={() => {
            void audio.desbloquear();
            setBloques(crearBloques(e.trabajo, e.descanso, e.ciclos));
          }}
        >
          Empezar · {totalMin} min
        </Boton>

        <div className="tarjeta">
          <div className="ficha-juego__datos">
            <div className="dato">
              <span className="dato__valor num">{entero(minutosHoy)} min</span>
              <span className="dato__nombre">Enfoque de hoy</span>
            </div>
            <div className="dato">
              <span className="dato__valor num">{minutosTexto(minutosTotal)}</span>
              <span className="dato__nombre">Enfoque en total</span>
            </div>
          </div>
          <p className="muy-tenue pequeno" style={{ marginTop: '0.8rem' }}>
            Trabajar por bloques con descansos fijos (técnica Pomodoro) ayuda a mucha gente a empezar y a no dispersarse.
            No hay una duración mágica: prueba y quédate con la que te funcione.
          </p>
        </div>
      </Pantalla>

      <AnimatePresence>
        {bloques && <Temporizador key="temporizador" bloques={bloques} ambiente={ambiente} alCerrar={() => setBloques(null)} />}
      </AnimatePresence>
    </>
  );
}

const RADIO = 54;
const PERIMETRO = 2 * Math.PI * RADIO;

function Temporizador({ bloques, ambiente, alCerrar }: { bloques: Bloque[]; ambiente: EleccionAmbiente; alCerrar(): void }) {
  const almacen = usarAlmacen();
  // Estado del reloj, con referencias a la hora real.
  const [indice, setIndice] = useState(0);
  const [resta, setResta] = useState(bloques[0]?.duracion ?? 0);
  const [pausado, setPausado] = useState(false);
  const [terminado, setTerminado] = useState(false);
  const reloj0 = useRef({ indice: 0, finBloque: Date.now() + (bloques[0]?.duracion ?? 0) * 1000, restaAlPausar: 0 });
  const trabajado = useRef(0);
  const ultimoTic = useRef(Date.now());
  const anotado = useRef(false);

  const anotar = (completa: boolean): void => {
    if (anotado.current) return;
    anotado.current = true;
    // Menos de un minuto no es una sesión de concentración: no se anota.
    if (trabajado.current < 60) return;
    anotarEnfoque(almacen, 'enfoque', trabajado.current / 60, ambiente, completa);
  };

  // Sonido: el ambiente elegido durante el trabajo; más bajo en los descansos.
  useEffect(() => {
    audio.ponerMusica('ninguna');
    audio.ponerAmbiente(ambiente, 3);
    if (esIOS()) audio.modoFondo(true);
    nav.guardia = () => true; // El «atrás» del sistema no cierra el temporizador por accidente.
    return () => {
      nav.guardia = null;
      if (esIOS()) audio.modoFondo(false);
      audio.ponerAmbiente('silencio', 2.5);
    };
  }, [ambiente]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const ahora = Date.now();
      const r = reloj0.current;
      const transcurrido = (ahora - ultimoTic.current) / 1000;
      ultimoTic.current = ahora;
      if (pausado || terminado) return;
      // Solo cuenta como concentración el tiempo de los bloques de trabajo.
      if (bloques[r.indice]?.tipo === 'trabajo') trabajado.current += Math.min(transcurrido, 3600);
      // Si se ha estado en segundo plano, pueden haber pasado varios bloques.
      let cambio = false;
      while (ahora >= r.finBloque && r.indice < bloques.length) {
        r.indice++;
        cambio = true;
        if (r.indice >= bloques.length) break;
        r.finBloque += bloques[r.indice]!.duracion * 1000;
      }
      if (r.indice >= bloques.length) {
        audio.efecto('campana');
        setTerminado(true);
        setResta(0);
        anotar(true);
        return;
      }
      if (cambio) {
        audio.efecto('campana');
        audio.ponerAmbiente(bloques[r.indice]!.tipo === 'trabajo' ? ambiente : 'silencio', 4);
        setIndice(r.indice);
      }
      setResta(Math.max(0, (r.finBloque - ahora) / 1000));
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pausado, terminado, bloques, ambiente]);

  // Al cerrar (o al desmontarse) se anota lo trabajado hasta entonces.
  useEffect(() => () => anotar(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  const alternarPausa = (): void => {
    const r = reloj0.current;
    if (!pausado) {
      r.restaAlPausar = Math.max(0, r.finBloque - Date.now());
      audio.efecto('pausa');
    } else {
      r.finBloque = Date.now() + r.restaAlPausar;
      audio.efecto('reanudar');
    }
    ultimoTic.current = Date.now();
    setPausado(!pausado);
  };

  const saltar = (): void => {
    reloj0.current.finBloque = Date.now();
    ultimoTic.current = Date.now();
    if (pausado) setPausado(false);
  };

  // Teclado: Espacio pausa y reanuda (salvo que el foco esté en un botón, que ya lo atiende).
  const alternar = useRef(alternarPausa);
  alternar.current = alternarPausa;
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || e.repeat || terminado) return;
      if (document.activeElement instanceof HTMLButtonElement) return;
      e.preventDefault();
      alternar.current();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [terminado]);

  const bloque = bloques[Math.min(indice, bloques.length - 1)]!;
  const fraccion = terminado ? 0 : resta / bloque.duracion;
  const numeroBloque = bloques.slice(0, indice + 1).filter((b) => b.tipo === 'trabajo').length;
  const totalBloques = bloques.filter((b) => b.tipo === 'trabajo').length;
  const color = bloque.tipo === 'trabajo' ? 'var(--atencion)' : 'var(--flexibilidad)';

  return (
    <motion.div className="respiracion" style={{ '--area': color } as CSSProperties} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="respiracion__caja">
        <div className="enfoque__reloj" role="timer" aria-live="off">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r={RADIO} fill="none" stroke="var(--sup-3)" strokeWidth="3.5" />
            <circle
              cx="60"
              cy="60"
              r={RADIO}
              fill="none"
              stroke="var(--area)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={PERIMETRO}
              strokeDashoffset={PERIMETRO * (1 - fraccion)}
              transform="rotate(-90 60 60)"
              style={{ transition: 'stroke-dashoffset 0.3s linear, stroke 0.6s ease' }}
            />
          </svg>
          <div className="enfoque__centro">
            <div className="enfoque__fase">{terminado ? 'Completado' : bloque.tipo === 'trabajo' ? 'Enfoque' : 'Descanso'}</div>
            <div className="enfoque__tiempo num">{terminado ? '✓' : reloj(resta)}</div>
            <div className="muy-tenue pequeno">
              {terminado ? `${entero(trabajado.current / 60)} min de enfoque` : `Bloque ${numeroBloque} de ${totalBloques}`}
            </div>
          </div>
        </div>
        {!terminado && pausado && <p className="tenue">En pausa</p>}
        {terminado && <p className="tenue" style={{ maxWidth: '24rem' }}>Buen trabajo. Los minutos quedan anotados en tu progreso.</p>}
        <div className="enfoque__botones">
          {terminado ? (
            <Boton variante="primario" tam="g" autoFocus onClick={alCerrar}>
              Hecho
            </Boton>
          ) : (
            <>
              <Boton icono={pausado ? 'jugar' : 'pausa'} onClick={alternarPausa} sonido={false}>
                {pausado ? 'Seguir' : 'Pausar'}
              </Boton>
              {/* Tras el último bloque no hay descanso al que saltar. */}
              {indice < bloques.length - 1 && (
                <Boton icono="adelante" onClick={saltar}>
                  {bloque.tipo === 'trabajo' ? 'Saltar al descanso' : 'Saltar descanso'}
                </Boton>
              )}
              <Boton variante="fantasma" icono="cerrar" onClick={alCerrar}>
                Terminar
              </Boton>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
