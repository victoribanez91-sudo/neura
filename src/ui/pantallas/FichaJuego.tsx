/**
 * Ficha de un juego: qué es, qué ejercita y cómo quieres jugarlo (adaptativo, una de las 5
 * dificultades o cualquiera de los 50 niveles; clásico, zen o contrarreloj; con qué sonido).
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { AMBIENTES, NOMBRE_GRUPO, NOMBRE_MUSICA, ORDEN_GRUPOS, ORDEN_MUSICA, nombreAmbiente } from '../../audio/catalogo';
import { audio } from '../../audio/motor';
import { sonidoDeJuego, sonidoPorDefecto } from '../../audio/seleccion';
import { IDS_AMBIENTE } from '../../audio/tipos';
import type { EleccionSonido } from '../../datos/esquema';
import { juegoPorId } from '../../juegos/catalogo';
import { resumenNivel, type OpcionesPartida } from '../../motor/tipos';
import { INFO_AREA, INFO_CATEGORIA } from '../../nucleo/areas';
import { entero } from '../../nucleo/formato';
import {
  DIFICULTADES,
  NIVEL_DE_DIFICULTAD,
  NIVEL_MAX,
  NOMBRE_DIFICULTAD,
  type Dificultad,
  type Variante,
} from '../../nucleo/tipos';
import { Boton } from '../componentes/Boton';
import { Estrellas, Segmentos } from '../componentes/Controles';
import { Pantalla } from '../componentes/Pantalla';
import { Pictograma } from '../Pictograma';
import { colorArea } from './Juegos';

type ModoFicha = 'adaptativo' | 'fijo' | 'nivel';

interface Eleccion {
  modo: ModoFicha;
  dificultad: Dificultad;
  nivel: number;
  variante: Variante;
}

/** Última elección de cada juego mientras la app está abierta. */
const RECUERDO = new Map<string, Eleccion>();

const NIVELES = Array.from({ length: NIVEL_MAX }, (_, i) => i + 1);

