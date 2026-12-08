/**
 * Logros y récords: lo conseguido, lo que falta para lo siguiente y las mejores marcas
 * personales (generales y de cada juego).
 */
import { useMemo, type CSSProperties } from 'react';
import { medidasActuales } from '../../app/logros';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { JUEGOS, juegoPorId } from '../../juegos/catalogo';
import { fechaCorta, fechaDeClave } from '../../nucleo/fechas';
import { entero, milisegundos, minutosTexto, plural } from '../../nucleo/formato';
import {
  LOGROS,
  NOMBRE_GRUPO_LOGRO,
  ORDEN_GRUPOS_LOGRO,
  avanceDeLogro,
  calcularRecords,
  logroCumplido,
  textoDeAvance,
  type Logro,
  type MedidasLogros,
} from '../../progreso/logros';
import { audio } from '../../audio/motor';
import { Pantalla, Seccion } from '../componentes/Pantalla';
import { Icono, type NombreIcono } from '../Icono';
import { Pictograma } from '../Pictograma';
import { colorArea } from './Juegos';

const COLOR_GRUPO: Record<Logro['grupo'], string> = {
  constancia: 'var(--reflejos)',
  practica: 'var(--atencion)',
  exploracion: 'var(--razonamiento)',
  dominio: 'var(--velocidad)',
  enfoque: 'var(--flexibilidad)',
};

function TarjetaLogro({ logro, medidas, fecha }: { logro: Logro; medidas: MedidasLogros; fecha: number | undefined }) {
  // Conseguido = anotado en los datos. Si las medidas ya lo cumplen pero aún no se ha
  // anotado (ocurre un instante después), se muestra también como conseguido.
  const conseguido = fecha !== undefined || logroCumplido(logro, medidas);
  const avance = conseguido ? 1 : avanceDeLogro(logro, medidas);
  return (
    <li className="logro" data-estado={conseguido ? 'conseguido' : 'pendiente'} style={{ '--area': COLOR_GRUPO[logro.grupo] } as CSSProperties}>
      <span className="logro__icono">
        <Icono nombre={logro.icono} tam={1.35} />
      </span>
      <div className="logro__cuerpo">
        <div className="logro__nombre">{logro.nombre}</div>
        <div className="logro__texto">{logro.descripcion}</div>
        {conseguido ? (
          <div className="logro__fecha">
            <Icono nombre="check" tam={0.85} grosor={2.6} />
            {fecha !== undefined ? `Conseguido el ${fechaCorta(fecha)}` : 'Conseguido'}
          </div>
        ) : (
          <div className="logro__avance">
            <div className="logro__barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance * 100)} aria-label={`Avance de ${logro.nombre}`}>
              <div className="logro__relleno" style={{ width: `${Math.round(avance * 100)}%` }} />
            </div>
            <span className="logro__cuenta num">{textoDeAvance(logro, medidas)}</span>
          </div>
        )}
      </div>
    </li>
  );
}

function Record({ icono, nombre, valor, nota }: { icono: NombreIcono; nombre: string; valor: string; nota?: string | undefined }) {
  return (
    <div className="record">
      <span className="record__icono">
        <Icono nombre={icono} tam={1.15} />
      </span>
      <span className="record__nombre">{nombre}</span>
      <span className="record__valor num">{valor}</span>
      {nota && <span className="record__nota">{nota}</span>}
    </div>
  );
}

