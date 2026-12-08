/**
 * Inicio: saludo, racha, lo que toca hoy (evaluación, entrenamiento diario o sesión a
 * medias), retos, medidor de reflejos y accesos rápidos.
 */
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { retosDeHoy, situacionDeHoy } from '../../app/entrenamiento';
import { nav, type Ruta } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { audio } from '../../audio/motor';
import { NOMBRE_FASE } from '../../entrenamiento/ciclo';
import { avanceSesion } from '../../entrenamiento/sesion';
import { JUEGOS, juegoPorId } from '../../juegos/catalogo';
import { claveDia, fechaLarga, saludo } from '../../nucleo/fechas';
import { milisegundos, plural } from '../../nucleo/formato';
import { actividadPorDia, calcularRacha, diaDePartida } from '../../progreso/actividad';
import { Boton } from '../componentes/Boton';
import { Pantalla, Seccion } from '../componentes/Pantalla';
import { Icono, type NombreIcono } from '../Icono';
import { Pictograma } from '../Pictograma';
import { TarjetaJuego, colorArea } from './Juegos';

function Acceso({
  ruta,
  icono,
  titulo,
  texto,
  color,
  marca,
}: {
  ruta: Ruta;
  icono: NombreIcono;
  titulo: string;
  texto: string;
  color: string;
  marca?: ReactNode;
}) {
  return (
    <button
      type="button"
      className="tarjeta tarjeta--pulsable acceso"
      style={{ '--area': color } as CSSProperties}
      onClick={() => {
        void audio.desbloquear();
        audio.efecto('navegar');
        // Las pestañas se abren como pestaña; lo demás se apila encima.
        if (ruta.p === 'inicio' || ruta.p === 'juegos' || ruta.p === 'estadisticas' || ruta.p === 'enfoque' || ruta.p === 'mas') {
          nav.irAPestana(ruta.p);
        } else {
          nav.ir(ruta);
        }
      }}
    >
      <span className="acceso__icono">
        <Icono nombre={icono} tam={1.35} />
      </span>
      <span style={{ display: 'block', minWidth: 0 }}>
        <span className="acceso__titulo" style={{ display: 'block' }}>
          {titulo}
          {marca}
        </span>
        <span className="acceso__texto" style={{ display: 'block' }}>
          {texto}
        </span>
      </span>
    </button>
  );
}

function ChipsDeJuegos({ ids }: { ids: readonly string[] }) {
  return (
    <div className="heroe__juegos">
      {ids.map((id, i) => {
        const juego = juegoPorId(id);
        if (!juego) return null;
        return (
          <span key={`${id}-${i}`} className="pastilla pastilla--area" style={{ '--area': colorArea(juego.area) } as CSSProperties}>
            <Pictograma juego={id} tam={1.05} />
            {juego.nombre}
          </span>
        );
      })}
    </div>
  );
}

