/**
 * Punto de entrada: estilos, fuente y raíz de React.
 */
import '@fontsource-variable/inter';
import './ui/estilos/base.css';
import './ui/estilos/componentes.css';
import './ui/estilos/app.css';
import './ui/estilos/pantallas.css';
import './ui/estilos/partida.css';
import './ui/estilos/graficas.css';
import './ui/estilos/extras.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';

// iPhone: Safari ignora «user-scalable=no», así que el zoom con dos dedos se anula aquí
// (el evento es propio de Safari; en los demás navegadores esta línea no hace nada).
document.addEventListener('gesturestart', (e) => e.preventDefault());

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento #raiz en index.html.');
createRoot(raiz).render(<App />);
