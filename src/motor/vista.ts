/**
 * Estado que la interfaz (React) muestra alrededor del tablero: marcador, fase, cuenta
 * atrás, carteles… El motor lo cambia y la interfaz se suscribe.
 *
 * Lo que cambia en cada fotograma (la barra de tiempo) NO pasa por aquí: va por
 * `alTiempo`, que escribe directamente en el DOM sin volver a pintar React.
 */
import type { ModoJuego, Variante } from '../nucleo/tipos';
import type { Fase } from './tipos';

export interface EstadoVista {
  fase: Fase;
  puntos: number;
  racha: number;
  /** Multiplicador por racha que se aplicará al próximo acierto. */
  multiplicador: number;
  nivel: number;
  /** Cuántas veces ha cambiado el nivel y hacia dónde la última (para animar el indicador). */
  cambiosNivel: number;
  sentidoNivel: -1 | 0 | 1;
  /** Cuenta atrás: 3, 2, 1, 0 (= «¡Ya!») o null si no hay. */
  cuenta: number | null;
  /** Cartel breve del juego («Regla: COLOR»). */
  indicacion: string | null;
  /** Aciertos de la práctica guiada: llevados y pedidos. */
  practica: { hechos: number; total: number } | null;
  /** Mensaje del final («¡Tiempo!»). */
  mensajeFinal: string | null;
  modo: ModoJuego;
  variante: Variante;
  /** Verdadero si no hay reloj (zen). */
  sinReloj: boolean;
  /** Aviso corto y pasajero («Demasiado pronto»). */
  aviso: string | null;
  avisos: number;
  /** Fotogramas por segundo (solo si está activado en Ajustes). */
  fps: number | null;
  /** Mensaje de error si la partida no ha podido arrancar. */
  error: string | null;
}

export class VistaPartida {
  estado: EstadoVista;
  private version = 0;
  private oyentes = new Set<() => void>();

  /** Lo pone la interfaz: recibe la fracción de tiempo restante (0..1) y los segundos. */
  alTiempo: ((fraccion: number, segundos: number) => void) | null = null;
  /** Último tiempo comunicado (para quien se suscriba después). */
  fraccion = 1;
  segundos = Infinity;

  /** Actualiza la barra de tiempo (cada fotograma; no pasa por React). */
  ponerTiempo(fraccion: number, segundos: number): void {
    this.fraccion = fraccion;
    this.segundos = segundos;
    this.alTiempo?.(fraccion, segundos);
  }

  constructor(modo: ModoJuego, variante: Variante) {
    this.estado = {
      fase: 'cargando',
      puntos: 0,
      racha: 0,
      multiplicador: 1,
      nivel: 1,
      cambiosNivel: 0,
      sentidoNivel: 0,
      cuenta: null,
      indicacion: null,
      practica: null,
      mensajeFinal: null,
      modo,
      variante,
      sinReloj: variante === 'zen',
      aviso: null,
      avisos: 0,
      fps: null,
      error: null,
    };
  }

  suscribir = (oyente: () => void): (() => void) => {
    this.oyentes.add(oyente);
    return () => {
      this.oyentes.delete(oyente);
    };
  };

  leer = (): EstadoVista => this.estado;

  /** Cambia campos (crea un objeto nuevo para que React detecte el cambio). */
  cambiar(parcial: Partial<EstadoVista>): void {
    let distinto = false;
    for (const clave of Object.keys(parcial) as (keyof EstadoVista)[]) {
      if (this.estado[clave] !== parcial[clave]) {
        distinto = true;
        break;
      }
    }
    if (!distinto) return;
    this.estado = { ...this.estado, ...parcial };
    this.version++;
    for (const o of this.oyentes) o();
  }
}
