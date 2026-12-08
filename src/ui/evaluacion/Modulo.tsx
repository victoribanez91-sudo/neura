/**
 * Evaluación neuropsicológica (solo en el ejecutable de PC): pantalla principal con el
 * perfil, el historial y la referencia externa; el protocolo, y el informe.
 *
 * Este archivo es la única puerta de entrada al módulo y se carga aparte: la versión web y
 * de móvil no lo incluye.
 */
import { AnimatePresence } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { avisar } from '../../app/avisos';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { AVISO_ORIENTATIVO, MOTIVO_MAYORES, NN_JOVENES, WOODS_2015 } from '../../evaluacion/baremos';
import { DIAS_ENTRE_EVALUACIONES, PRUEBAS, diasParaRepetir, edadEn } from '../../evaluacion/protocolo';
import { ORDEN_PRUEBAS, type ReferenciaExterna } from '../../evaluacion/tipos';
import { claveDia, fechaCorta, fechaDeClave } from '../../nucleo/fechas';
import { nuevoId } from '../../nucleo/ids';
import { crearPdfDeImagen } from '../../nucleo/pdf';
import { guardarArchivo, textoDeGuardado } from '../../plataforma/archivos';
import '../estilos/evaluacion.css';
import { Boton } from '../componentes/Boton';
import { Dialogo } from '../componentes/Dialogo';
import { Fila, Pantalla, Seccion } from '../componentes/Pantalla';
import { ALTO_INFORME, ANCHO_INFORME, dibujarInformeNeuro, lienzoABlobJpeg } from './informeNeuro';
import { Protocolo } from './Protocolo';

export interface PropsModulo {
  vista: 'inicio' | 'protocolo' | 'informe';
  id?: string | undefined;
}

export default function ModuloNeuro({ vista, id }: PropsModulo) {
  if (vista === 'protocolo') return <Protocolo />;
  if (vista === 'informe') return <InformeNeuro id={id} />;
  return <InicioNeuro />;
}

/* ───────────────────────────── Pantalla principal ───────────────────────────── */

const INDICES_WAIS = ['ICV', 'IRP', 'IMT', 'IVP'] as const;
const NOMBRE_INDICE: Record<(typeof INDICES_WAIS)[number], string> = {
  ICV: 'Comprensión verbal',
  IRP: 'Razonamiento perceptivo',
  IMT: 'Memoria de trabajo',
  IVP: 'Velocidad de procesamiento',
};

