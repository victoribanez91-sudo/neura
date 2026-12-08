/**
 * Progreso: el panel de estadísticas. Índice global y por área (comparándote contigo),
 * evolución por juego con tendencia, reflejos, constancia, mejor hora y mejor ambiente, y
 * récords. En pantallas grandes se reparte en varias columnas.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { areaDeJuego } from '../../app/entrenamiento';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { nombreAmbiente } from '../../audio/catalogo';
import { esEleccionAmbiente } from '../../audio/seleccion';
import { JUEGOS, juegoPorId } from '../../juegos/catalogo';
import { AREAS, INFO_AREA } from '../../nucleo/areas';
import { regresionLineal } from '../../nucleo/estadistica';
import { DIAS, MESES_CORTOS, diaSemana, fechaDeClave, fechaMuyCorta, type Franja } from '../../nucleo/fechas';
import { conSigno, entero, milisegundos, minutosTexto, plural } from '../../nucleo/formato';
import type { TipoEntrada } from '../../nucleo/tipos';
import { actividadPorDia } from '../../progreso/actividad';
import {
  evolucionDeJuego,
  indicesDeHace,
  mapaDeCalor,
  rendimientoPorAmbiente,
  rendimientoPorFranja,
  resumenGeneral,
  serieReflejos,
  type Tendencia,
} from '../../progreso/estadisticas';
import { calcularIndices } from '../../progreso/indices';
import { Boton } from '../componentes/Boton';
import { BarrasDivergentes, GraficaLinea, ListaMedidores, MapaCalor, Radar, type SerieLinea } from '../componentes/Graficas';
import { Pantalla } from '../componentes/Pantalla';
import { Icono } from '../Icono';
import { Pictograma } from '../Pictograma';
import { colorArea } from './Juegos';

const NOMBRE_FRANJA_CORTO: Record<Franja, { nombre: string; horas: string }> = {
  madrugada: { nombre: 'Madrugada', horas: '0-6 h' },
  manana: { nombre: 'Mañana', horas: '6-12 h' },
  mediodia: { nombre: 'Mediodía', horas: '12-16 h' },
  tarde: { nombre: 'Tarde', horas: '16-21 h' },
  noche: { nombre: 'Noche', horas: '21-24 h' },
};

const NOMBRE_ENTRADA: Record<TipoEntrada, string> = { raton: 'Ratón', tactil: 'Táctil', teclado: 'Teclado' };
const COLOR_ENTRADA: Record<TipoEntrada, string> = { raton: 'var(--viz-1)', tactil: 'var(--viz-2)', teclado: 'var(--viz-3)' };

const TEXTO_TENDENCIA: Record<Tendencia, string> = {
  subiendo: 'Subiendo',
  estable: 'Estable',
  bajando: 'Bajando',
  'pocos-datos': 'Aún con pocos datos',
};

function Tarjeta({ titulo, subtitulo, clase, children }: { titulo: string; subtitulo?: string; clase?: string; children: ReactNode }) {
  return (
    <section className={'tarjeta panel__tarjeta' + (clase ? ` ${clase}` : '')}>
      <div>
        <h2 className="panel__titulo">{titulo}</h2>
        {subtitulo && <p className="panel__subtitulo">{subtitulo}</p>}
      </div>
      {children}
    </section>
  );
}

export function Estadisticas() {
  const almacen = usarAlmacen();
  const { estado, partidas, revision } = almacen;
  const [juegoElegido, setJuegoElegido] = useState<string | null>(null);

  const d = useMemo(() => {
    const ahora = Date.now();
    const indices = calcularIndices(partidas, areaDeJuego);
    const antes = indicesDeHace(partidas, areaDeJuego, 30, ahora);
    const dias = actividadPorDia(partidas, estado.enfoque);
    const semanas = typeof window !== 'undefined' && window.innerWidth >= 880 ? 26 : 17;
    return {
      indices,
      antes,
      resumen: resumenGeneral(estado, partidas),
      calor: mapaDeCalor(dias, semanas),
      franjas: rendimientoPorFranja(partidas),
      ambientes: rendimientoPorAmbiente(partidas),
      reflejos: serieReflejos(partidas),
      jugados: Array.from(indices.juegos.values()).sort((a, b) => b.partidas - a.partidas),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision]);

  const { indices, antes, resumen } = d;
  const sinDatos = partidas.length === 0;
  const cambioGlobal = indices.global !== null && antes.global !== null ? indices.global - antes.global : null;

  // Evolución del juego elegido (por defecto, el más jugado).
  const idJuego = juegoElegido && indices.juegos.has(juegoElegido) ? juegoElegido : (d.jugados[0]?.juego ?? null);
  const evolucion = useMemo(
    () => (idJuego ? evolucionDeJuego(partidas, idJuego) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idJuego, revision],
  );
  const seriesEvolucion: SerieLinea[] = [];
  if (evolucion && evolucion.puntos.length > 0) {
    seriesEvolucion.push({ id: 'indice', nombre: 'Índice', color: 'var(--viz-1)', puntos: evolucion.puntos.map((p, i) => ({ x: i, y: p.indice })) });
    if (evolucion.tendencia !== 'pocos-datos') {
      const r = regresionLineal(
        evolucion.puntos.map((_, i) => i),
        evolucion.puntos.map((p) => p.indice),
      );
      const ultimo = evolucion.puntos.length - 1;
      seriesEvolucion.push({
        id: 'tendencia',
        nombre: 'Tendencia',
        color: 'var(--viz-gris)',
        apoyo: true,
        puntos: [
          { x: 0, y: r.ordenada },
          { x: ultimo, y: r.ordenada + r.pendiente * ultimo },
        ],
      });
    }
  }

  // Reflejos: una serie por tipo de entrada.
  const seriesReflejos: SerieLinea[] = (['raton', 'tactil', 'teclado'] as TipoEntrada[])
    .map((entrada) => ({
      id: entrada,
      nombre: NOMBRE_ENTRADA[entrada],
      color: COLOR_ENTRADA[entrada],
      puntos: d.reflejos.filter((p) => p.entrada === entrada).map((p) => ({ x: p.fecha, y: p.ms })),
    }))
    .filter((s) => s.puntos.length > 0);

  const records = JUEGOS.map((j) => ({ juego: j, p: estado.juegos[j.id] }))
    .filter((r) => r.p && r.p.partidas > 0)
    .sort((a, b) => b.p!.mejorPuntuacion - a.p!.mejorPuntuacion);

  if (sinDatos) {
    return (
      <Pantalla titulo="Progreso" ancho="estrecha">
        <div className="tarjeta" style={{ display: 'grid', gap: '0.9rem', justifyItems: 'start' }}>
          <Icono nombre="estadisticas" tam={2.2} style={{ color: 'var(--acento)' }} />
          <h2 className="panel__titulo">Aquí verás cómo evolucionas</h2>
          <p className="tenue">
            Índice por área, evolución de cada juego, tiempo de reacción, constancia… Todo se calcula con tus propias
            partidas, así que primero hay que jugar alguna.
          </p>
          <Boton variante="primario" icono="jugar" onClick={() => nav.irAPestana('inicio')}>
            Ir a entrenar
          </Boton>
        </div>
      </Pantalla>
    );
  }

  return (
    <Pantalla titulo="Progreso" subtitulo="Todo comparado contigo: no hay baremos ni otras personas." ancho="ancha">
      <div className="cifras">
        <div className="cifra cifra--principal">
          <span className="cifra__nombre">Índice global</span>
          <span className="cifra__valor">{indices.global === null ? '—' : entero(indices.global)}</span>
          <span className="cifra__nota" data-signo={cambioGlobal === null || cambioGlobal === 0 ? 'igual' : cambioGlobal > 0 ? 'mas' : 'menos'}>
            {cambioGlobal === null ? (
              `Media de ${plural(indices.cobertura, 'área', 'áreas')} con datos, de 0 a 1000`
            ) : (
              <>
                {cambioGlobal !== 0 && <Icono nombre={cambioGlobal > 0 ? 'arriba' : 'abajo'} tam={0.8} grosor={2.6} />}
                {conSigno(cambioGlobal)} en 30 días
              </>
            )}
          </span>
        </div>
        <div className="cifra">
          <span className="cifra__nombre">Racha</span>
          <span className="cifra__valor">{plural(resumen.racha.actual, 'día', 'días')}</span>
          <span className="cifra__nota">Mejor: {plural(resumen.racha.mejor, 'día', 'días')}</span>
        </div>
        <div className="cifra">
          <span className="cifra__nombre">Entrenamiento</span>
          <span className="cifra__valor">{minutosTexto(resumen.minutosJuego)}</span>
          <span className="cifra__nota">{plural(resumen.partidas, 'partida', 'partidas')}</span>
        </div>
        <div className="cifra">
          <span className="cifra__nombre">Enfoque</span>
          <span className="cifra__valor">{minutosTexto(resumen.minutosEnfoque)}</span>
          <span className="cifra__nota">Concentración y respiración</span>
        </div>
        <div className="cifra">
          <span className="cifra__nombre">Sesiones</span>
          <span className="cifra__valor">{entero(resumen.sesiones)}</span>
          <span className="cifra__nota">{plural(resumen.diasActivos, 'día activo', 'días activos')}</span>
        </div>
      </div>

      <div className="panel">
        <Tarjeta titulo="Tus ocho áreas" subtitulo="Índice de cada área ahora y hace un mes." clase="panel__mitad">
          <Radar
            ejes={AREAS.map((a) => ({ clave: a, nombre: INFO_AREA[a].nombre }))}
            ahora={AREAS.map((a) => indices.areas[a])}
            antes={AREAS.map((a) => antes.areas[a])}
            formato={entero}
          />
        </Tarjeta>

        <Tarjeta titulo="Área por área" subtitulo="Cambio en los últimos 30 días." clase="panel__mitad">
          <ListaMedidores
            tope={Math.max(200, ...AREAS.map((a) => indices.areas[a] ?? 0))}
            formato={entero}
            formatoCambio={(v) => entero(Math.abs(v))}
            filas={AREAS.map((a) => {
              const ahora = indices.areas[a];
              const previo = antes.areas[a];
              return {
                clave: a,
                nombre: INFO_AREA[a].nombre,
                icono: a,
                color: colorArea(a),
                valor: ahora,
                cambio: ahora !== null && previo !== null ? ahora - previo : null,
              };
            })}
          />
          <p className="panel__nota">
            El índice (0-1000) resume a qué nivel rindes en los juegos de cada área. Sirve para ver tu propia evolución;
            no mide capacidades ni permite compararse con nadie.
          </p>
        </Tarjeta>

        <section className="tarjeta panel__tarjeta panel__mitad">
          <div className="panel__filtro">
            <div>
              <h2 className="panel__titulo">Evolución por juego</h2>
              <p className="panel__subtitulo">Índice de cada partida clásica, con su línea de tendencia.</p>
            </div>
            <select className="selector" aria-label="Juego" value={idJuego ?? ''} onChange={(e) => setJuegoElegido(e.target.value)}>
              {d.jugados.map((j) => (
                <option key={j.juego} value={j.juego}>
                  {juegoPorId(j.juego)?.nombre ?? j.juego} ({j.partidas})
                </option>
              ))}
            </select>
          </div>
          {evolucion && seriesEvolucion.length > 0 ? (
            <>
              <GraficaLinea
                series={seriesEvolucion}
                formatoY={(v) => entero(v)}
                formatoX={(i) => {
                  const p = evolucion.puntos[Math.round(i)];
                  return p ? fechaMuyCorta(p.fecha) : '';
                }}
                nombreX="Partida"
                descripcion={`Evolución del índice en ${juegoPorId(idJuego ?? '')?.nombre ?? 'el juego'}`}
              />
              <p className="panel__nota" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Icono
                  nombre={evolucion.tendencia === 'subiendo' ? 'tendencia' : evolucion.tendencia === 'bajando' ? 'abajo' : 'menos'}
                  tam={1}
                />
                <span>
                  <strong style={{ color: 'var(--tinta-2)' }}>{TEXTO_TENDENCIA[evolucion.tendencia]}</strong>
                  {evolucion.tendencia !== 'pocos-datos' && ` · ${conSigno(evolucion.pendiente, 1)} puntos por partida`}
                </span>
              </p>
            </>
          ) : (
            <p className="panel__nota">Juega unas partidas clásicas para ver la evolución.</p>
          )}
        </section>

        <Tarjeta
          titulo="Reflejos"
          subtitulo="Mediana diaria de tu tiempo de reacción simple (Rayo). Menos es más rápido."
          clase="panel__mitad"
        >
          {seriesReflejos.length > 0 ? (
            <>
              <GraficaLinea
                series={seriesReflejos}
                formatoY={(v) => milisegundos(v)}
                formatoX={(x) => fechaMuyCorta(x)}
                nombreX="Día"
                descripcion="Tiempo de reacción por día y tipo de entrada"
              />
              <p className="panel__nota">
                Cada forma de responder va por separado: con el dedo, el ratón y el teclado los tiempos no son comparables.
              </p>
            </>
          ) : (
            <p className="panel__nota">
              Aún no hay medidas. Usa el «Medidor de reflejos» de la pantalla de inicio: un minuto al día basta para ver
              cómo cambia.
            </p>
          )}
        </Tarjeta>

        <Tarjeta titulo="Constancia" subtitulo="Minutos de actividad de cada día (juego, enfoque y respiración)." clase="panel__dos-tercios">
          <MapaCalor
            columnas={d.calor}
            nombreDia={(dia) => {
              const ms = fechaDeClave(dia);
              return `${DIAS[diaSemana(ms)]!.slice(0, 3)} ${fechaMuyCorta(ms)}`;
            }}
            nombreMes={(dia) => MESES_CORTOS[parseInt(dia.slice(5, 7), 10) - 1] ?? ''}
          />
        </Tarjeta>

        <Tarjeta titulo="Tu mejor momento" subtitulo="Rendimiento frente a tu media, según la hora." clase="panel__tercio">
          {d.franjas.grupos.length >= 2 ? (
            <>
              <BarrasDivergentes
                formato={(v) => `${conSigno(v, 1)} %`}
                filas={d.franjas.grupos.map((g) => ({
                  clave: g.clave,
                  nombre: NOMBRE_FRANJA_CORTO[g.clave].nombre,
                  nota: `${NOMBRE_FRANJA_CORTO[g.clave].horas} · ${plural(g.partidas, 'partida', 'partidas')}`,
                  valor: g.relativo,
                }))}
              />
              <p className="panel__nota">
                {d.franjas.fiable && d.franjas.mejor
                  ? `Sueles rendir mejor por la ${NOMBRE_FRANJA_CORTO[d.franjas.mejor].nombre.toLowerCase()}.`
                  : 'La diferencia aún es pequeña o hay pocas partidas: tómalo como una pista, no como una conclusión.'}
              </p>
            </>
          ) : (
            <p className="panel__nota">Hace falta jugar a distintas horas (al menos 6 partidas en dos franjas) para poder compararlas.</p>
          )}
        </Tarjeta>

        <Tarjeta titulo="Tu mejor ambiente" subtitulo="Rendimiento frente a tu media, según el sonido de fondo." clase="panel__mitad">
          {d.ambientes.grupos.length >= 2 ? (
            <>
              <BarrasDivergentes
                formato={(v) => `${conSigno(v, 1)} %`}
                filas={d.ambientes.grupos.map((g) => ({
                  clave: g.clave,
                  nombre: esEleccionAmbiente(g.clave) ? nombreAmbiente(g.clave) : g.clave,
                  nota: plural(g.partidas, 'partida', 'partidas'),
                  valor: g.relativo,
                }))}
              />
              <p className="panel__nota">
                {d.ambientes.fiable
                  ? 'Hay diferencia apreciable entre ambientes. Recuerda que cada juego suena distinto por defecto, así que parte puede deberse al juego.'
                  : 'Con estos datos no se puede decir que un ambiente te vaya mejor que otro.'}
              </p>
            </>
          ) : (
            <p className="panel__nota">Cuando hayas jugado con al menos dos ambientes distintos, aquí verás con cuál rindes mejor.</p>
          )}
        </Tarjeta>

        <Tarjeta titulo="Tus mejores marcas" clase="panel__mitad">
          <ul className="records">
            {records.slice(0, 8).map(({ juego, p }) => (
              <li key={juego.id} style={{ ['--area' as string]: colorArea(juego.area) }}>
                <span className="juego-icono" style={{ width: '2.2rem', height: '2.2rem', borderRadius: '0.65rem' }}>
                  <Pictograma juego={juego.id} tam={1.45} />
                </span>
                <span className="records__nombre">{juego.nombre}</span>
                <span className="muy-tenue pequeno num">Nivel {Math.max(1, Math.round(p!.mejorNivel || p!.nivelAdaptativo))}</span>
                <span className="num" style={{ fontWeight: 700, minWidth: '4rem', textAlign: 'right' }}>
                  {entero(p!.mejorPuntuacion)}
                </span>
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <Boton tam="p" icono="trofeo" onClick={() => nav.ir({ p: 'logros' })}>
              Logros y récords
            </Boton>
            <Boton tam="p" icono="calendario" onClick={() => nav.ir({ p: 'informe' })}>
              Informe mensual
            </Boton>
          </div>
        </Tarjeta>
      </div>
    </Pantalla>
  );
}
