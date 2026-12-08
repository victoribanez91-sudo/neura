/**
 * Pasar una copia de un dispositivo a otro con la cámara, sin cables ni nube:
 *  - `EmisorQR` muestra la copia como una secuencia de códigos QR en bucle.
 *  - `ReceptorQR` los lee con la cámara y recompone el archivo.
 * El reparto en tramas y su recomposición están en `datos/qr.ts` (código puro y probado).
 * Las dos librerías (generar y leer QR) se cargan solo al abrir estos diálogos.
 */
import { useEffect, useRef, useState } from 'react';
import { Ensamblador, tramaATexto, trocear } from '../../datos/qr';
import { entero } from '../../nucleo/formato';
import { Boton } from './Boton';
import { Deslizador } from './Controles';
import { Dialogo } from './Dialogo';

/** Módulos de margen blanco alrededor del código (la norma pide cuatro). */
const MARGEN = 4;

/** Pinta una trama como código QR en un lienzo (negro sobre blanco, que es lo que mejor se lee). */
export function pintarQR(
  generador: typeof import('qrcode-generator'),
  lienzo: HTMLCanvasElement,
  trama: Uint8Array,
  ladoPx: number,
): void {
  const qr = generador(0, 'M');
  qr.addData(tramaATexto(trama), 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const modulo = Math.max(1, Math.floor(ladoPx / (n + MARGEN * 2)));
  const lado = modulo * (n + MARGEN * 2);
  if (lienzo.width !== lado) {
    lienzo.width = lado;
    lienzo.height = lado;
  }
  const g = lienzo.getContext('2d');
  if (!g) return;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, lado, lado);
  g.fillStyle = '#000';
  for (let f = 0; f < n; f++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(f, c)) g.fillRect((c + MARGEN) * modulo, (f + MARGEN) * modulo, modulo, modulo);
    }
  }
}

export function EmisorQR({ datos, alCerrar }: { datos: Uint8Array; alCerrar(): void }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [tramas] = useState(() => trocear(datos));
  const [indice, setIndice] = useState(0);
  const [porSegundo, setPorSegundo] = useState(6);
  const [error, setError] = useState<string | null>(null);
  const generador = useRef<typeof import('qrcode-generator') | null>(null);

  useEffect(() => {
    let vivo = true;
    import('qrcode-generator')
      .then((m) => {
        if (!vivo) return;
        // Los bytes van tal cual: un carácter por byte (el reparto ya los ha preparado así).
        m.default.stringToBytes = (s: string) => {
          const b: number[] = [];
          for (let i = 0; i < s.length; i++) b.push(s.charCodeAt(i) & 0xff);
          return b;
        };
        generador.current = m.default;
        setIndice(0);
      })
      .catch(() => setError('No se ha podido preparar el código QR.'));
    return () => {
      vivo = false;
    };
  }, []);

  // Avanza de trama en trama, en bucle.
  useEffect(() => {
    if (tramas.length <= 1) return;
    const id = window.setInterval(() => setIndice((i) => (i + 1) % tramas.length), 1000 / porSegundo);
    return () => window.clearInterval(id);
  }, [tramas.length, porSegundo]);

  useEffect(() => {
    const g = generador.current;
    const c = lienzo.current;
    const trama = tramas[indice];
    if (!g || !c || !trama) return;
    try {
      pintarQR(g, c, trama, Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.9 * window.devicePixelRatio));
    } catch {
      setError('No se ha podido dibujar el código QR.');
    }
  }, [indice, tramas]);

  const segundos = Math.ceil(tramas.length / porSegundo);
  return (
    <Dialogo
      titulo="Pasar con QR"
      alCerrar={alCerrar}
      acciones={
        <Boton variante="primario" onClick={alCerrar}>
          Hecho
        </Boton>
      }
    >
      <p>
        En el otro dispositivo abre <strong>Más → Copias de seguridad → Leer QR</strong> y apunta la cámara a este código.
        {tramas.length > 1 && ' Va cambiando solo: mantén la cámara quieta hasta que termine.'}
      </p>
      {error ? (
        <p className="aviso-caja">{error}</p>
      ) : (
        <div className="qr__marco">
          <canvas ref={lienzo} className="qr__lienzo" aria-label="Código QR con tu copia de seguridad" />
        </div>
      )}
      {tramas.length > 1 && (
        <>
          <p className="muy-tenue pequeno num" style={{ textAlign: 'center' }}>
            Parte {entero(indice + 1)} de {entero(tramas.length)} · una vuelta completa: unos {entero(segundos)} s
          </p>
          <Deslizador etiqueta="Velocidad" valor={porSegundo} min={2} max={12} paso={1} alCambiar={setPorSegundo} texto={(v) => `${v} por segundo`} />
          <p className="muy-tenue pequeno">Si al otro dispositivo le cuesta leerlo, baja la velocidad o sube el brillo de esta pantalla.</p>
        </>
      )}
    </Dialogo>
  );
}

type EstadoLector = 'preparando' | 'leyendo' | 'sin-camara' | 'denegada' | 'error';

