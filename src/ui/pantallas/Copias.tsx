/**
 * Copias de seguridad: dónde están los datos, copias automáticas y manuales, exportar e
 * importar archivos .neura, pasar el progreso por QR y restaurar.
 *
 * Reglas de esta pantalla (las cumple la capa de datos; aquí solo se explican y se pregunta):
 *  - Importar FUSIONA: añade lo que falta, no duplica y no toca lo que ya hay.
 *  - Los ajustes solo se sustituyen si el usuario lo pide de forma expresa.
 *  - Restaurar sí sustituye, y por eso enseña antes lo que se dejaría de ver y ofrece fusionar.
 *  - Antes de importar, restaurar o borrar se guarda siempre una copia de lo que había.
 */
import { AnimatePresence } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { avisar } from '../../app/avisos';
import { neura, usarAlmacen } from '../../app/nucleo';
import type { AnalisisImportacion } from '../../datos/almacen';
import { BackendTauri } from '../../datos/backendTauri';
import type { InfoCopia } from '../../datos/copias';
import { nombreExportacion } from '../../datos/paquete';
import { claveDia, fechaHora, haceCuanto } from '../../nucleo/fechas';
import { entero, plural, tamanoArchivo } from '../../nucleo/formato';
import { elegirArchivo, guardarArchivo, textoDeGuardado } from '../../plataforma/archivos';
import { esIOS } from '../../plataforma/entorno';
import { Boton } from '../componentes/Boton';
import { Segmentos } from '../componentes/Controles';
import { Dialogo } from '../componentes/Dialogo';
import { Pantalla, Seccion } from '../componentes/Pantalla';
import { EmisorQR, ReceptorQR } from '../componentes/TransferenciaQR';
import { Icono } from '../Icono';

const FILTRO_NEURA = { nombre: 'Copia de Neura', extensiones: ['neura'] };

type AnalisisOk = Extract<AnalisisImportacion, { ok: true }>;

type Abierto =
  | null
  | { tipo: 'importar'; analisis: AnalisisOk; origen: string }
  | { tipo: 'restaurar'; copia: InfoCopia; analisis: AnalisisOk }
  | { tipo: 'borrar-copia'; copia: InfoCopia }
  | { tipo: 'borrar-todo' }
  | { tipo: 'emitir'; datos: Uint8Array }
  | { tipo: 'leer' }
  | { tipo: 'error'; titulo: string; texto: string };