export function Logros() {
  const almacen = usarAlmacen();
  const { estado, partidas, revision } = almacen;

  const { medidas, records } = useMemo(
    () => ({ medidas: medidasActuales(almacen), records: calcularRecords(estado, partidas) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );

  const conseguidos = LOGROS.filter((l) => estado.logros[l.id] !== undefined || logroCumplido(l, medidas));
  const ultimo = LOGROS.filter((l) => estado.logros[l.id] !== undefined).sort((a, b) => estado.logros[b.id]! - estado.logros[a.id]!)[0];
  // El logro pendiente al que más cerca se está: anima más que una lista larga.
  const siguiente = LOGROS.filter((l) => !conseguidos.includes(l))
    .map((l) => ({ logro: l, avance: avanceDeLogro(l, medidas) }))
    .sort((a, b) => b.avance - a.avance)[0];

  const porJuego = JUEGOS.map((j) => ({ juego: j, p: estado.juegos[j.id] })).filter((x) => x.p && x.p.partidas > 0);
  const nombreJuego = (id: string): string => juegoPorId(id)?.nombre ?? id;

  return (
    <Pantalla titulo="Logros y récords" atras ancho="ancha">
      <div className="logros-resumen tarjeta">
        <div className="logros-resumen__cifra">
          <span className="logros-resumen__numero num">{entero(conseguidos.length)}</span>
          <span className="tenue">de {entero(LOGROS.length)} logros</span>
        </div>
        <div className="logros-resumen__barra" role="progressbar" aria-valuemin={0} aria-valuemax={LOGROS.length} aria-valuenow={conseguidos.length} aria-label="Logros conseguidos">
          <div className="logros-resumen__relleno" style={{ width: `${(conseguidos.length / LOGROS.length) * 100}%` }} />
        </div>
        <div className="logros-resumen__notas">
          {ultimo && (
            <span>
              Último: <strong>{ultimo.nombre}</strong> · {fechaCorta(estado.logros[ultimo.id]!)}
            </span>
          )}
          {siguiente && siguiente.avance > 0 && (
            <span>
              Más cerca: <strong>{siguiente.logro.nombre}</strong> · {textoDeAvance(siguiente.logro, medidas)}
            </span>
          )}
          {!ultimo && !siguiente?.avance && <span>Juega tu primera partida para estrenar la lista.</span>}
        </div>
      </div>

      <Seccion titulo="Tus récords">
        <div className="records-rejilla">
          <Record
            icono="trofeo"
            nombre="Mejor partida"
            valor={records.mejorPartida ? entero(records.mejorPartida.puntuacion) : '—'}
            nota={records.mejorPartida ? `${nombreJuego(records.mejorPartida.juego)} · ${fechaCorta(records.mejorPartida.fecha)}` : 'Aún sin partidas clásicas'}
          />
          <Record
            icono="rayo"
            nombre="Reacción más rápida"
            valor={records.reaccion ? milisegundos(records.reaccion.ms) : '—'}
            nota={records.reaccion ? `Mediana en Rayo · ${fechaCorta(records.reaccion.fecha)}` : 'Juega a Rayo para medirla'}
          />
          <Record
            icono="fuego"
            nombre="Aciertos seguidos"
            valor={records.rachaAciertos ? entero(records.rachaAciertos.racha) : '—'}
            nota={records.rachaAciertos ? `${nombreJuego(records.rachaAciertos.juego)} · ${fechaCorta(records.rachaAciertos.fecha)}` : undefined}
          />
          <Record icono="calendario" nombre="Racha de días" valor={plural(records.rachaDias, 'día', 'días')} nota="La más larga hasta ahora" />
          <Record
            icono="reloj"
            nombre="Día más intenso"
            valor={records.mejorDia ? minutosTexto(records.mejorDia.minutos) : '—'}
            nota={records.mejorDia ? fechaCorta(fechaDeClave(records.mejorDia.dia)) : undefined}
          />
          <Record
            icono="escalones"
            nombre="Nivel más alto"
            valor={records.nivel ? `Nivel ${records.nivel.nivel}` : '—'}
            nota={records.nivel ? nombreJuego(records.nivel.juego) : 'En modo adaptativo'}
          />
        </div>
      </Seccion>

      {porJuego.length > 0 && (
        <Seccion titulo="Mejores marcas por juego" nota={plural(porJuego.length, 'juego', 'juegos')}>
          <div className="tarjeta marcas">
            <div className="marcas__cabecera" aria-hidden="true">
              <span>Juego</span>
              <span>Clásico</span>
              <span>Contrarreloj</span>
              <span>Nivel</span>
              <span>Estrellas</span>
            </div>
            {porJuego.map(({ juego, p }) => {
              let estrellas = 0;
              for (const m of Object.values(p!.porNivel)) estrellas += m.estrellas;
              return (
                <button
                  key={juego.id}
                  type="button"
                  className="marcas__fila"
                  style={{ '--area': colorArea(juego.area) } as CSSProperties}
                  onClick={() => {
                    audio.efecto('navegar');
                    nav.ir({ p: 'juego', id: juego.id });
                  }}
                >
                  <span className="marcas__juego">
                    <span className="juego-icono" style={{ width: '2rem', height: '2rem', borderRadius: '0.6rem' }}>
                      <Pictograma juego={juego.id} tam={1.3} />
                    </span>
                    <span className="marcas__nombre">{juego.nombre}</span>
                  </span>
                  <span className="num" data-rotulo="Clásico">
                    {p!.mejorPuntuacion > 0 ? entero(p!.mejorPuntuacion) : '—'}
                  </span>
                  <span className="num" data-rotulo="Contrarreloj">
                    {p!.mejorContrarreloj > 0 ? entero(p!.mejorContrarreloj) : '—'}
                  </span>
                  <span className="num" data-rotulo="Nivel">
                    {p!.mejorNivel > 0 ? Math.floor(p!.mejorNivel) : '—'}
                  </span>
                  <span className="num" data-rotulo="Estrellas">
                    {estrellas > 0 ? (
                      <>
                        <Icono nombre="estrella" tam={0.8} relleno style={{ color: 'var(--velocidad)', verticalAlign: '-0.08em' }} /> {entero(estrellas)}
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </Seccion>
      )}

      {ORDEN_GRUPOS_LOGRO.map((grupo) => {
        const lista = LOGROS.filter((l) => l.grupo === grupo);
        const hechos = lista.filter((l) => conseguidos.includes(l)).length;
        return (
          <Seccion key={grupo} titulo={NOMBRE_GRUPO_LOGRO[grupo]} nota={`${hechos} de ${lista.length}`}>
            <ul className="logros-rejilla">
              {lista.map((l) => (
                <TarjetaLogro key={l.id} logro={l} medidas={medidas} fecha={estado.logros[l.id]} />
              ))}
            </ul>
          </Seccion>
        );
      })}
    </Pantalla>
  );
}
