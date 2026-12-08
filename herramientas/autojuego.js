/**
 * Jugador automático (SOLO desarrollo): juega una partida de un juego dentro de la app real
 * para poder revisarlo sin manos. Se carga desde la consola del navegador:
 *
 *   const { jugar } = await import('/herramientas/autojuego.js');
 *   jugar('regla', { modo: 'adaptativo', variante: 'normal', duracion: 25 }, { precision: 0.85 });
 *   // …y al cabo de un rato: window.__auto → { estado, registro, errores, … }
 *
 * Usa los ganchos de desarrollo de la app (`__jugar`, `__partida`). No forma parte del
 * producto: no se incluye en la versión publicada.
 */

const pulsar = (code, key) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: key ?? code, bubbles: true }));
const soltar = (code, key) => window.dispatchEvent(new KeyboardEvent('keyup', { code, key: key ?? code, bubbles: true }));
const tecla = (code, key) => {
  pulsar(code, key);
  setTimeout(() => soltar(code, key), 40);
};
const digito = (n) => tecla('Digit' + n, String(n));

const LETRAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Q', 'W', 'E', 'R', 'T', 'Y'];
/** Pulsa la tecla que corresponde a la posición `i` de una rejilla (1-9, 0, Q, W…). */
const teclaDeIndice = (i) => {
  const c = LETRAS[i];
  if (c === undefined) return;
  tecla(/[0-9]/.test(c) ? 'Digit' + c : 'Key' + c, c.toLowerCase());
};

/** Toca el tablero en un punto dado en unidades del tablero (pasa por la entrada real). */
const tocar = (x, y) => {
  const e = window.__partida?.escenario;
  if (!e) return;
  const r = e.lienzo.getBoundingClientRect();
  const datos = { clientX: r.left + e.origenX + x * e.escala, clientY: r.top + e.origenY + y * e.escala, pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, button: 0, buttons: 1 };
  e.lienzo.dispatchEvent(new PointerEvent('pointerdown', datos));
  setTimeout(() => e.lienzo.dispatchEvent(new PointerEvent('pointerup', { ...datos, buttons: 0 })), 40);
};