function mensajeDe(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function Copias() {
  const almacen = usarAlmacen();
  const { entorno } = neura();
  const { estado, partidas, revision } = almacen;
  const [copias, setCopias] = useState<InfoCopia[] | null>(null);
  const [ubicacion, setUbicacion] = useState('');
  const [persistente, setPersistente] = useState<boolean | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [abierto, setAbierto] = useState<Abierto>(null);
  const [ajustesDeCopia, setAjustesDeCopia] = useState<'conservar' | 'importar'>('conservar');

  const esPC = almacen.backend.tipo === 'tauri';
  const enNavegador = almacen.backend.tipo === 'indexeddb';

  const recargar = useCallback(() => {
    almacen
      .listarCopias()
      .then(setCopias)
      .catch(() => setCopias([]));
  }, [almacen]);

  useEffect(recargar, [recargar, revision]);

  useEffect(() => {
    almacen.backend
      .ubicacion()
      .then(setUbicacion)
      .catch(() => setUbicacion(''));
    if (enNavegador && navigator.storage?.persisted) {
      navigator.storage
        .persisted()
        .then(setPersistente)
        .catch(() => setPersistente(null));
    }
  }, [almacen, enNavegador]);

  /** Ejecuta una operación mostrando el error si falla (y sin dejar pulsar dos veces). */
  const hacer = async (titulo: string, tarea: () => Promise<void>): Promise<void> => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await tarea();
    } catch (e) {
      setAbierto({ tipo: 'error', titulo, texto: mensajeDe(e) });
    } finally {
      setOcupado(false);
    }
  };

  const exportar = (): Promise<void> =>
    hacer('No se ha podido exportar', async () => {
      const bytes = await almacen.empaquetarActual();
      const resultado = await guardarArchivo(nombreExportacion(claveDia()), bytes, 'application/octet-stream', FILTRO_NEURA);
      if (resultado === 'cancelado') return;
      await almacen.marcarExportacion();
      avisar(textoDeGuardado(resultado, 'Archivo') ?? 'Copia exportada.', 'ok');
    });

  const exportarCopia = (copia: InfoCopia): Promise<void> =>
    hacer('No se ha podido exportar', async () => {
      const bytes = await almacen.leerCopia(copia.id);
      if (!bytes) throw new Error('No se ha encontrado esa copia.');
      const resultado = await guardarArchivo(`neura-${copia.id}.neura`, bytes, 'application/octet-stream', FILTRO_NEURA);
      const texto = textoDeGuardado(resultado, 'Archivo');
      if (texto) avisar(texto, 'ok');
    });

  /** Analiza unos bytes .neura y abre el diálogo de importación (o el de error). */
  const proponerImportacion = async (bytes: Uint8Array, origen: string): Promise<void> => {
    const analisis = await almacen.analizarImportacion(bytes);
    if (!analisis.ok) {
      setAbierto({ tipo: 'error', titulo: 'No se puede importar', texto: analisis.motivo });
      return;
    }
    setAjustesDeCopia('conservar');
    setAbierto({ tipo: 'importar', analisis, origen });
  };

  const importarArchivo = (): Promise<void> =>
    hacer('No se ha podido importar', async () => {
      const archivo = await elegirArchivo(['neura']);
      if (!archivo) return;
      await proponerImportacion(archivo.bytes, archivo.nombre);
    });

  const confirmarImportacion = (analisis: AnalisisOk): Promise<void> =>
    hacer('No se ha podido importar', async () => {
      const resumen = await almacen.importar(analisis.instantanea, { ajustes: ajustesDeCopia });
      setAbierto(null);
      avisar(resumen.partidasNuevas > 0 ? `Importado: ${plural(resumen.partidasNuevas, 'partida nueva', 'partidas nuevas')}.` : 'Importado. No había partidas nuevas.', 'ok', 4500);
    });

  const proponerRestauracion = (copia: InfoCopia): Promise<void> =>
    hacer('No se puede restaurar', async () => {
      const bytes = await almacen.leerCopia(copia.id);
      if (!bytes) throw new Error('No se ha encontrado esa copia.');
      const analisis = await almacen.analizarImportacion(bytes);
      if (!analisis.ok) throw new Error(analisis.motivo);
      setAbierto({ tipo: 'restaurar', copia, analisis });
    });

  const restaurar = (copia: InfoCopia): Promise<void> =>
    hacer('No se ha podido restaurar', async () => {
      await almacen.restaurar(copia.id);
      setAbierto(null);
      avisar('Copia restaurada. Lo que había antes queda guardado en «Antes de restaurar».', 'ok', 5500);
    });

  const pasarPorQR = (): Promise<void> =>
    hacer('No se ha podido preparar el QR', async () => {
      setAbierto({ tipo: 'emitir', datos: await almacen.empaquetarActual() });
    });

  const hayDatos = partidas.length > 0 || estado.enfoque.length > 0;
  const ultimaPartida = partidas.length > 0 ? partidas[partidas.length - 1]!.fecha : 0;

  return (
    <Pantalla titulo="Copias de seguridad" subtitulo="Tu progreso se guarda solo. Aquí puedes sacarlo, traerlo y recuperarlo." atras ancho="estrecha">
      {almacen.soloLectura && (
        <p className="aviso-caja">
          <Icono nombre="aviso" tam={1.1} />
          <span>Estos datos se guardaron con una versión más nueva de Neura. Se muestran, pero no se modifican: actualiza la app para seguir.</span>
        </p>
      )}
      {entorno.sinGuardado && (
        <p className="aviso-caja">
          <Icono nombre="aviso" tam={1.1} />
          <span>
            Este navegador no deja guardar datos (¿ventana privada?). Puedes jugar, pero el progreso se perderá al cerrar. Exporta una copia antes de salir.
          </span>
        </p>
      )}
      {entorno.aviso && (
        <p className="aviso-caja">
          <Icono nombre="aviso" tam={1.1} />
          <span>{entorno.aviso}</span>
        </p>
      )}

      <div className="tarjeta copias-estado">
        <span className="copias-estado__icono">
          <Icono nombre="escudo" tam={1.6} />
        </span>
        <div className="copias-estado__texto">
          <div className="copias-estado__titulo">{hayDatos ? `${plural(partidas.length, 'partida guardada', 'partidas guardadas')}` : 'Aún no hay nada que guardar'}</div>
          <div className="tenue pequeno">
            {ultimaPartida > 0 && <>Última partida: {haceCuanto(ultimaPartida)}. </>}
            {estado.copias.ultimaAutomatica > 0 ? <>Última copia automática: {haceCuanto(estado.copias.ultimaAutomatica)}.</> : hayDatos && 'La primera copia automática se hará al terminar la próxima partida.'}
          </div>
          {ubicacion && (
            <div className="muy-tenue pequeno copias-estado__ruta" title={ubicacion}>
              {esPC ? 'Carpeta: ' : 'Lugar: '}
              {ubicacion}
            </div>
          )}
        </div>
        {esPC && almacen.backend instanceof BackendTauri && (
          <Boton tam="p" onClick={() => void (almacen.backend as BackendTauri).abrirCarpeta().catch((e) => avisar(mensajeDe(e), 'mal'))}>
            Abrir carpeta
          </Boton>
        )}
      </div>

      {enNavegador && (
        <div className="tarjeta" style={{ display: 'grid', gap: '0.6rem' }}>
          <strong>{esIOS() ? 'En el iPhone, tus datos viven dentro de la app' : 'En el navegador, tus datos viven en este navegador'}</strong>
          <p className="tenue pequeno">
            {esIOS()
              ? 'Si borras el icono de Neura de la pantalla de inicio, o los datos de sitios web de Safari, el progreso se pierde. Exporta una copia de vez en cuando y guárdala en Archivos o en iCloud: con ella lo recuperas todo.'
              : 'Si borras los datos de navegación de este sitio, el progreso se pierde. Exporta una copia de vez en cuando y guárdala donde quieras: con ella lo recuperas todo.'}
          </p>
          <p className="muy-tenue pequeno">
            {estado.copias.ultimaExportacion > 0 ? `Última exportación: ${haceCuanto(estado.copias.ultimaExportacion)}.` : 'Todavía no has exportado ninguna copia.'}
            {persistente === true && ' El sistema tiene orden de no borrar estos datos por falta de espacio.'}
          </p>
          {persistente === false && (
            <div>
              <Boton
                tam="p"
                onClick={() => {
                  void navigator.storage
                    ?.persist?.()
                    .then((ok) => {
                      setPersistente(ok);
                      avisar(ok ? 'Hecho: el sistema no borrará estos datos por falta de espacio.' : 'El sistema no lo ha concedido. Instala Neura en la pantalla de inicio y vuelve a probar.', ok ? 'ok' : 'normal', 5000);
                    })
                    .catch(() => undefined);
                }}
              >
                Pedir que no se borren por falta de espacio
              </Boton>
            </div>
          )}
        </div>
      )}

      <Seccion titulo="Sacar y traer tu progreso">
        <div className="copias-acciones">
          <Boton icono="exportar" disabled={ocupado || !hayDatos} onClick={() => void exportar()}>
            Exportar archivo
          </Boton>
          <Boton icono="importar" disabled={ocupado || almacen.soloLectura} onClick={() => void importarArchivo()}>
            Importar archivo
          </Boton>
          <Boton icono="qr" disabled={ocupado || !hayDatos} onClick={() => void pasarPorQR()}>
            Pasar con QR
          </Boton>
          <Boton icono="qr" disabled={ocupado || almacen.soloLectura} onClick={() => setAbierto({ tipo: 'leer' })}>
            Leer QR
          </Boton>
        </div>
        <p className="muy-tenue pequeno">
          El archivo <strong>.neura</strong> lleva todo: partidas, niveles, récords, logros y ajustes. Sirve para pasar de PC a iPhone y al revés. Al importar se
          fusiona con lo que ya tengas: no se duplica nada y nunca se pierde lo más reciente.
        </p>
      </Seccion>

      <Seccion
        titulo="Copias guardadas"
        nota={copias ? plural(copias.length, 'copia', 'copias') : undefined}
      >
        <div className="tarjeta copias-lista">
          {copias === null && <p className="tenue pequeno">Cargando…</p>}
          {copias && copias.length === 0 && <p className="tenue pequeno">Aún no hay copias. Neura hace una cada día que juegas, sin que tengas que acordarte.</p>}
          {copias?.map((c) => (
            <div key={c.id} className="copia">
              <div className="copia__texto">
                <div className="copia__nombre">{c.etiqueta}</div>
                <div className="muy-tenue pequeno num">
                  {fechaHora(c.creada)} · {tamanoArchivo(c.bytes)}
                </div>
              </div>
              <div className="copia__botones">
                <Boton tam="p" disabled={ocupado || almacen.soloLectura} onClick={() => void proponerRestauracion(c)}>
                  Restaurar
                </Boton>
                <Boton tam="p" variante="fantasma" icono="exportar" aria-label={`Exportar ${c.etiqueta}`} title="Exportar esta copia" disabled={ocupado} onClick={() => void exportarCopia(c)} />
                {c.tipo === 'manual' && (
                  <Boton tam="p" variante="fantasma" icono="papelera" aria-label={`Borrar ${c.etiqueta}`} title="Borrar esta copia" disabled={ocupado} onClick={() => setAbierto({ tipo: 'borrar-copia', copia: c })} />
                )}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <Boton
            tam="p"
            icono="mas"
            disabled={ocupado || !hayDatos || almacen.soloLectura}
            onClick={() =>
              void hacer('No se ha podido crear la copia', async () => {
                await almacen.crearCopiaManual();
                avisar('Copia creada.', 'ok');
              })
            }
          >
            Crear copia ahora
          </Boton>
          <span className="muy-tenue pequeno">
            {esPC ? 'Se conservan las 30 últimas copias diarias y una por mes.' : 'Se conservan las 10 últimas copias diarias.'}
          </span>
        </div>
      </Seccion>

      <Seccion titulo="Empezar de cero">
        <div className="tarjeta" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.8rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="tenue pequeno" style={{ flex: '1 1 14rem' }}>
            Borra partidas, niveles, récords y logros. Los ajustes se conservan y antes se guarda una copia, por si te arrepientes.
          </span>
          <Boton variante="peligro" tam="p" disabled={ocupado || !hayDatos || almacen.soloLectura} onClick={() => setAbierto({ tipo: 'borrar-todo' })}>
            Borrar todos los datos
          </Boton>
        </div>
      </Seccion>

      <AnimatePresence>
        {abierto?.tipo === 'importar' && (
          <Dialogo
            key="importar"
            titulo="Importar copia"
            alCerrar={() => setAbierto(null)}
            acciones={
              <>
                <Boton variante="fantasma" onClick={() => setAbierto(null)}>
                  Cancelar
                </Boton>
                <Boton variante="primario" disabled={ocupado} onClick={() => void confirmarImportacion(abierto.analisis)}>
                  Importar y fusionar
                </Boton>
              </>
            }
          >
            <ResumenImportacion analisis={abierto.analisis} ultimaLocal={ultimaPartida} />
            <span className="pequeno" style={{ fontWeight: 600, color: 'var(--tinta-2)' }}>
              Ajustes (tema, sonido, entrenamiento…)
            </span>
            <Segmentos<'conservar' | 'importar'>
              etiqueta="Ajustes"
              valor={ajustesDeCopia}
              alCambiar={setAjustesDeCopia}
              opciones={[
                { valor: 'conservar', texto: 'Conservar los de aquí' },
                { valor: 'importar', texto: 'Usar los de la copia' },
              ]}
            />
            {ajustesDeCopia === 'importar' && abierto.analisis.resumen.ajustes === 'mas-antiguos' && (
              <p className="aviso-caja">
                <Icono nombre="aviso" tam={1.05} />
                <span>Los ajustes de la copia son más antiguos que los de este dispositivo.</span>
              </p>
            )}
            <p className="muy-tenue pequeno">Antes de importar se guarda una copia de lo que hay ahora.</p>
          </Dialogo>
        )}

        {abierto?.tipo === 'restaurar' && (
          <Dialogo
            key="restaurar"
            titulo="Restaurar copia"
            alCerrar={() => setAbierto(null)}
            acciones={
              <>
                <Boton variante="fantasma" onClick={() => setAbierto(null)}>
                  Cancelar
                </Boton>
                <Boton
                  disabled={ocupado}
                  onClick={() => {
                    setAjustesDeCopia('conservar');
                    setAbierto({ tipo: 'importar', analisis: abierto.analisis, origen: abierto.copia.etiqueta });
                  }}
                >
                  Fusionar
                </Boton>
                <Boton variante="primario" disabled={ocupado} onClick={() => void restaurar(abierto.copia)}>
                  Restaurar
                </Boton>
              </>
            }
          >
            <p>
              Tu progreso actual se <strong>sustituirá</strong> por el de la copia «{abierto.copia.etiqueta}» del {fechaHora(abierto.copia.creada)}, que tiene{' '}
              {plural(abierto.analisis.instantanea.partidas.length, 'partida', 'partidas')}.
            </p>
            <PerdidaAlRestaurar analisis={abierto.analisis} actuales={partidas.length} />
            <p className="muy-tenue pequeno">
              Antes se guarda una copia de lo que hay ahora («Antes de restaurar»), así que se puede deshacer. Si prefieres juntar las dos cosas sin perder nada, elige
              «Fusionar».
            </p>
          </Dialogo>
        )}

        {abierto?.tipo === 'borrar-copia' && (
          <Dialogo
            key="borrar-copia"
            titulo="Borrar copia"
            alCerrar={() => setAbierto(null)}
            acciones={
              <>
                <Boton variante="fantasma" onClick={() => setAbierto(null)}>
                  Cancelar
                </Boton>
                <Boton
                  variante="peligro"
                  disabled={ocupado}
                  onClick={() =>
                    void hacer('No se ha podido borrar', async () => {
                      await almacen.borrarCopia(abierto.copia.id);
                      setAbierto(null);
                      avisar('Copia borrada.');
                    })
                  }
                >
                  Borrar
                </Boton>
              </>
            }
          >
            <p>
              Se borrará la copia manual del {fechaHora(abierto.copia.creada)}. Tu progreso actual no cambia. Esto no se puede deshacer.
            </p>
          </Dialogo>
        )}

        {abierto?.tipo === 'borrar-todo' && (
          <Dialogo
            key="borrar-todo"
            titulo="¿Borrar todos los datos?"
            alCerrar={() => setAbierto(null)}
            acciones={
              <>
                <Boton variante="fantasma" autoFocus onClick={() => setAbierto(null)}>
                  Cancelar
                </Boton>
                <Boton
                  variante="peligro"
                  disabled={ocupado}
                  onClick={() =>
                    void hacer('No se han podido borrar los datos', async () => {
                      await almacen.borrarTodo();
                      setAbierto(null);
                      avisar('Datos borrados. Hay una copia en «Antes de borrar los datos».', 'normal', 5500);
                    })
                  }
                >
                  Borrar todo
                </Boton>
              </>
            }
          >
            <p>
              Se borrarán tus {plural(partidas.length, 'partida', 'partidas')}, los niveles, los récords, los logros y el plan de entrenamiento. Los ajustes se conservan.
            </p>
            <p>Antes se guarda una copia de seguridad: podrás restaurarla desde esta misma pantalla.</p>
          </Dialogo>
        )}

        {abierto?.tipo === 'emitir' && <EmisorQR key="emitir" datos={abierto.datos} alCerrar={() => setAbierto(null)} />}

        {abierto?.tipo === 'leer' && (
          <ReceptorQR
            key="leer"
            alCerrar={() => setAbierto(null)}
            alCompletar={(bytes) => {
              void proponerImportacion(bytes, 'QR').catch((e) => setAbierto({ tipo: 'error', titulo: 'No se puede importar', texto: mensajeDe(e) }));
            }}
          />
        )}

        {abierto?.tipo === 'error' && (
          <Dialogo
            key="error"
            titulo={abierto.titulo}
            alCerrar={() => setAbierto(null)}
            acciones={
              <Boton variante="primario" autoFocus onClick={() => setAbierto(null)}>
                Entendido
              </Boton>
            }
          >
            <p>{abierto.texto}</p>
            <p className="muy-tenue pequeno">No se ha modificado nada.</p>
          </Dialogo>
        )}
      </AnimatePresence>
    </Pantalla>
  );
}

/** Qué traería una copia, dicho en claro. */
function ResumenImportacion({ analisis, ultimaLocal }: { analisis: AnalisisOk; ultimaLocal: number }) {
  const r = analisis.resumen;
  const nada = r.partidasNuevas === 0 && r.sesionesNuevas === 0 && r.enfoqueNuevo === 0 && r.evaluacionesNuevas === 0 && r.logrosNuevos === 0;
  const lineas: string[] = [];
  if (r.partidasNuevas > 0) lineas.push(plural(r.partidasNuevas, 'partida nueva', 'partidas nuevas'));
  if (r.sesionesNuevas > 0) lineas.push(plural(r.sesionesNuevas, 'sesión de entrenamiento', 'sesiones de entrenamiento'));
  if (r.enfoqueNuevo > 0) lineas.push(plural(r.enfoqueNuevo, 'bloque de enfoque o respiración', 'bloques de enfoque o respiración'));
  if (r.evaluacionesNuevas > 0) lineas.push(plural(r.evaluacionesNuevas, 'evaluación', 'evaluaciones'));
  if (r.logrosNuevos > 0) lineas.push(plural(r.logrosNuevos, 'logro', 'logros'));
  return (
    <>
      <p>
        Copia del <strong>{fechaHora(analisis.fecha)}</strong>
        {analisis.origen ? ` creada en «${analisis.origen.nombre}»` : ''}.
      </p>
      {nada ? (
        <p>No trae nada que no tengas ya: tu progreso está al día.</p>
      ) : (
        <>
          <p>Se añadirá a lo que ya tienes:</p>
          <ul className="copias-resumen">
            {lineas.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </>
      )}
      {r.partidasRepetidas > 0 && <p className="muy-tenue pequeno">{plural(r.partidasRepetidas, 'partida ya la tenías', 'partidas ya las tenías')}: no se duplican.</p>}
      <p className="muy-tenue pequeno">
        Después tendrás {plural(r.totalTrasFusion, 'partida', 'partidas')} en total.
        {r.ultimaImportada > 0 && r.ultimaImportada < ultimaLocal && ' Esta copia es anterior a tu última partida aquí: solo se añade lo que falte, y nada de lo tuyo se toca.'}
      </p>
    </>
  );
}

/** Al restaurar una copia más antigua que lo actual, lo que se dejaría de ver. */
function PerdidaAlRestaurar({ analisis, actuales }: { analisis: AnalisisOk; actuales: number }) {
  const r = analisis.resumen;
  // Partidas que hay aquí y no están en la copia.
  const soloAqui = actuales - r.partidasRepetidas;
  if (soloAqui <= 0) return null;
  return (
    <p className="aviso-caja">
      <Icono nombre="aviso" tam={1.05} />
      <span>
        Esa copia es más antigua que tu progreso actual: dejarías de ver {entero(soloAqui)} {soloAqui === 1 ? 'partida que has jugado' : 'partidas que has jugado'} después.
      </span>
    </p>
  );
}
