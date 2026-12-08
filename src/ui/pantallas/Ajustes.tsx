/**
 * Ajustes: apariencia, calidad gráfica, accesibilidad, entrenamiento y datos.
 */
import { AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { avisar } from '../../app/avisos';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import type { Ajustes as TipoAjustes, Calidad } from '../../datos/esquema';
import { alternarPantallaCompleta, hayPantallaCompleta } from '../../plataforma/ventana';
import { Boton } from '../componentes/Boton';
import { Interruptor, Segmentos } from '../componentes/Controles';
import { Dialogo } from '../componentes/Dialogo';
import { Fila, Pantalla, Seccion } from '../componentes/Pantalla';

const AYUDA_CALIDAD: Record<Calidad, string> = {
  auto: 'Se adapta a tu pantalla y baja un punto si el equipo no va fluido.',
  alta: 'Nítido y ligero: densidad de pantalla hasta ×2.',
  ultra: 'Densidad nativa completa (4K, Retina ×3) y más partículas. Pide una gráfica capaz.',
  ahorro: 'Menos resolución y efectos mínimos: para equipos modestos o para ahorrar batería.',
};

export function Ajustes() {
  const almacen = usarAlmacen();
  const a = almacen.estado.ajustes;
  const [borrar, setBorrar] = useState(false);
  const cambiar = (mutar: (a: TipoAjustes) => void): void => {
    void almacen.cambiarAjustes(mutar, false);
  };

  return (
    <Pantalla titulo="Ajustes" atras ancho="estrecha">
      <Seccion titulo="Apariencia">
        <div className="tarjeta">
          <Fila titulo="Tema" ayuda="El tablero de juego es siempre oscuro, para que todos midan en las mismas condiciones." columna>
            <Segmentos
              etiqueta="Tema"
              valor={a.tema}
              alCambiar={(v) => cambiar((x) => (x.tema = v))}
              opciones={[
                { valor: 'oscuro', texto: 'Oscuro' },
                { valor: 'claro', texto: 'Claro' },
              ]}
            />
          </Fila>
          <Fila titulo="Calidad gráfica" ayuda={AYUDA_CALIDAD[a.calidad]} columna>
            <Segmentos
              etiqueta="Calidad gráfica"
              valor={a.calidad}
              alCambiar={(v) => cambiar((x) => (x.calidad = v))}
              opciones={[
                { valor: 'auto', texto: 'Auto' },
                { valor: 'alta', texto: 'Alta' },
                { valor: 'ultra', texto: 'Ultra 4K' },
                { valor: 'ahorro', texto: 'Ahorro' },
              ]}
            />
          </Fila>
          <Fila titulo="Mostrar fotogramas por segundo" ayuda="Un contador discreto durante las partidas.">
            <Interruptor activo={a.mostrarFps} etiqueta="Mostrar fotogramas por segundo" alCambiar={(v) => cambiar((x) => (x.mostrarFps = v))} />
          </Fila>
          {hayPantallaCompleta() && (
            <Fila titulo="Pantalla completa" ayuda="También con la tecla F11.">
              <Boton tam="p" icono="completa" onClick={() => void alternarPantallaCompleta()}>
                Cambiar
              </Boton>
            </Fila>
          )}
        </div>
      </Seccion>

      <Seccion titulo="Accesibilidad">
        <div className="tarjeta">
          <Fila
            titulo="Modo daltónico"
            ayuda="Paleta segura para daltonismo y una forma distinta por cada color. Ningún juego depende solo del color."
          >
            <Interruptor activo={a.daltonico} etiqueta="Modo daltónico" alCambiar={(v) => cambiar((x) => (x.daltonico = v))} />
          </Fila>
          <Fila titulo="Movimiento" ayuda="«Reducido» quita sacudidas, partículas y transiciones amplias." columna>
            <Segmentos
              etiqueta="Movimiento"
              valor={a.movimiento}
              alCambiar={(v) => cambiar((x) => (x.movimiento = v))}
              opciones={[
                { valor: 'sistema', texto: 'Del sistema' },
                { valor: 'reducido', texto: 'Reducido' },
                { valor: 'completo', texto: 'Completo' },
              ]}
            />
          </Fila>
        </div>
      </Seccion>

      <Seccion titulo="Entrenamiento diario">
        <div className="tarjeta">
          <Fila titulo="Duración de la sesión" columna>
            <Segmentos
              etiqueta="Duración de la sesión"
              valor={String(a.entrenamiento.minutos)}
              alCambiar={(v) => cambiar((x) => (x.entrenamiento.minutos = Number(v) as 10 | 12 | 15))}
              opciones={[
                { valor: '10', texto: '10 min' },
                { valor: '12', texto: '12 min' },
                { valor: '15', texto: '15 min' },
              ]}
            />
          </Fila>
          <Fila titulo="Empezar con un minuto de respiración" ayuda="Respiración en caja 4-4-4-4 para llegar con la mente despejada.">
            <Interruptor
              activo={a.entrenamiento.respiracion}
              etiqueta="Empezar con un minuto de respiración"
              alCambiar={(v) => cambiar((x) => (x.entrenamiento.respiracion = v))}
            />
          </Fila>
          <Fila titulo="Pausa activa a mitad de sesión" ayuda="30 segundos para mover cuello, hombros y descansar la vista.">
            <Interruptor
              activo={a.entrenamiento.pausaActiva}
              etiqueta="Pausa activa a mitad de sesión"
              alCambiar={(v) => cambiar((x) => (x.entrenamiento.pausaActiva = v))}
            />
          </Fila>
        </div>
      </Seccion>

      <Seccion titulo="Datos">
        <div className="tarjeta">
          <Fila titulo="Copias de seguridad" ayuda="Ver, restaurar, exportar e importar tu progreso." alPulsar={() => nav.ir({ p: 'copias' })} />
          <Fila
            titulo="Volver a ver los tutoriales"
            ayuda="La próxima vez que abras cada juego verás su tutorial."
          >
            <Boton
              tam="p"
              onClick={() => {
                void almacen.actualizar((e) => {
                  for (const j of Object.values(e.juegos)) j.tutorialVisto = false;
                });
                avisar('Los tutoriales volverán a salir.', 'ok');
              }}
            >
              Restablecer
            </Boton>
          </Fila>
          <Fila titulo="Borrar todo el progreso" ayuda="Antes se guarda una copia de seguridad, por si te arrepientes.">
            <Boton tam="p" variante="peligro" icono="papelera" onClick={() => setBorrar(true)}>
              Borrar
            </Boton>
          </Fila>
        </div>
      </Seccion>

      <div className="tarjeta">
        <Fila titulo="Acerca de Neura" ayuda="Qué es, qué no es y licencias." alPulsar={() => nav.ir({ p: 'acerca' })} />
      </div>

      <AnimatePresence>
        {borrar && (
          <Dialogo
            titulo="¿Borrar todo el progreso?"
            alCerrar={() => setBorrar(false)}
            acciones={
              <>
                <Boton autoFocus onClick={() => setBorrar(false)}>
                  Cancelar
                </Boton>
                <Boton
                  variante="peligro"
                  icono="papelera"
                  onClick={() => {
                    setBorrar(false);
                    almacen
                      .borrarTodo()
                      .then(() => avisar('Progreso borrado. Hay una copia en «Copias de seguridad».', 'ok', 5000))
                      .catch((e: unknown) => avisar(e instanceof Error ? e.message : 'No se ha podido borrar.', 'mal', 6000));
                  }}
                >
                  Borrar todo
                </Boton>
              </>
            }
          >
            <p>Se borrarán partidas, niveles, rachas y estadísticas de este dispositivo. Tus ajustes se conservan.</p>
            <p>Justo antes se guarda una copia de seguridad que podrás restaurar desde «Copias de seguridad».</p>
          </Dialogo>
        )}
      </AnimatePresence>
    </Pantalla>
  );
}