export function FichaJuego({ id }: { id: string }) {
  const almacen = usarAlmacen();
  const juego = juegoPorId(id);
  const progreso = almacen.estado.juegos[id];
  const nivelActual = Math.max(1, Math.round(progreso?.nivelAdaptativo ?? 1));

  const [e, setE] = useState<Eleccion>(
    () => RECUERDO.get(id) ?? { modo: 'adaptativo', dificultad: 'normal', nivel: nivelActual, variante: 'normal' },
  );
  const cambiar = (parcial: Partial<Eleccion>): void => {
    const nueva = { ...e, ...parcial };
    RECUERDO.set(id, nueva);
    setE(nueva);
  };

  const jugar = (): void => {
    if (!juego) return;
    const opciones: OpcionesPartida =
      e.modo === 'adaptativo'
        ? { modo: 'adaptativo', variante: e.variante }
        : e.modo === 'fijo'
          ? { modo: 'fijo', dificultad: e.dificultad, variante: e.variante }
          : { modo: 'nivel', nivel: e.nivel, variante: e.variante };
    void audio.desbloquear();
    nav.ir({ p: 'jugar', id, opciones });
  };

  // Intro = jugar (si el foco no está en otro control).
  useEffect(() => {
    const alTeclear = (ev: KeyboardEvent): void => {
      if (ev.key !== 'Enter' || ev.repeat) return;
      const destino = ev.target as HTMLElement | null;
      if (destino && /^(BUTTON|SELECT|INPUT|A)$/.test(destino.tagName)) return;
      jugar();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  });

  if (!juego) {
    return (
      <Pantalla titulo="Juego no encontrado" atras>
        <p className="tenue">Este juego no existe en esta versión de Neura.</p>
      </Pantalla>
    );
  }

  const area = INFO_AREA[juego.area];
  const categoria = INFO_CATEGORIA[juego.categoria];
  const sonido = sonidoDeJuego(juego, almacen.estado.ajustes.sonido);
  const base = sonidoPorDefecto(juego);
  const propio: EleccionSonido = almacen.estado.ajustes.sonido.porJuego[id] ?? {};
  const cambiarSonido = (clave: 'ambiente' | 'musica', valor: string): void => {
    void almacen.cambiarAjustes((a) => {
      const actual: EleccionSonido = { ...(a.sonido.porJuego[id] ?? {}) };
      if (valor === '') delete actual[clave];
      else actual[clave] = valor;
      if (actual.ambiente === undefined && actual.musica === undefined) delete a.sonido.porJuego[id];
      else a.sonido.porJuego[id] = actual;
    }, false);
  };

  const estrellasNiveles = progreso ? Object.values(progreso.porNivel).reduce((s, m) => s + m.estrellas, 0) : 0;
  const marcaNivel = progreso?.porNivel[String(e.nivel)];

  const explicacionModo =
    e.modo === 'adaptativo'
      ? juego.adaptacion === 'ensayo'
        ? `La dificultad se ajusta sola con cada respuesta para mantenerte entre el 75 y el 85 % de aciertos. Empiezas en el nivel ${nivelActual}.`
        : `La dificultad se ajusta de una partida a la siguiente según tu precisión. Ahora estás en el nivel ${nivelActual}.`
      : e.modo === 'fijo'
        ? 'Cinco dificultades fijas. Consigue hasta tres estrellas en cada una: precisión y rapidez.'
        : 'Elige cualquiera de los 50 niveles. Están todos abiertos; cada uno guarda tu mejor marca.';
  const explicacionVariante =
    e.variante === 'normal'
      ? `Partida de ${juego.duracion} segundos.`
      : e.variante === 'zen'
        ? `Sin reloj ni prisa: ${juego.ensayosZen} ensayos a tu ritmo. No cambia tu nivel guardado.`
        : `Empiezas con ${juego.contrarreloj.inicio} segundos: cada acierto suma tiempo y cada fallo lo resta.`;

  return (
    <Pantalla atras ancho="normal" color={colorArea(juego.area)}>
      <div className="ficha-juego" style={{ '--area': colorArea(juego.area) } as CSSProperties}>
        <div className="ficha-juego__columna">
          <div className="ficha-juego__cabeza">
            <span className="juego-icono juego-icono--g">
              <Pictograma juego={juego.id} tam={4} />
            </span>
            <div style={{ minWidth: 0 }}>
              <span className="pastilla pastilla--area">
                {categoria.nombre}
                {area.nombre !== categoria.nombre ? ` · ${area.nombre}` : ''}
              </span>
              <h1 className="ficha-juego__nombre" style={{ marginTop: '0.45rem' }}>
                {juego.nombre}
              </h1>
              <p className="ficha-juego__lema">{juego.lema}</p>
            </div>
          </div>

          <div className="tarjeta">
            <dl className="ficha-juego__ciencia" style={{ margin: 0 }}>
              <div>
                <dt>Cómo se juega</dt>
                <dd>{juego.descripcion}</dd>
              </div>
              <div>
                <dt>Qué ejercita</dt>
                <dd>{juego.entrena}</dd>
              </div>
              <div>
                <dt>En qué se basa</dt>
                <dd>{juego.base}</dd>
              </div>
            </dl>
            <div style={{ marginTop: '0.9rem' }}>
              <Boton
                tam="p"
                icono="info"
                onClick={() =>
                  nav.ir({
                    p: 'jugar',
                    id,
                    opciones: { modo: 'adaptativo', variante: 'normal', tutorial: 'si', soloTutorial: true },
                  })
                }
              >
                Ver el tutorial
              </Boton>
            </div>
          </div>

          <div className="tarjeta">
            <div className="ficha-juego__datos">
              <div className="dato">
                <span className="dato__valor num">{entero(progreso?.partidas ?? 0)}</span>
                <span className="dato__nombre">Partidas</span>
              </div>
              <div className="dato">
                <span className="dato__valor num">{progreso?.partidas ? nivelActual : '—'}</span>
                <span className="dato__nombre">Nivel actual</span>
              </div>
              <div className="dato">
                <span className="dato__valor num">{progreso?.mejorPuntuacion ? entero(progreso.mejorPuntuacion) : '—'}</span>
                <span className="dato__nombre">Mejor puntuación</span>
              </div>
              <div className="dato">
                <span className="dato__valor num">
                  {estrellasNiveles}
                  <span className="muy-tenue" style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                    {' '}
                    / {NIVEL_MAX * 3}
                  </span>
                </span>
                <span className="dato__nombre">Estrellas</span>
              </div>
            </div>
          </div>
        </div>

        <div className="ficha-juego__columna">
          <div className="tarjeta opciones">
            <Segmentos
              etiqueta="Modo de dificultad"
              valor={e.modo}
              alCambiar={(modo) => cambiar({ modo })}
              opciones={[
                { valor: 'adaptativo', texto: 'Adaptativo' },
                { valor: 'fijo', texto: 'Dificultad' },
                { valor: 'nivel', texto: 'Niveles' },
              ]}
            />
            <p className="opciones__explicacion">{explicacionModo}</p>

            {e.modo === 'fijo' && (
              <div className="dificultades" role="group" aria-label="Dificultad">
                {DIFICULTADES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="dificultad"
                    aria-pressed={e.dificultad === d}
                    onClick={() => {
                      audio.efecto('toque');
                      cambiar({ dificultad: d });
                    }}
                  >
                    <span>{NOMBRE_DIFICULTAD[d]}</span>
                    <Estrellas valor={progreso?.porDificultad[d]?.estrellas ?? 0} tam={0.8} />
                    <span className="muy-tenue num" style={{ fontSize: '0.7rem' }}>
                      Nivel {NIVEL_DE_DIFICULTAD[d]}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {e.modo === 'nivel' && (
              <>
                <div className="niveles" role="group" aria-label="Nivel">
                  {NIVELES.map((n) => {
                    const marca = progreso?.porNivel[String(n)];
                    return (
                      <button
                        key={n}
                        type="button"
                        className="nivel num"
                        aria-pressed={e.nivel === n}
                        aria-label={`Nivel ${n}${marca ? `, ${marca.estrellas} estrellas` : ''}`}
                        data-jugado={marca ? 'si' : 'no'}
                        onClick={() => {
                          audio.efecto('toque');
                          cambiar({ nivel: n });
                        }}
                      >
                        {n}
                        <span className="nivel__estrellas" aria-hidden="true">
                          {[0, 1, 2].map((i) => (
                            <span key={i} className="nivel__estrella" data-on={marca && marca.estrellas > i ? 'si' : 'no'} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="nivel-detalle">
                  <span>
                    <strong className="num">Nivel {e.nivel}</strong>
                    <span className="tenue"> · {resumenNivel(juego, e.nivel)}</span>
                  </span>
                  {marcaNivel ? (
                    <span className="num" style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}>
                      <Estrellas valor={marcaNivel.estrellas} tam={0.85} />
                      {entero(marcaNivel.puntuacion)}
                    </span>
                  ) : (
                    <span className="muy-tenue">Sin jugar</span>
                  )}
                </div>
              </>
            )}

            <Segmentos
              etiqueta="Variante"
              valor={e.variante}
              alCambiar={(variante) => cambiar({ variante })}
              opciones={[
                { valor: 'normal', texto: 'Clásico' },
                { valor: 'zen', texto: 'Zen' },
                { valor: 'contrarreloj', texto: 'Contrarreloj' },
              ]}
            />
            <p className="opciones__explicacion" style={{ minHeight: 0 }}>
              {explicacionVariante}
            </p>
          </div>

          <div className="tarjeta opciones">
            <div className="seccion__cabecera">
              <h2 className="seccion__titulo">Sonido</h2>
              <button type="button" className="pastilla" onClick={() => nav.ir({ p: 'sonido' })}>
                Mezclador
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <select
                className="selector"
                aria-label="Ambiente"
                value={propio.ambiente ?? ''}
                onChange={(ev) => cambiarSonido('ambiente', ev.target.value)}
              >
                <option value="">Ambiente: {nombreAmbiente(base.ambiente)} (por defecto)</option>
                <option value="silencio">Silencio</option>
                {ORDEN_GRUPOS.map((g) => (
                  <optgroup key={g} label={NOMBRE_GRUPO[g]}>
                    {IDS_AMBIENTE.filter((a) => AMBIENTES[a].grupo === g).map((a) => (
                      <option key={a} value={a}>
                        {AMBIENTES[a].nombre}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <select
                className="selector"
                aria-label="Música"
                value={propio.musica ?? ''}
                onChange={(ev) => cambiarSonido('musica', ev.target.value)}
              >
                <option value="">Música: {NOMBRE_MUSICA[base.musica]} (por defecto)</option>
                {ORDEN_MUSICA.map((m) => (
                  <option key={m} value={m}>
                    {NOMBRE_MUSICA[m]}
                  </option>
                ))}
              </select>
            </div>
            {sonido.nota && <p className="tenue pequeno">{sonido.nota}</p>}
          </div>

        </div>
      </div>
      <div className="ficha-juego__jugar" style={{ '--area': colorArea(juego.area) } as CSSProperties}>
        <Boton variante="area" tam="g" ancho icono="jugar" atajo="Intro" sonido="navegar" onClick={jugar}>
          Jugar
        </Boton>
      </div>
    </Pantalla>
  );
}