/** Estrategias por juego: reciben la instancia del juego y devuelven lo que hay que hacer. */
const ESTRATEGIAS = {
  flechas(j, a) {
    if (j.fase !== 'estimulo' || !a.nuevo(j.ensayo)) return;
    const derecha = a.acierta() ? j.direccion === 1 : j.direccion !== 1;
    a.responder(() => tecla(derecha ? 'ArrowRight' : 'ArrowLeft'), 430);
  },
  rayo(j, a) {
    if (j.fase !== 'senal' || !a.nuevo('s' + a.ensayos())) return;
    a.responder(() => tecla('Space', ' '), 255);
  },
  igual(j, a) {
    if (j.fase !== 'respuesta' || !a.nuevo('i' + a.ensayos())) return;
    const igual = a.acierta() ? j.eraIgual : !j.eraIgual;
    a.responder(() => tecla(igual ? 'ArrowRight' : 'ArrowLeft'), 480);
  },
  constelacion(j, a) {
    if (j.fase !== 'respuesta' || a.ocupado()) return;
    const bueno = j.secuencia[j.paso];
    if (bueno === undefined) return;
    a.responder(() => teclaDeIndice(a.acierta(0.97) ? bueno : (bueno + 1) % 9), 420);
  },
  eco(j, a) {
    if (j.fase !== 'respuesta' || a.ocupado()) return;
    const bueno = j.secuencia[j.paso];
    if (bueno === undefined) return;
    a.responder(() => teclaDeIndice(a.acierta(0.97) ? bueno : (bueno + 1) % 4), 420);
  },
  pulso(j, a) {
    if (!j.ventanaAbierta || !a.nuevo(j.indice)) return;
    if (j.posicion.objetivo && a.acierta()) a.responder(() => tecla('KeyA', 'a'), 450);
    if (j.sonido.objetivo && a.acierta()) setTimeout(() => tecla('KeyL', 'l'), 600);
  },
  enjambre(j, a) {
    if (j.fase !== 'eligiendo' || !a.nuevo('e' + a.ensayos())) return;
    const objetivos = j.puntos.map((p, i) => (p.objetivo ? i : -1)).filter((i) => i >= 0);
    objetivos.forEach((i, k) => setTimeout(() => teclaDeIndice(i), 500 + k * 320));
  },
  cambio(j, a) {
    if (j.fase !== 'respuesta' || !a.nuevo('c' + a.ensayos())) return;
    a.responder(() => teclaDeIndice(a.acierta() ? j.cambiado : (j.cambiado + 1) % 4), 900);
  },
  rutas(j, a) {
    if (j.fase !== 'respuesta' || a.ocupado()) return;
    const celda = j.camino[j.paso];
    if (celda === undefined) return;
    a.responder(() => tocar(j.centrosX[celda], j.centrosY[celda]), 380);
  },
  intruso(j, a) {
    if (j.fase !== 'busqueda' || !a.nuevo(j.busqueda)) return;
    const n = j.busqueda.figuras.length;
    const i = a.acierta() ? j.busqueda.intruso : (j.busqueda.intruso + 1) % n;
    a.responder(() => tocar(j.px[i], j.py[i]), 900);
  },
  tinta(j, a) {
    if (j.fase !== 'estimulo' || !a.nuevo(j.numero)) return;
    const i = a.acierta() ? j.correcta : (j.correcta + 1) % 3;
    a.responder(() => tecla('Digit' + (i + 1), String(i + 1)), 620);
  },
  semaforo(j, a) {
    if (j.fase !== 'senal' || j.respondida || !a.nuevo(j.numero)) return;
    // Ante una señal de ALTO no se responde (salvo error).
    if (j.esAlto() && a.acierta()) return;
    a.responder(() => tecla('Space', ' '), 330);
  },
  halcon(j, a) {
    if (j.fase === 'centro') {
      if (!a.nuevo('hc' + j.numero)) return;
      const izquierda = a.acierta() ? j.figura === 0 : j.figura !== 0;
      a.responder(() => tecla(izquierda ? 'ArrowLeft' : 'ArrowRight'), 550);
    } else if (j.fase === 'periferia') {
      if (!a.nuevo('hp' + j.numero)) return;
      const d = a.acierta() ? j.direccion : (j.direccion + 3) % 8;
      a.responder(() => tocar(j.cxA + Math.cos((d * Math.PI) / 4) * j.rSectores, j.cyA + Math.sin((d * Math.PI) / 4) * j.rSectores), 600);
    }
  },
  diana(j, a) {
    if (a.ocupado()) return;
    const blanco = j.dianas.find((d) => d.activa && !d.senuelo && !d.__vista);
    if (!blanco) return;
    blanco.__vista = true;
    a.responder(() => {
      blanco.__vista = false;
      if (blanco.activa) tocar(blanco.x + (Math.random() - 0.5) * 20, blanco.y + (Math.random() - 0.5) * 20);
    }, 380);
  },
  regla(j, a) {
    if (j.fase !== 'respuesta' || !a.nuevo(j.estimulo)) return;
    const lado = j.estimulo[j.reglaActual];
    a.responder(() => tecla((a.acierta() ? lado : 1 - lado) === 0 ? 'ArrowLeft' : 'ArrowRight'), 520);
  },
  rotacion(j, a) {
    if (j.fase !== 'respuesta' || !a.nuevo(j.ensayo)) return;
    const espejo = a.acierta() ? j.esEspejo : !j.esEspejo;
    a.responder(() => tecla(espejo ? 'ArrowLeft' : 'ArrowRight'), 800);
  },
  milimetro(j, a, ctx) {
    if (j.fase !== 'moviendo' || !a.nuevo(j.ensayo)) return;
    // Hay que pulsar justo `duracion` ms después del inicio del estímulo (más un error humano).
    const error = a.acierta() ? (Math.random() - 0.5) * j.tolerancia : j.tolerancia * 2.5;
    const esperar = () => {
      if (!ctx.inicioEstimulo || ctx.estimuloPendiente) return void setTimeout(esperar, 4);
      const falta = ctx.inicioEstimulo + j.duracion + error - performance.now();
      setTimeout(() => tecla('Space', ' '), Math.max(0, falta));
    };
    esperar();
  },
  lluvia(j, a) {
    // Teclea, cifra a cifra, el resultado de la gota más baja.
    if (a.ocupado()) return;
    const activas = j.gotas.filter((g) => g.activa);
    if (activas.length === 0) return;
    activas.sort((x, y) => (y.y ?? 0) - (x.y ?? 0));
    const gota = activas.find((g) => String(g.clave).startsWith(j.escrito)) ?? activas[0];
    const clave = String(gota.clave);
    const siguiente = clave.startsWith(j.escrito) ? clave[j.escrito.length] : null;
    if (siguiente === null || siguiente === undefined) {
      a.responder(() => tecla('Backspace'), 120);
      return;
    }
    const cifra = a.acierta() ? siguiente : String((Number(siguiente) + 3) % 10);
    a.responder(() => digito(cifra), 330);
  },
  balanza(j, a) {
    if (j.fase !== 'respuesta' || !a.nuevo(j.puzle)) return;
    const n = a.acierta() ? j.puzle.respuesta : (j.puzle.respuesta + 1) % Math.max(2, j.puzle.figuras?.length ?? 3);
    a.responder(() => digito(n + 1), 1500);
  },
  palabra(j, a) {
    if (j.fase !== 'respuesta' || !a.nuevo(j.ronda)) return;
    const n = a.acierta() ? j.ronda.correcta : (j.ronda.correcta + 1) % 4;
    a.responder(() => digito(n + 1), 1400);
  },
  anagramas(j, a) {
    if (j.fase !== 'respuesta' || a.ocupado()) return;
    if (a.nuevo('an' + j.ensayo)) {
      // Al aparecer la palabra se decide qué se hará con ella y cuánto se tarda en «verla»:
      // resolverla, resolverla tras un intento fallido o dejarla pasar.
      j.__plan = a.acierta() ? (Math.random() < 0.2 ? 'tropieza' : 'resuelve') : 'pasa';
      a.responder(() => {}, j.__plan === 'pasa' ? 4300 : 700 + j.n * 220);
      return;
    }
    if (j.__plan === 'pasa') return void a.responder(() => tecla('ArrowRight'), 300);
    // Lo que se va a teclear: la palabra buscada o, al tropezar, la misma con las dos últimas letras cambiadas.
    let meta = j.letras;
    if (j.__plan === 'tropieza') {
      const n = meta.length;
      if (meta[n - 1] === meta[n - 2]) j.__plan = 'resuelve';
      else meta = meta.slice(0, n - 2) + meta[n - 1] + meta[n - 2];
    }
    const escrito = j.escrito;
    if (j.__plan === 'tropieza' && escrito === meta) {
      // El intento fallido ya está hecho: ahora se corrige.
      j.__plan = 'resuelve';
      return;
    }
    for (let k = 0; k < j.n; k++) {
      const c = escrito[k];
      if (c === '_') {
        const letra = meta[k];
        return void a.responder(() => tecla(letra === 'ñ' ? 'Semicolon' : 'Key' + letra.toUpperCase(), letra), 170);
      }
      if (c !== meta[k]) return void a.responder(() => tecla('Backspace'), 150);
    }
  },
  matrices(j, a) {
    if (j.fase !== 'respuesta' || !a.nuevo(j.puzle)) return;
    const n = a.acierta() ? j.puzle.correcta : (j.puzle.correcta + 1) % 6;
    a.responder(() => digito(n + 1), 1500);
  },
  estimacion(j, a) {
    if (j.fase === 'nubes') {
      if (!a.nuevo('n' + a.ensayos())) return;
      const izq = a.acierta() ? j.mayor === 'izq' : j.mayor !== 'izq';
      a.responder(() => tecla(izq ? 'ArrowLeft' : 'ArrowRight'), 700);
    } else if (j.fase === 'recta') {
      if (!a.nuevo('r' + a.ensayos())) return;
      a.responder(() => {
        const rango = Math.abs((j.maximo ?? j.objetivo * 2) - (j.minimo ?? 0)) || j.objetivo || 100;
        j.valor = j.objetivo + (a.acierta() ? (Math.random() - 0.5) * 0.04 : 0.3) * rango;
        j.tieneValor = true;
        tecla('Enter');
      }, 1300);
    }
  },
  torre(j, a, ctx, extra) {
    if (j.fase !== 'jugando' || a.ocupado()) return;
    const camino = extra.caminoTorre(j.estado, j.puzle.objetivo, j.puzle.capacidades);
    if (!camino || camino.length === 0) return;
    const [de, hasta] = camino[0];
    // Si hay una bola cogida que no es la que toca, se suelta donde estaba.
    if (j.elegida !== null && j.elegida !== undefined && j.elegida !== -1) {
      const destino = j.elegida === de ? hasta : j.elegida;
      a.responder(() => tecla('Digit' + (destino + 1), String(destino + 1)), 380);
    } else {
      a.responder(() => tecla('Digit' + (de + 1), String(de + 1)), 380);
    }
  },
};