export function ReceptorQR({ alCompletar, alCerrar }: { alCompletar(bytes: Uint8Array): void; alCerrar(): void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<EstadoLector>('preparando');
  const [avance, setAvance] = useState({ recibidas: 0, total: 0 });
  const [otraSerie, setOtraSerie] = useState(false);
  const completar = useRef(alCompletar);
  completar.current = alCompletar;

  useEffect(() => {
    let vivo = true;
    let flujo: MediaStream | null = null;
    let raf = 0;
    const ensamblador = new Ensamblador();
    const lienzo = document.createElement('canvas');
    const contexto = lienzo.getContext('2d', { willReadFrequently: true });

    const parar = (): void => {
      cancelAnimationFrame(raf);
      flujo?.getTracks().forEach((t) => t.stop());
      flujo = null;
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia || !contexto) {
        setEstado('sin-camara');
        return;
      }
      let leer: typeof import('jsqr').default;
      try {
        leer = (await import('jsqr')).default;
        flujo = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (e) {
        if (!vivo) return;
        const nombre = e instanceof DOMException ? e.name : '';
        setEstado(nombre === 'NotAllowedError' || nombre === 'SecurityError' ? 'denegada' : nombre === 'NotFoundError' ? 'sin-camara' : 'error');
        return;
      }
      const v = video.current;
      if (!vivo || !v) {
        parar();
        return;
      }
      v.srcObject = flujo;
      try {
        await v.play();
      } catch {
        // Algunos navegadores exigen un gesto: el vídeo arrancará al tocar la pantalla.
      }
      setEstado('leyendo');

      let ultimo = 0;
      const paso = (ms: number): void => {
        raf = requestAnimationFrame(paso);
        // Unas 12 lecturas por segundo bastan y no calientan el móvil.
        if (ms - ultimo < 80 || v.readyState < 2 || v.videoWidth === 0) return;
        ultimo = ms;
        // Se analiza el cuadrado central, reducido: más rápido y suficiente para el QR.
        const lado = Math.min(v.videoWidth, v.videoHeight);
        const destino = Math.min(lado, 640);
        if (lienzo.width !== destino) {
          lienzo.width = destino;
          lienzo.height = destino;
        }
        contexto.drawImage(v, (v.videoWidth - lado) / 2, (v.videoHeight - lado) / 2, lado, lado, 0, 0, destino, destino);
        const imagen = contexto.getImageData(0, 0, destino, destino);
        const codigo = leer(imagen.data, destino, destino, { inversionAttempts: 'dontInvert' });
        if (!codigo) return;
        const resultado = ensamblador.anadir(codigo.binaryData);
        if (resultado === 'otra-serie') setOtraSerie(true);
        if (resultado !== 'nueva') return;
        setOtraSerie(false);
        setAvance({ recibidas: ensamblador.recibidas, total: ensamblador.total });
        if (ensamblador.completo) {
          parar();
          completar.current(ensamblador.resultado());
        }
      };
      raf = requestAnimationFrame(paso);
    })();

    return () => {
      vivo = false;
      parar();
    };
  }, []);

  const fraccion = avance.total > 0 ? avance.recibidas / avance.total : 0;
  return (
    <Dialogo
      titulo="Leer QR"
      alCerrar={alCerrar}
      acciones={
        <Boton variante="fantasma" onClick={alCerrar}>
          Cancelar
        </Boton>
      }
    >
      {estado === 'sin-camara' && <p className="aviso-caja">Este dispositivo no tiene cámara disponible. Puedes pasar la copia como archivo con «Importar archivo».</p>}
      {estado === 'denegada' && (
        <p className="aviso-caja">Neura no tiene permiso para usar la cámara. Concédeselo en los ajustes del sistema o pasa la copia como archivo con «Importar archivo».</p>
      )}
      {estado === 'error' && <p className="aviso-caja">No se ha podido abrir la cámara. Cierra otras apps que la estén usando y vuelve a intentarlo.</p>}
      {(estado === 'preparando' || estado === 'leyendo') && (
        <>
          <p>
            En el otro dispositivo abre <strong>Más → Copias de seguridad → Pasar con QR</strong> y apunta esta cámara a su pantalla.
          </p>
          <div className="qr__visor">
            <video ref={video} playsInline muted autoPlay className="qr__video" />
            <div className="qr__mira" aria-hidden="true" />
          </div>
          <div className="qr__avance" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraccion * 100)} aria-label="Partes leídas">
            <div className="qr__avance-relleno" style={{ width: `${fraccion * 100}%` }} />
          </div>
          <p className="muy-tenue pequeno num" style={{ textAlign: 'center' }}>
            {avance.total === 0
              ? estado === 'preparando'
                ? 'Abriendo la cámara…'
                : 'Buscando el código…'
              : `${entero(avance.recibidas)} de ${entero(avance.total)} partes leídas`}
          </p>
          {otraSerie && <p className="muy-tenue pequeno">Ese código es de otra copia distinta. Cierra y vuelve a empezar si has cambiado de copia.</p>}
        </>
      )}
    </Dialogo>
  );
}