function InicioNeuro() {
  const almacen = usarAlmacen();
  const { perfil, evaluaciones, referencias } = almacen.estado.neuro;
  const [confirmar, setConfirmar] = useState(false);
  const [nuevaRef, setNuevaRef] = useState(false);
  const ahora = Date.now();
  const edad = edadEn(perfil.nacimiento, ahora);
  const faltan = diasParaRepetir(evaluaciones, ahora);
  const perfilCompleto = edad !== null && perfil.estudios !== null;
  const historial = useMemo(() => evaluaciones.slice().sort((a, b) => b.fecha - a.fecha), [evaluaciones]);

  const empezar = (): void => {
    if (faltan > 0) setConfirmar(true);
    else nav.ir({ p: 'neuroProtocolo' });
  };

  let estadoBaremo: string;
  if (!perfilCompleto) estadoBaremo = 'Indica tu fecha de nacimiento y tus años de estudios para activar la comparación.';
  else if (edad < 18) estadoBaremo = 'El baremo empieza en los 18 años: la comparación queda desactivada.';
  else if (edad > NN_JOVENES.edad[1]) estadoBaremo = MOTIVO_MAYORES;
  else if (perfil.estudios! < NN_JOVENES.estudios[0]) estadoBaremo = 'El baremo no incluye a nadie con menos de 8 años de estudios: la comparación queda desactivada.';
  else estadoBaremo = `Comparación activa con el baremo de ${NN_JOVENES.edad[0]} a ${NN_JOVENES.edad[1]} años, ajustado a tus ${edad} años y ${perfil.estudios} años de estudios.`;

  return (
    <Pantalla titulo="Evaluación neuropsicológica" subtitulo="Doce pruebas en orden fijo, separadas de los juegos" atras ancho="estrecha" color="var(--razonamiento)">
      <div className="tarjeta ev-intro">
        <p>
          Una sesión de unos <strong>40 minutos</strong>, sin pausas, con pruebas clásicas de exploración: memoria inmediata y de trabajo, atención, velocidad y
          razonamiento. Hazla descansado, a solas y sin ruido.
        </p>
        <p className="ev-aviso">{AVISO_ORIENTATIVO}.</p>
        <p className="tenue pequeno">
          <strong>Aquí no hay un CI total.</strong> Un cociente intelectual solo sale de una batería completa y baremada, aplicada por un profesional en condiciones
          controladas. Estas pruebas cubren una parte de esas capacidades y en formato digital, así que sumarlas en un único número daría una cifra con apariencia de
          precisión que no tiene.
        </p>
      </div>

      <Seccion titulo="Tu perfil" nota="Para ajustar la comparación">
        <div className="tarjeta">
          <Fila titulo="Fecha de nacimiento" ayuda={edad !== null ? `${edad} años` : 'Los baremos se ajustan por edad.'}>
            <input
              type="date"
              className="ev-campo"
              aria-label="Fecha de nacimiento"
              max={claveDia(ahora)}
              value={perfil.nacimiento ?? ''}
              onChange={(e) => {
                const v = /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) ? e.target.value : null;
                void almacen.actualizar((x) => {
                  x.neuro.perfil.nacimiento = v;
                });
              }}
            />
          </Fila>
          <Fila titulo="Años de estudios" ayuda="Cursos completados desde primaria: ESO, 10; Bachillerato o FP media, 12; grado universitario, 16; máster, 17-18.">
            <input
              type="number"
              className="ev-campo ev-campo--corto"
              aria-label="Años de estudios"
              min={0}
              max={30}
              value={perfil.estudios ?? ''}
              onChange={(e) => {
                const n = e.target.value === '' ? null : Math.max(0, Math.min(30, Math.round(Number(e.target.value))));
                void almacen.actualizar((x) => {
                  x.neuro.perfil.estudios = n !== null && Number.isFinite(n) ? n : null;
                });
              }}
            />
          </Fila>
        </div>
        <p className="tenue pequeno">{estadoBaremo}</p>
      </Seccion>

      <div className="ev-empezar">
        <Boton variante="primario" tam="g" icono="jugar" ancho disabled={!perfilCompleto} onClick={empezar}>
          Empezar la evaluación
        </Boton>
        {faltan > 0 ? (
          <p className="ev-aviso">
            Hiciste la última {faltan === DIAS_ENTRE_EVALUACIONES ? 'hoy' : `hace ${DIAS_ENTRE_EVALUACIONES - faltan} días`}. Se recomienda dejar pasar tres meses: faltan {faltan} días.
          </p>
        ) : (
          <p className="muy-tenue pequeno">Se recomienda repetirla cada tres meses, no antes: la práctica mejora el resultado sin que haya cambiado nada más.</p>
        )}
      </div>

      <Seccion titulo="Historial">
        {historial.length === 0 ? (
          <p className="tenue">Todavía no has hecho ninguna evaluación.</p>
        ) : (
          <div className="tarjeta">
            {historial.map((ev) => (
              <Fila
                key={ev.id}
                titulo={fechaCorta(ev.fecha)}
                ayuda={`${ev.dispositivo.nombre}${ev.antesDeTiempo ? ' · antes de los tres meses' : ''}`}
                alPulsar={() => nav.ir({ p: 'neuroInforme', id: ev.id })}
              />
            ))}
          </div>
        )}
      </Seccion>

      <Seccion titulo="Referencia externa" nota="Un resultado oficial tuyo">
        <p className="tenue pequeno">
          Si un profesional te ha pasado el WAIS, puedes anotar aquí su resultado como punto de partida verificado. Neura lo guarda y lo enseña tal cual: no calcula ni
          estima ningún CI.
        </p>
        {referencias.length > 0 && (
          <div className="tarjeta">
            {referencias
              .slice()
              .sort((a, b) => b.fecha - a.fecha)
              .map((r) => (
                <Fila
                  key={r.id}
                  titulo={`${r.prueba} · ${fechaCorta(r.fecha)}`}
                  ayuda={[...(r.ci !== null ? [`CI total ${r.ci}`] : []), ...Object.entries(r.indices).map(([k, v]) => `${k} ${v}`)].join(' · ') || r.nota}
                >
                  <Boton
                    variante="fantasma"
                    tam="p"
                    onClick={() =>
                      void almacen.actualizar((x) => {
                        x.neuro.referencias = x.neuro.referencias.filter((y) => y.id !== r.id);
                      })
                    }
                  >
                    Quitar
                  </Boton>
                </Fila>
              ))}
          </div>
        )}
        <Boton onClick={() => setNuevaRef(true)}>Añadir un resultado oficial</Boton>
      </Seccion>

      <Seccion titulo="Qué incluye y de dónde salen los baremos">
        <div className="tarjeta ev-fuentes">
          <p>
            <strong>Con comparación poblacional:</strong>{' '}
            {ORDEN_PRUEBAS.filter((p) => PRUEBAS[p].conBaremo)
              .map((p) => PRUEBAS[p].nombre)
              .join(', ')}
            .
          </p>
          <p>
            <strong>Solo contra ti mismo:</strong>{' '}
            {ORDEN_PRUEBAS.filter((p) => !PRUEBAS[p].conBaremo)
              .map((p) => PRUEBAS[p].nombre)
              .join(', ')}
            .
          </p>
          <p className="tenue pequeno">
            Dígitos, Corsi, Letras y números y TMT: {NN_JOVENES.referencia}, datos normativos españoles ajustados por edad y años de estudios. Tiempo de reacción:{' '}
            {WOODS_2015.referencia}, muy orientativo por el retardo de cada equipo. Ninguna de estas pruebas aparece en los juegos diarios, y sus elementos cambian en cada
            evaluación.
          </p>
        </div>
      </Seccion>

      <AnimatePresence>
        {confirmar && (
          <Dialogo
            titulo="Aún no han pasado tres meses"
            alCerrar={() => setConfirmar(false)}
            acciones={
              <>
                <Boton
                  onClick={() => {
                    setConfirmar(false);
                    nav.ir({ p: 'neuroProtocolo' });
                  }}
                >
                  Hacerla de todos modos
                </Boton>
                <Boton variante="primario" onClick={() => setConfirmar(false)}>
                  Esperar
                </Boton>
              </>
            }
          >
            <p className="tenue">
              Faltan {faltan} días para la fecha recomendada. Si la repites antes, lo normal es que salga mejor solo por haberla practicado, y la comparación con la
              anterior pierde valor. El informe indicará que se hizo antes de tiempo.
            </p>
          </Dialogo>
        )}
        {nuevaRef && (
          <FormularioReferencia
            alCerrar={() => setNuevaRef(false)}
            alGuardar={(r) => {
              void almacen.actualizar((x) => {
                x.neuro.referencias.push(r);
              });
              setNuevaRef(false);
            }}
          />
        )}
      </AnimatePresence>
    </Pantalla>
  );
}

