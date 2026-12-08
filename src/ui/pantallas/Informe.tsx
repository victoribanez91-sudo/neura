/**
 * Informe mensual: el resumen de un mes, a la vista y listo para guardar o compartir como
 * imagen (PNG) o como PDF. Lo que se ve es exactamente la imagen que se exporta.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { avisar } from '../../app/avisos';
import { areaDeJuego } from '../../app/entrenamiento';
import { nav } from '../../app/navegacion';
import { usarAlmacen } from '../../app/nucleo';
import { juegoPorId } from '../../juegos/catalogo';
import { mesLargo } from '../../nucleo/fechas';
import { crearPdfDeImagen } from '../../nucleo/pdf';
import { guardarArchivo, textoDeGuardado } from '../../plataforma/archivos';
import { informeMensual, mesesConActividad } from '../../progreso/estadisticas';
import { Boton } from '../componentes/Boton';
import { Segmentos } from '../componentes/Controles';
import { Pantalla } from '../componentes/Pantalla';
import { prepararInforme } from '../informe/datos';
import { ALTO_POSTER, ANCHO_POSTER, dibujarPoster, lienzoABlob, type TemaPoster } from '../informe/poster';

function mayuscula(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
}

async function esperarFuente(): Promise<void> {
  try {
    await Promise.all(['500', '600', '700', '800'].map((p) => document.fonts.load(`${p} 40px "Inter Variable"`)));
  } catch {
    // Sin la fuente se dibuja con la del sistema.
  }
}

export function Informe({ mes: mesPedido }: { mes?: string | undefined }) {
  const almacen = usarAlmacen();
  const { estado, partidas, revision } = almacen;
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const [tema, setTema] = useState<TemaPoster>(estado.ajustes.tema === 'claro' ? 'claro' : 'oscuro');

  const meses = useMemo(
    () => mesesConActividad(estado, partidas),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
  const [elegido, setElegido] = useState<string | null>(mesPedido ?? null);
  const mes = elegido && meses.includes(elegido) ? elegido : (meses[0] ?? null);

  const textos = useMemo(
    () => (mes ? prepararInforme(informeMensual(estado, partidas, mes, areaDeJuego), (id) => juegoPorId(id)?.nombre ?? id) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mes, revision],
  );

  // La vista previa es la propia imagen del informe.
  useEffect(() => {
    let vivo = true;
    const c = lienzo.current;
    if (!c || !textos) return;
    void esperarFuente().then(() => {
      if (!vivo) return;
      try {
        dibujarPoster(c, textos.poster, tema, 2);
      } catch (e) {
        console.error('No se ha podido dibujar el informe', e);
      }
    });
    return () => {
      vivo = false;
    };
  }, [textos, tema]);

  if (!mes || !textos) {
    return (
      <Pantalla titulo="Informe mensual" atras ancho="estrecha">
        <div className="tarjeta" style={{ display: 'grid', gap: '0.9rem', justifyItems: 'start' }}>
          <h2 className="panel__titulo">Todavía no hay ningún mes que resumir</h2>
          <p className="tenue">Cuando hayas jugado, aquí tendrás el resumen de cada mes para guardarlo o compartirlo.</p>
          <Boton variante="primario" icono="jugar" onClick={() => nav.irAPestana('inicio')}>
            Ir a entrenar
          </Boton>
        </div>
      </Pantalla>
    );
  }

  const exportar = async (formato: 'png' | 'pdf'): Promise<void> => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await esperarFuente();
      const nombre = `neura-informe-${mes}.${formato}`;
      let resultado;
      if (formato === 'png') {
        // Algo menos de resolución que el PDF: sigue siendo nítida y pesa la mitad al compartirla.
        const c = document.createElement('canvas');
        dibujarPoster(c, textos.poster, tema, 1.5);
        resultado = await guardarArchivo(nombre, await lienzoABlob(c, 'image/png'), 'image/png', { nombre: 'Imagen PNG', extensiones: ['png'] });
      } else {
        // El PDF va siempre con fondo blanco: está pensado para imprimirlo.
        const c = document.createElement('canvas');
        dibujarPoster(c, textos.poster, 'claro', 2);
        const jpeg = new Uint8Array(await (await lienzoABlob(c, 'image/jpeg', 0.93)).arrayBuffer());
        const pdf = crearPdfDeImagen({ jpeg, anchoPx: c.width, altoPx: c.height, titulo: `Neura · Informe de ${mesLargo(mes)}` });
        resultado = await guardarArchivo(nombre, pdf, 'application/pdf', { nombre: 'Documento PDF', extensiones: ['pdf'] });
      }
      const texto = textoDeGuardado(resultado, 'Informe');
      if (texto) avisar(texto, 'ok');
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'No se ha podido guardar el informe.', 'mal', 5000);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Pantalla
      titulo="Informe mensual"
      atras
      ancho="ancha"
      acciones={
        meses.length > 1 ? (
          <select className="selector" aria-label="Mes" value={mes} onChange={(e) => setElegido(e.target.value)}>
            {meses.map((m) => (
              <option key={m} value={m}>
                {mayuscula(mesLargo(m))}
              </option>
            ))}
          </select>
        ) : undefined
      }
    >
      <div className="informe">
        <div className="informe__hoja">
          <canvas
            ref={lienzo}
            className="informe__lienzo"
            width={ANCHO_POSTER}
            height={ALTO_POSTER}
            role="img"
            aria-label={`Informe de ${mesLargo(mes)}. ${textos.resumen.join(' ')}`}
          />
        </div>

        <div className="informe__lado">
          <div className="tarjeta" style={{ display: 'grid', gap: '0.7rem' }}>
            <h2 className="panel__titulo">{textos.poster.titulo}</h2>
            {textos.resumen.map((frase) => (
              <p key={frase} className="tenue">
                {frase}
              </p>
            ))}
            {textos.enCurso && <p className="muy-tenue pequeno">El mes aún no ha terminado: el informe se irá completando.</p>}
          </div>

          <div className="tarjeta" style={{ display: 'grid', gap: '0.8rem' }}>
            <h2 className="panel__titulo">Guardar o compartir</h2>
            <Segmentos<TemaPoster>
              etiqueta="Fondo de la imagen"
              valor={tema}
              alCambiar={setTema}
              opciones={[
                { valor: 'oscuro', texto: 'Fondo oscuro' },
                { valor: 'claro', texto: 'Fondo claro' },
              ]}
            />
            <div className="informe__botones">
              <Boton variante="primario" icono="exportar" disabled={ocupado} onClick={() => void exportar('png')}>
                Imagen (PNG)
              </Boton>
              <Boton icono="exportar" disabled={ocupado} onClick={() => void exportar('pdf')}>
                PDF para imprimir
              </Boton>
            </div>
            <p className="muy-tenue pequeno">
              Los dos salen en formato A4. El PDF usa siempre fondo blanco y calidad de impresión. Todo se genera en tu dispositivo: no se envía nada a ningún sitio.
            </p>
          </div>
        </div>
      </div>
    </Pantalla>
  );
}
