/**
 * Mezclador: volumen de cada capa, ambientes (con favoritos), música, temporizador de
 * apagado y tonos binaurales (opcionales y explicados con honestidad).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { usarAlmacen } from '../../app/nucleo';
import {
  AMBIENTES,
  DESCRIPCION_MUSICA,
  NOMBRE_GRUPO,
  NOMBRE_MUSICA,
  ORDEN_GRUPOS,
  ORDEN_MUSICA,
} from '../../audio/catalogo';
import { audio } from '../../audio/motor';
import { IDS_AMBIENTE, type IdAmbiente } from '../../audio/tipos';
import type { AjustesSonido } from '../../datos/esquema';
import { reloj } from '../../nucleo/fechas';
import { esIOS } from '../../plataforma/entorno';
import { Deslizador, Interruptor, Segmentos } from '../componentes/Controles';
import { Fila, Pantalla, Seccion } from '../componentes/Pantalla';
import { Icono } from '../Icono';

const TEMPORIZADORES = [15, 30, 45, 60];

/** Estado del motor de audio (ambiente y música que suenan, temporizador). */
function usarAudio(): void {
  useSyncExternalStore(audio.suscribir, audio.leerVersion);
}

function BotonAmbiente({ id, sonando, favorito, alFavorito }: { id: IdAmbiente; sonando: boolean; favorito: boolean; alFavorito(): void }) {
  const info = AMBIENTES[id];
  return (
    <div className="ambiente" role="group" aria-label={info.nombre} data-sonando={sonando ? 'si' : 'no'}>
      <button
        type="button"
        style={{ gridColumn: 1, gridRow: '1 / span 2', textAlign: 'left', minHeight: '2.75rem' }}
        aria-pressed={sonando}
        onClick={() => {
          void audio.desbloquear();
          audio.ponerAmbiente(sonando ? 'silencio' : id, 1.5);
        }}
      >
        <span className="ambiente__nombre">
          {info.nombre}
          {sonando && (
            <span className="ondas" aria-label="Sonando">
              <span />
              <span />
              <span />
            </span>
          )}
        </span>
        <span className="ambiente__texto" style={{ display: 'block' }}>
          {info.descripcion}
        </span>
      </button>
      <button
        type="button"
        className="ambiente__favorito"
        aria-pressed={favorito}
        aria-label={favorito ? `Quitar ${info.nombre} de favoritos` : `Añadir ${info.nombre} a favoritos`}
        onClick={alFavorito}
      >
        <Icono nombre="estrella" tam={1.15} relleno={favorito} />
      </button>
    </div>
  );
}