function FormularioReferencia({ alCerrar, alGuardar }: { alCerrar(): void; alGuardar(r: ReferenciaExterna): void }) {
  const [prueba, setPrueba] = useState('WAIS-IV');
  const [dia, setDia] = useState('');
  const [ci, setCi] = useState('');
  const [indices, setIndices] = useState<Record<string, string>>({});
  const [nota, setNota] = useState('');
  const numero = (t: string): number | null => {
    const n = Number(t);
    return t.trim() !== '' && Number.isFinite(n) && n >= 40 && n <= 160 ? Math.round(n) : null;
  };
  const valido = /^\d{4}-\d{2}-\d{2}$/.test(dia) && (numero(ci) !== null || Object.values(indices).some((v) => numero(v) !== null));
  const guardar = (): void => {
    const limpios: Record<string, number> = {};
    for (const k of INDICES_WAIS) {
      const n = numero(indices[k] ?? '');
      if (n !== null) limpios[k] = n;
    }
    alGuardar({ id: nuevoId(), dia, fecha: fechaDeClave(dia), prueba, ci: numero(ci), indices: limpios, nota: nota.trim().slice(0, 200) });
  };
  return (
    <Dialogo
      titulo="Resultado oficial"
      alCerrar={alCerrar}
      acciones={
        <>
          <Boton onClick={alCerrar}>Cancelar</Boton>
          <Boton variante="primario" disabled={!valido} onClick={guardar}>
            Guardar
          </Boton>
        </>
      }
    >
      <div className="ev-formulario">
        <p className="tenue pequeno">Copia los datos de tu informe. Se guardan como referencia externa; Neura no los modifica ni calcula nada con ellos.</p>
        <label>
          Prueba
          <select className="selector" value={prueba} onChange={(e) => setPrueba(e.target.value)}>
            <option>WAIS-IV</option>
            <option>WAIS-III</option>
            <option>Otra</option>
          </select>
        </label>
        <label>
          Fecha de la evaluación
          <input type="date" className="ev-campo" value={dia} max={claveDia(Date.now())} onChange={(e) => setDia(e.target.value)} />
        </label>
        <label>
          CI total
          <input className="ev-campo ev-campo--corto" inputMode="numeric" value={ci} onChange={(e) => setCi(e.target.value.replace(/\D/g, '').slice(0, 3))} />
        </label>
        {INDICES_WAIS.map((k) => (
          <label key={k}>
            {NOMBRE_INDICE[k]} ({k})
            <input
              className="ev-campo ev-campo--corto"
              inputMode="numeric"
              value={indices[k] ?? ''}
              onChange={(e) => setIndices((v) => ({ ...v, [k]: e.target.value.replace(/\D/g, '').slice(0, 3) }))}
            />
          </label>
        ))}
        <label>
          Nota (opcional)
          <input className="ev-campo" value={nota} maxLength={200} placeholder="Centro, profesional…" onChange={(e) => setNota(e.target.value)} />
        </label>
      </div>
    </Dialogo>
  );
}