export function Inicio() {
  const almacen = usarAlmacen();
  const { estado, partidas, revision } = almacen;
  const dia = claveDia();

  // Todo esto se recalcula solo cuando cambian los datos guardados (o el día).
  const datos = useMemo(() => {
    const racha = calcularRacha(actividadPorDia(partidas, estado.enfoque), dia);
    const hoy = situacionDeHoy(almacen);
    const retos = retosDeHoy(almacen);
    const medidor = partidas.filter((p) => p.juego === 'rayo' && p.modo === 'medidor' && diaDePartida(p) === dia && p.tr).pop();
    const recientes = Object.entries(estado.juegos)
      .filter(([, p]) => p.partidas > 0)
      .sort((a, b) => b[1].ultimaVez - a[1].ultimaVez)
      .map(([id]) => juegoPorId(id))
      .filter((j) => j !== undefined)
      .slice(0, 4);
    return { racha, hoy, retos, medidor, recientes };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, dia]);
  const { racha, hoy, retos, medidor, recientes } = datos;

  const irASesion = (tipo: 'diaria' | 'evaluacion' | 'reto', reto?: string): void => {
    void audio.desbloquear();
    nav.ir({ p: 'sesion', tipo, reto });
  };

  // Lo que toca hoy.
  let heroe: ReactNode;
  if (hoy.enCurso) {
    const avance = avanceSesion(hoy.enCurso);
    heroe = (
      <>
        <div>
          <div className="heroe__sobre">A medias</div>
          <h2 className="heroe__titulo">
            {hoy.enCurso.tipo === 'evaluacion' ? 'Sigue con la evaluación' : hoy.enCurso.tipo === 'reto' ? 'Sigue con el reto' : 'Sigue con el entrenamiento de hoy'}
          </h2>
        </div>
        <p className="heroe__texto">
          Llevas {avance.hechos} de {avance.total} juegos. Se retoma justo donde lo dejaste.
        </p>
        <div className="heroe__acciones">
          <Boton variante="primario" tam="g" icono="jugar" sonido="navegar" onClick={() => irASesion(hoy.enCurso!.tipo, hoy.enCurso!.reto)}>
            Continuar
          </Boton>
        </div>
      </>
    );
  } else if (hoy.necesitaEvaluacion) {
    heroe = (
      <>
        <div>
          <div className="heroe__sobre">Empieza por aquí</div>
          <h2 className="heroe__titulo">Evaluación inicial</h2>
        </div>
        <p className="heroe__texto">
          Ocho pruebas cortas, una por área, en unos 10-12 minutos. Sirve para que el entrenamiento empiece en tu nivel
          y para poder compararte contigo más adelante.
        </p>
        <div className="heroe__acciones">
          <Boton variante="primario" tam="g" icono="jugar" sonido="navegar" onClick={() => irASesion('evaluacion')}>
            Hacer la evaluación
          </Boton>
          <Boton variante="fantasma" onClick={() => nav.irAPestana('juegos')}>
            Prefiero curiosear
          </Boton>
        </div>
      </>
    );
  } else if (hoy.tocaReevaluar) {
    heroe = (
      <>
        <div>
          <div className="heroe__sobre">Fin del ciclo {hoy.situacion?.ciclo ?? ''}</div>
          <h2 className="heroe__titulo">Toca reevaluar</h2>
        </div>
        <p className="heroe__texto">
          Has completado las cuatro semanas. Repite las ocho pruebas para ver qué ha cambiado y empezar el ciclo
          siguiente con los niveles ajustados.
        </p>
        <div className="heroe__acciones">
          <Boton variante="primario" tam="g" icono="jugar" sonido="navegar" onClick={() => irASesion('evaluacion')}>
            Hacer la reevaluación
          </Boton>
          <Boton variante="fantasma" onClick={() => irASesion('diaria')}>
            Hoy solo entrenar
          </Boton>
        </div>
      </>
    );
  } else if (hoy.diaria?.completada) {
    heroe = (
      <>
        <div>
          <div className="heroe__sobre">Hoy</div>
          <h2 className="heroe__titulo">Entrenamiento completado</h2>
        </div>
        <p className="heroe__texto">
          Lo de hoy ya está hecho. Si te apetece más, juega por libre o prueba un reto; mañana habrá sesión nueva.
        </p>
        <ChipsDeJuegos ids={hoy.diaria.pasos.filter((p) => p.tipo === 'juego').map((p) => p.juego!)} />
        <div className="heroe__acciones">
          <Boton tam="g" icono="juegos" sonido="navegar" onClick={() => nav.irAPestana('juegos')}>
            Jugar por libre
          </Boton>
        </div>
      </>
    );
  } else {
    const plan = hoy.plan;
    heroe = (
      <>
        <div>
          <div className="heroe__sobre">{hoy.situacion ? NOMBRE_FASE[hoy.situacion.fase] : 'Hoy'}</div>
          <h2 className="heroe__titulo">Entrenamiento de hoy</h2>
        </div>
        <p className="heroe__texto">{plan.motivo}</p>
        <ChipsDeJuegos ids={plan.pasos.filter((p) => p.tipo === 'juego').map((p) => p.juego!)} />
        <div className="heroe__acciones">
          <Boton variante="primario" tam="g" icono="jugar" sonido="navegar" onClick={() => irASesion('diaria')}>
            Empezar · {plan.minutos} min
          </Boton>
        </div>
      </>
    );
  }

  const sugeridos = recientes.length > 0 ? recientes : JUEGOS.slice(0, 4);

  return (
    <Pantalla>
      <div className="inicio__saludo">
        <div>
          <div className="inicio__fecha">{fechaLarga()}</div>
          <h1 className="inicio__titulo">{saludo()}</h1>
        </div>
        <span className="racha num" data-apagada={racha.actual === 0 ? 'si' : 'no'} title="Días seguidos entrenando">
          <Icono nombre="fuego" tam={1.1} relleno={racha.actual > 0} grosor={racha.actual > 0 ? 0 : 1.75} />
          {racha.actual === 0 ? 'Sin racha' : plural(racha.actual, 'día', 'días')}
        </span>
      </div>

      <div className="heroe">{heroe}</div>

      <div className="rejilla" style={{ '--min': '17.5rem' } as CSSProperties}>
        {retos.map((reto) => {
          const hecho = estado.retos.completados[reto.id] !== undefined;
          return (
            <Acceso
              key={reto.id}
              ruta={{ p: 'sesion', tipo: 'reto', reto: reto.id }}
              icono={reto.tipo === 'finde' ? 'trofeo' : 'diana'}
              titulo={reto.titulo}
              texto={hecho ? 'Superado. Puedes repetirlo.' : reto.objetivo}
              color={reto.tipo === 'finde' ? 'var(--velocidad)' : 'var(--reflejos)'}
              marca={hecho ? <Icono nombre="check" tam={0.95} grosor={2.6} style={{ display: 'inline', marginLeft: '0.4rem', color: 'var(--ok)', verticalAlign: '-0.1rem' }} /> : undefined}
            />
          );
        })}
        {juegoPorId('rayo') && (
          <Acceso
            ruta={{ p: 'jugar', id: 'rayo', opciones: { modo: 'medidor', nivel: 5, variante: 'normal', duracion: 60, tutorial: 'auto' } }}
            icono="rayo"
            titulo="Medidor de reflejos"
            texto={medidor?.tr ? `Hoy: ${milisegundos(medidor.tr.mediana)} de mediana` : 'Un minuto para medir tu tiempo de reacción de hoy'}
            color="var(--reflejos)"
          />
        )}
        <Acceso ruta={{ p: 'enfoque' }} icono="enfoque" titulo="Modo Enfoque" texto="Bloques de concentración con ambiente" color="var(--atencion)" />
        <Acceso ruta={{ p: 'respiracion' }} icono="aire" titulo="Respiración" texto="Un minuto para centrarte" color="var(--flexibilidad)" />
      </div>

      <Seccion titulo={recientes.length > 0 ? 'Tus últimos juegos' : 'Para empezar'}>
        <div className="rejilla" style={{ '--min': '17.5rem' } as CSSProperties}>
          {sugeridos.map((j) => (
            <TarjetaJuego key={j.id} juego={j} progreso={estado.juegos[j.id]} />
          ))}
        </div>
      </Seccion>
    </Pantalla>
  );
}