export function Sonido() {
  const almacen = usarAlmacen();
  usarAudio();
  const s = almacen.estado.ajustes.sonido;
  const cambiar = (mutar: (s: AjustesSonido) => void): void => {
    void almacen.cambiarAjustes((a) => mutar(a.sonido));
  };

  // El temporizador de apagado se repinta cada segundo mientras está activo.
  const [, setTic] = useState(0);
  const restante = audio.restanteTemporizador();
  useEffect(() => {
    if (restante === null) return;
    const id = window.setInterval(() => setTic((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [restante === null]);

  const favoritos = IDS_AMBIENTE.filter((a) => s.favoritos.includes(a));
  const alternarFavorito = (id: IdAmbiente): void => {
    audio.efecto('toque');
    cambiar((x) => {
      x.favoritos = x.favoritos.includes(id) ? x.favoritos.filter((f) => f !== id) : [...x.favoritos, id];
    });
  };
  const ambiente = (id: IdAmbiente) => (
    <BotonAmbiente
      key={id}
      id={id}
      sonando={audio.ambiente === id}
      favorito={s.favoritos.includes(id)}
      alFavorito={() => alternarFavorito(id)}
    />
  );

  return (
    <Pantalla titulo="Sonido" subtitulo="Tres capas con volumen propio: ambiente, música y efectos." atras>
      <div className="tarjeta">
        <Fila titulo="Silenciar todo" ayuda="Apaga el sonido de la app sin perder tus volúmenes.">
          <Interruptor activo={s.silencio} etiqueta="Silenciar todo" alCambiar={(v) => cambiar((x) => (x.silencio = v))} />
        </Fila>
        <div style={{ display: 'grid', gap: '0.1rem', paddingTop: '0.6rem', opacity: s.silencio ? 0.45 : 1 }}>
          <Deslizador etiqueta="General" valor={s.maestro} alCambiar={(v) => cambiar((x) => (x.maestro = v))} />
          <Deslizador etiqueta="Ambiente" valor={s.ambiente} alCambiar={(v) => cambiar((x) => (x.ambiente = v))} />
          <Deslizador etiqueta="Música" valor={s.musica} alCambiar={(v) => cambiar((x) => (x.musica = v))} />
          <Deslizador
            etiqueta="Efectos"
            valor={s.efectos}
            alCambiar={(v) => {
              cambiar((x) => (x.efectos = v));
              audio.efecto('acierto');
            }}
          />
        </div>
      </div>

      {favoritos.length > 0 && (
        <Seccion titulo="Tus favoritos">
          <div className="ambientes">{favoritos.map(ambiente)}</div>
        </Seccion>
      )}

      {ORDEN_GRUPOS.map((g) => (
        <Seccion key={g} titulo={NOMBRE_GRUPO[g]} nota={g === ORDEN_GRUPOS[0] ? 'Toca uno para escucharlo' : undefined}>
          <div className="ambientes">{IDS_AMBIENTE.filter((a) => AMBIENTES[a].grupo === g).map(ambiente)}</div>
        </Seccion>
      ))}

      <Seccion titulo="Música adaptativa" nota="Generada al momento: nunca se repite">
        <div className="ambientes">
          {ORDEN_MUSICA.filter((m) => m !== 'ninguna').map((m) => {
            const sonando = audio.musica === m;
            return (
              <button
                key={m}
                type="button"
                className="ambiente"
                aria-pressed={sonando}
                onClick={() => {
                  void audio.desbloquear();
                  audio.parametrosMusica({ intensidad: 0.6, tension: 0, bpm: 112 });
                  audio.ponerMusica(sonando ? 'ninguna' : m);
                }}
              >
                <span className="ambiente__nombre">
                  {NOMBRE_MUSICA[m]}
                  {sonando && (
                    <span className="ondas" aria-label="Sonando">
                      <span />
                      <span />
                      <span />
                    </span>
                  )}
                </span>
                <span className="ambiente__texto">{DESCRIPCION_MUSICA[m]}</span>
              </button>
            );
          })}
        </div>
        <p className="muy-tenue pequeno">
          En las partidas la música sigue al juego: gana capas con tu racha y la dificultad, y se tensa en los últimos diez
          segundos.
        </p>
      </Seccion>

      <Seccion titulo="Temporizador de apagado" nota={restante !== null ? `Se apaga en ${reloj(restante)}` : undefined}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button type="button" className="pastilla" aria-pressed={restante === null} onClick={() => audio.temporizador(null)}>
            Sin temporizador
          </button>
          {TEMPORIZADORES.map((min) => (
            <button key={min} type="button" className="pastilla" onClick={() => audio.temporizador(min)}>
              {min} min
            </button>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Tonos binaurales (opcional)">
        <div className="tarjeta">
          <Fila
            titulo="Añadir un tono de fondo"
            ayuda="Un zumbido grave y constante bajo el ambiente. Desactivado por defecto."
          >
            <Interruptor
              activo={s.binaural.activo}
              etiqueta="Tonos binaurales"
              alCambiar={(v) => {
                void audio.desbloquear();
                cambiar((x) => (x.binaural.activo = v));
              }}
            />
          </Fila>
          {s.binaural.activo && (
            <div style={{ display: 'grid', gap: '0.8rem', paddingTop: '0.8rem' }}>
              <div className="aviso-caja">
                <Icono nombre="auriculares" tam={1.2} />
                <span>
                  {s.binaural.tipo === 'binaural'
                    ? 'El modo binaural solo funciona con auriculares (cada oído recibe un tono distinto). '
                    : 'El modo isocrónico funciona también con altavoces. '}
                  La evidencia científica sobre sus efectos es limitada y los resultados son dispares: úsalos solo si te
                  resultan agradables. No son un tratamiento.
                </span>
              </div>
              <Segmentos
                etiqueta="Tipo de tono"
                valor={s.binaural.tipo}
                alCambiar={(v) => cambiar((x) => (x.binaural.tipo = v))}
                opciones={[
                  { valor: 'binaural', texto: 'Binaural' },
                  { valor: 'isocronico', texto: 'Isocrónico' },
                ]}
              />
              <Segmentos
                etiqueta="Ritmo"
                valor={String(s.binaural.ritmo)}
                alCambiar={(v) => cambiar((x) => (x.binaural.ritmo = Number(v)))}
                opciones={[
                  { valor: '6', texto: '6 Hz · calma' },
                  { valor: '10', texto: '10 Hz · relajado' },
                  { valor: '15', texto: '15 Hz · atento' },
                ]}
              />
              <Deslizador etiqueta="Volumen" valor={s.binaural.volumen} alCambiar={(v) => cambiar((x) => (x.binaural.volumen = v))} />
            </div>
          )}
        </div>
      </Seccion>

      {esIOS() && (
        <Seccion titulo="iPhone">
          <div className="tarjeta">
            <Fila
              titulo="Respetar el interruptor de silencio"
              ayuda="Si lo activas, Neura no sonará con el iPhone en silencio. Por defecto suena siempre, como una app de música."
            >
              <Interruptor
                activo={s.respetarSilencio}
                etiqueta="Respetar el interruptor de silencio"
                alCambiar={(v) => cambiar((x) => (x.respetarSilencio = v))}
              />
            </Fila>
          </div>
        </Seccion>
      )}
    </Pantalla>
  );
}