/**
 * Juega una partida. Devuelve enseguida; el progreso y el resultado quedan en `window.__auto`.
 * `ajustes.precision` es la probabilidad de acertar cada respuesta (por defecto 0,85).
 */
export async function jugar(id, opciones = {}, ajustes = {}) {
  const precision = ajustes.precision ?? 0.85;
  // Si quedaba un jugador anterior en marcha, se detiene antes de empezar otro.
  window.__auto?.parar?.();
  const estado = { id, estado: 'cargando', errores: [], respuestas: 0, registro: null, fases: [] };
  window.__auto = estado;
  const anterior = window.__partida;
  const alError = (e) => estado.errores.push(String(e.message ?? e.reason ?? e));
  window.addEventListener('error', alError);
  window.addEventListener('unhandledrejection', alError);

  const extra = {};
  if (id === 'torre') Object.assign(extra, await import('/src/juegos/torre/definicion.ts'));

  // Se parte siempre del inicio: así la pantalla de juego se monta de nuevo aunque se repita juego.
  window.__nav.alInicio();
  await new Promise((r) => setTimeout(r, 500));
  window.__jugar(id, { modo: 'adaptativo', variante: 'normal', tutorial: 'no', ...opciones });

  let ultimaClave;
  let pendiente = false;
  const ayuda = {
    // Con `minimo` se puede pedir más acierto del configurado (secuencias largas, donde un
    // solo fallo anula todo el ensayo).
    acierta: (minimo = 0) => Math.random() < Math.max(precision, minimo),
    ensayos: () => window.__partida?.ctx?.marcador.ensayos ?? 0,
    nuevo(clave) {
      if (clave === ultimaClave) return false;
      ultimaClave = clave;
      return true;
    },
    ocupado: () => pendiente,
    responder(fn, retardo) {
      pendiente = true;
      setTimeout(() => {
        pendiente = false;
        const p = window.__partida;
        if (!p || (p.fase !== 'jugando' && p.fase !== 'practica')) return;
        estado.respuestas++;
        try {
          fn();
        } catch (e) {
          estado.errores.push('respuesta: ' + String(e));
        }
      }, retardo);
    },
  };

  const reloj = setInterval(() => {
    const p = window.__partida;
    if (!p || p === anterior) return;
    const fase = p.fase;
    if (estado.fases[estado.fases.length - 1] !== fase) estado.fases.push(fase);
    estado.estado = fase;
    if (fase === 'pausa') return void p.reanudar();
    if (fase === 'instrucciones') return void p.saltarTutorial();
    if (fase === 'error') {
      estado.errores.push('la partida ha entrado en fase de error');
      return void parar();
    }
    if (fase === 'terminada' || p.resultado) {
      estado.registro = p.resultado?.registro ?? null;
      if (fase === 'terminada') parar();
      return;
    }
    if (fase !== 'jugando' && fase !== 'practica') return;
    const estrategia = ESTRATEGIAS[id];
    if (!estrategia || !p.juego) return;
    try {
      estrategia(p.juego, ayuda, p.ctx, extra);
    } catch (e) {
      estado.errores.push('estrategia: ' + String(e));
    }
  }, 30);

  function parar() {
    clearInterval(reloj);
    window.removeEventListener('error', alError);
    window.removeEventListener('unhandledrejection', alError);
    estado.estado = estado.estado === 'error' ? 'error' : 'terminada';
  }
  estado.parar = parar;
  return estado;
}