/* ───────────────────────────── Informe ───────────────────────────── */

async function esperarFuente(): Promise<void> {
  try {
    await Promise.all(['500', '600', '700', '800'].map((p) => document.fonts.load(`${p} 40px "Inter Variable"`)));
  } catch {
    // Sin la fuente se dibuja con la del sistema.
  }
}

function InformeNeuro({ id }: { id?: string | undefined }) {
  const almacen = usarAlmacen();
  const { evaluaciones, referencias } = almacen.estado.neuro;
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const ev = evaluaciones.find((e) => e.id === id) ?? evaluaciones.slice().sort((a, b) => b.fecha - a.fecha)[0];
  const datos = useMemo(() => (ev ? { evaluacion: ev, todas: evaluaciones, referencias } : null), [ev, evaluaciones, referencias]);

  useEffect(() => {
    let vivo = true;
    const c = lienzo.current;
    if (!c || !datos) return;
    void esperarFuente().then(() => {
      if (vivo) dibujarInformeNeuro(c, datos, 2);
    });
    return () => {
      vivo = false;
    };
  }, [datos]);

  if (!ev || !datos) {
    return (
      <Pantalla titulo="Informe de la evaluación" atras ancho="estrecha">
        <p className="tenue">No hay ninguna evaluación guardada.</p>
      </Pantalla>
    );
  }

  const exportar = async (): Promise<void> => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await esperarFuente();
      const c = document.createElement('canvas');
      dibujarInformeNeuro(c, datos, 2);
      const jpeg = new Uint8Array(await (await lienzoABlobJpeg(c)).arrayBuffer());
      const pdf = crearPdfDeImagen({ jpeg, anchoPx: c.width, altoPx: c.height, titulo: `Neura · Evaluación neuropsicológica · ${fechaCorta(ev.fecha)}`, fecha: ev.fecha });
      const resultado = await guardarArchivo(`neura-evaluacion-${claveDia(ev.fecha)}.pdf`, pdf, 'application/pdf', { nombre: 'Documento PDF', extensiones: ['pdf'] });
      const t = textoDeGuardado(resultado, 'Informe');
      if (t) avisar(t, 'ok');
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'No se ha podido guardar el informe.', 'mal', 5000);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Pantalla titulo="Informe de la evaluación" subtitulo={fechaCorta(ev.fecha)} atras ancho="ancha" color="var(--razonamiento)">
      <div className="informe">
        <div className="informe__hoja">
          <canvas ref={lienzo} className="informe__lienzo" width={ANCHO_INFORME} height={ALTO_INFORME} role="img" aria-label={`Informe de la evaluación del ${fechaCorta(ev.fecha)}`} />
        </div>
        <div className="informe__lado">
          <div className="tarjeta" style={{ display: 'grid', gap: '0.7rem' }}>
            <h2 className="panel__titulo">Cómo leerlo</h2>
            <p className="tenue">
              Un percentil 60 significa que el resultado iguala o supera al del 60 % de las personas de la muestra de referencia con tu edad y tus estudios. Entre el 25 y
              el 75 está la mitad central de la población.
            </p>
            <p className="ev-aviso">{AVISO_ORIENTATIVO}.</p>
          </div>
          <div className="tarjeta" style={{ display: 'grid', gap: '0.8rem' }}>
            <h2 className="panel__titulo">Guardar</h2>
            <Boton variante="primario" icono="exportar" disabled={ocupado} onClick={() => void exportar()}>
              Exportar a PDF
            </Boton>
            <p className="muy-tenue pequeno">Formato A4. Se genera en tu equipo: no se envía nada a ningún sitio.</p>
          </div>
        </div>
      </div>
    </Pantalla>
  );
}
