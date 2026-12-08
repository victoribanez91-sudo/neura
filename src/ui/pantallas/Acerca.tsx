/**
 * Acerca de Neura: qué es y qué no es (sin promesas), qué pasa con tus datos, atajos de
 * teclado, cómo instalarla en el iPhone, y créditos y licencias.
 */
import { VERSION_APP } from '../../app/nucleo';
import { JUEGOS } from '../../juegos/catalogo';
import { esIOS, esInstalada, esTauri } from '../../plataforma/entorno';
import { Pantalla, Seccion } from '../componentes/Pantalla';
import { Logo } from '../Icono';

const LICENCIAS: ReadonlyArray<readonly [nombre: string, uso: string, licencia: string]> = [
  ['Inter', 'Tipografía', 'SIL Open Font License 1.1'],
  ['PixiJS', 'Gráficos de los juegos', 'MIT'],
  ['React', 'Interfaz', 'MIT'],
  ['Motion (Framer Motion)', 'Animaciones de la interfaz', 'MIT'],
  ['Dexie', 'Guardado en el navegador', 'Apache 2.0'],
  ['Tauri', 'Ejecutable de Windows', 'MIT / Apache 2.0'],
  ['QR Code Generator', 'Códigos QR', 'MIT'],
  ['jsQR', 'Lectura de códigos QR', 'Apache 2.0'],
];

const ATAJOS: ReadonlyArray<readonly [tecla: string, que: string]> = [
  ['Esc', 'Volver a la pantalla anterior; durante una partida, pausar'],
  ['F11', 'Pantalla completa (en el programa de Windows)'],
  ['Tab y Mayús + Tab', 'Moverse por los botones'],
  ['Intro o Espacio', 'Pulsar el botón enfocado'],
  ['Espacio', 'En el modo Enfoque, pausar y seguir'],
];

export function Acerca() {
  return (
    <Pantalla titulo="Acerca de Neura" atras ancho="estrecha">
      <div className="tarjeta acerca-cabeza">
        <Logo tam={3.6} />
        <div>
          <div className="acerca-cabeza__nombre">Neura</div>
          <div className="tenue">Entrenamiento cognitivo para PC e iPhone</div>
          <div className="muy-tenue pequeno">Versión {VERSION_APP}</div>
        </div>
      </div>

      <Seccion titulo="Qué es">
        <div className="tarjeta acerca-texto">
          <p>
            {JUEGOS.length} juegos breves construidos sobre tareas clásicas de la psicología experimental (n-back, flancos, Stroop, rotación mental, torre de Londres…),
            con una dificultad que se ajusta sola para que cada partida te exija sin frustrarte.
          </p>
          <p>
            Neura mide con cuidado (tiempos de reacción, niveles, precisión) y te enseña tu evolución comparándote solo contigo.
          </p>
        </div>
      </Seccion>

      <Seccion titulo="Qué no es">
        <div className="tarjeta acerca-texto">
          <p>
            <strong>No es un producto sanitario.</strong> No diagnostica, no trata ni previene ninguna enfermedad, y sus índices no son una medida clínica ni un cociente
            intelectual.
          </p>
          <p>
            <strong>No promete hacerte más inteligente.</strong> Lo que la investigación muestra con claridad es que se mejora en lo que se practica; cuánto de esa mejora
            se traslada a otras actividades sigue en discusión. Úsala porque te gusta el reto, por el rato de concentración y por ver tu progreso.
          </p>
          <p>
            <strong>Los tonos binaurales e isocrónicos</strong> son una opción de sonido que a algunas personas les resulta agradable para concentrarse. Su efecto sobre el
            rendimiento no está demostrado.
          </p>
          <p className="muy-tenue pequeno">Si algo de tu memoria, tu atención o tu ánimo te preocupa, consulta con un profesional sanitario.</p>
        </div>
      </Seccion>

      <Seccion titulo="Tus datos">
        <div className="tarjeta acerca-texto">
          <p>
            Todo se guarda en tu dispositivo{esTauri() ? ', en la carpeta NeuraData' : ''}. No hay cuentas, ni publicidad, ni seguimiento, y Neura no envía nada a
            ningún servidor: funciona sin conexión.
          </p>
          <p>Para pasar tu progreso a otro dispositivo o guardarlo aparte, usa Más → Copias de seguridad.</p>
        </div>
      </Seccion>

      {!esTauri() && (
        <Seccion titulo="Instalar en el iPhone">
          <div className="tarjeta acerca-texto">
            {esIOS() && esInstalada() ? (
              <p>Ya la tienes instalada: se abre a pantalla completa y funciona sin conexión.</p>
            ) : (
              <ol className="acerca-pasos">
                <li>
                  Abre Neura en <strong>Safari</strong>.
                </li>
                <li>
                  Toca el botón <strong>Compartir</strong> (el cuadrado con la flecha hacia arriba).
                </li>
                <li>
                  Elige <strong>Añadir a pantalla de inicio</strong>.
                </li>
              </ol>
            )}
            <p className="muy-tenue pequeno">
              Instalada funciona como una app: a pantalla completa, sin conexión y con sus datos propios. Si borras el icono se borran también los datos, así que
              exporta antes una copia.
            </p>
          </div>
        </Seccion>
      )}

      <Seccion titulo="Atajos de teclado">
        <div className="tarjeta">
          <dl className="acerca-atajos">
            {ATAJOS.map(([tecla, que]) => (
              <div key={tecla + que}>
                <dt>
                  <kbd className="tecla">{tecla}</kbd>
                </dt>
                <dd>{que}</dd>
              </div>
            ))}
          </dl>
          <p className="muy-tenue pequeno" style={{ marginTop: '0.7rem' }}>
            Cada juego se puede jugar entero con el teclado: sus teclas aparecen en la ficha del juego y sobre los botones durante la partida.
          </p>
        </div>
      </Seccion>

      <Seccion titulo="Sonido">
        <div className="tarjeta acerca-texto">
          <p>
            Todo lo que suena (los 14 ambientes, la música que acompaña a tu racha y los efectos) se genera por código en tiempo real dentro de tu dispositivo. No hay
            grabaciones ni música con derechos de autor.
          </p>
        </div>
      </Seccion>

      <Seccion titulo="Créditos y licencias">
        <div className="tarjeta">
          <ul className="acerca-licencias">
            {LICENCIAS.map(([nombre, uso, licencia]) => (
              <li key={nombre}>
                <span>
                  <strong>{nombre}</strong> <span className="muy-tenue">· {uso}</span>
                </span>
                <span className="muy-tenue">{licencia}</span>
              </li>
            ))}
          </ul>
          <p className="muy-tenue pequeno" style={{ marginTop: '0.7rem' }}>
            Los iconos, las ilustraciones de los juegos, los sonidos, la lista de palabras de Anagramas y las preguntas de Palabra exacta son originales de este proyecto;
            las dos últimas se publican como dominio público (CC0).
          </p>
        </div>
      </Seccion>
    </Pantalla>
  );
}