/**
 * Empieza una partida y espera a que lleve `ms` milisegundos jugándose (para hacer una
 * captura a mitad de partida). Devuelve el resumen en ese momento.
 */
export async function posar(id, opciones = {}, ms = 3500, ajustes = {}) {
  await jugar(id, opciones, ajustes);
  const t0 = Date.now();
  await new Promise((ok) => {
    const reloj = setInterval(() => {
      if (window.__auto.estado === 'jugando' || Date.now() - t0 > 15000) {
        clearInterval(reloj);
        ok();
      }
    }, 50);
  });
  await new Promise((r) => setTimeout(r, ms));
  return resumen();
}

/**
 * Recorre una sesión guiada entera (diaria, evaluación o reto): pulsa los botones de paso
 * («Empezar», «Siguiente», «Ver el resumen»…), se salta la respiración y juega cada juego
 * con su estrategia. El avance queda en `window.__auto`:
 *   { estado: 'en-curso' | 'terminada', juegos: [{ id, puntuacion, precision, nivelFinal }], errores }
 * `ajustes.duracion` acorta cada partida (segundos) para que la prueba no tarde un cuarto de hora.
 */
export async function sesion(tipo = 'diaria', ajustes = {}) {
  const precision = ajustes.precision ?? 0.85;
  window.__auto?.parar?.();
  const estado = { id: 'sesion:' + tipo, estado: 'en-curso', errores: [], juegos: [], respuestas: 0, registro: null, fases: [] };
  window.__auto = estado;
  const alError = (e) => estado.errores.push(String(e.message ?? e.reason ?? e));
  window.addEventListener('error', alError);
  window.addEventListener('unhandledrejection', alError);
  const extra = await import('/src/juegos/torre/definicion.ts');

  window.__nav.alInicio();
  await new Promise((r) => setTimeout(r, 500));
  window.__nav.ir({ p: 'sesion', tipo });

  let partidaVista = null;
  let ultimaClave;
  let pendiente = false;
  let ultimoClic = 0;
  const ayuda = {
    acierta: (minimo = 0) => Math.random() < Math.max(precision, minimo),
    ensayos: () => window.__partida?.ctx?.marcador.ensayos ?? 0,
    nuevo(clave) {
      if (clave === ultimaClave) return false;
      ultimaClave = clave;
      return true;
    },
    ocupado: () => pendiente,
    responder(fn, retardo) {
      pendiente = true;
      setTimeout(() => {
        pendiente = false;
        const p = window.__partida;
        if (!p || (p.fase !== 'jugando' && p.fase !== 'practica')) return;
        estado.respuestas++;
        try {
          fn();
        } catch (e) {
          estado.errores.push('respuesta: ' + String(e));
        }
      }, retardo);
    },
  };
  const BOTONES = ['Empezar', 'Continuar', 'Siguiente', 'Ver el resumen', 'Ahora no', 'Terminar ya', 'Saltar'];

  const reloj = setInterval(() => {
    const ruta = window.__nav.leer();
    if (ruta.p !== 'sesion') {
      // La sesión ha terminado y se ha vuelto al inicio (o alguien ha navegado fuera).
      if (estado.juegos.length > 0) parar();
      return;
    }
    const p = window.__partida;
    const viva = p && !p.destruida && p.fase !== 'terminada';
    if (viva) {
      if (p !== partidaVista) {
        partidaVista = p;
        ultimaClave = undefined;
        // Partidas más cortas para la prueba (antes de que empiece a contar el reloj).
        if (ajustes.duracion && p.ctx && p.fase !== 'jugando') {
          p.ctx.restante = ajustes.duracion;
          p.total = ajustes.duracion;
        }
      }
      const fase = p.fase;
      if (fase === 'pausa') return void p.reanudar();
      if (fase === 'instrucciones') return void p.saltarTutorial();
      if (fase === 'error') {
        estado.errores.push('partida en fase de error: ' + p.config.definicion.id);
        return void parar();
      }
      if (fase === 'cuenta' && ajustes.duracion && p.ctx && p.ctx.restante !== ajustes.duracion && p.ctx.restante !== Infinity) {
        p.ctx.restante = ajustes.duracion;
        p.total = ajustes.duracion;
      }
      if (fase !== 'jugando' && fase !== 'practica') return;
      const id = p.config.definicion.id;
      const estrategia = ESTRATEGIAS[id];
      if (!estrategia || !p.juego) return;
      try {
        estrategia(p.juego, ayuda, p.ctx, extra);
      } catch (e) {
        estado.errores.push(`estrategia ${id}: ${String(e)}`);
      }
      return;
    }
    if (p && p === partidaVista && p.resultado && !p.__anotada) {
      p.__anotada = true;
      const r = p.resultado.registro;
      estado.juegos.push({ id: r.juego, puntuacion: r.puntuacion, precision: r.precision, ensayos: r.ensayos, nivel: r.nivel, nivelFinal: r.nivelFinal });
    }
    // Entre juego y juego: pulsa el botón de avanzar, con calma.
    if (Date.now() - ultimoClic < 900) return;
    const botones = [...document.querySelectorAll('button')];
    // (El texto del botón puede llevar pegado su atajo de teclado: «HechoIntro».)
    if (botones.some((b) => b.textContent.trim().startsWith('Hecho')) && estado.juegos.length > 0) {
      estado.resumen = document.querySelector('.sesion__caja')?.innerText.slice(0, 600) ?? null;
      return void parar();
    }
    for (const texto of BOTONES) {
      const boton = botones.find((b) => b.textContent.trim().startsWith(texto) && !b.disabled);
      if (boton) {
        ultimoClic = Date.now();
        boton.click();
        return;
      }
    }
  }, 30);

  function parar() {
    clearInterval(reloj);
    window.removeEventListener('error', alError);
    window.removeEventListener('unhandledrejection', alError);
    estado.estado = 'terminada';
  }
  estado.parar = parar;
  return estado;
}

/** Resumen corto del resultado, para leerlo desde fuera. */
export function resumen() {
  const a = window.__auto;
  if (!a) return null;
  const r = a.registro;
  return {
    id: a.id,
    estado: a.estado,
    fases: a.fases,
    respuestas: a.respuestas,
    errores: a.errores,
    registro: r && {
      puntuacion: r.puntuacion,
      precision: r.precision,
      ensayos: r.ensayos,
      aciertos: r.aciertos,
      errores: r.errores,
      omisiones: r.omisiones,
      anticipadas: r.anticipadas,
      nivel: r.nivel,
      nivelFinal: r.nivelFinal,
      nivelSiguiente: r.nivelSiguiente,
      indice: r.indice,
      estrellas: r.estrellas,
      tr: r.tr,
      extra: r.extra,
      duracion: r.duracion,
    },
  };
}
