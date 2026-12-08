# Cómo está hecho un juego de Neura (y cómo añadir otro)

Cada juego es un módulo independiente de dos archivos en `src/juegos/<id>/`:

| Archivo | Qué contiene | Cuándo se carga |
| --- | --- | --- |
| `definicion.ts` | La `GameDefinition`: metadatos, área, tabla de 50 niveles, sonido por defecto, métricas propias. **Código puro** (sin PixiJS ni DOM): también generadores y comprobadores que merezca la pena probar. | Al arrancar la app. |
| `juego.ts` | La escena: una clase que extiende `JuegoBase<Params>` e implementa `init`, `update`, `render`, `onInput`, `getResult`. | Al jugar (`definicion.cargar()`). |

Después hay que registrarlo en `src/juegos/catalogo.ts` y darle un pictograma en
`src/ui/Pictograma.tsx`. Nada más: tutorial, cuenta atrás, reloj, pausa, escalera adaptativa,
puntuación, sonido, partículas, resultado y guardado los pone el motor (`src/motor/`).

Juegos de referencia: `flechas` (respuesta con dos botones y tiempo límite), `igual` (flujo
rápido), `rayo` (reacción, estímulo sonoro), `constelacion` (secuencias, ensayos largos),
`pulso` (ritmo fijo, adaptación por partida), `enjambre` (movimiento continuo en `update`).

## El contrato

```ts
// src/motor/tipos.ts
interface GameDefinition<P> {
  id; numero; nombre; categoria; area; lema; descripcion; entrena; base;
  instrucciones;            // 2-4 frases cortas para el tutorial
  controles;                // { tactil, teclado }
  duracion;                 // segundos de la variante clásica (60-120)
  adaptacion;               // 'ensayo' (escalera) | 'partida'
  pasoEscalera?;            // niveles por acierto (0,4 por defecto; más si hay pocos ensayos por partida)
  nivelPrueba?;             // nivel de salida en la evaluación inicial, si el general (6) no le conviene
  alAgotar;                 // 'cortar' | 'terminar-ensayo'
  contrarreloj;             // { inicio, premio, castigo } en segundos
  ensayosZen;               // ensayos de una partida zen
  niveles(nivel): P;        // tabla de niveles 1..50
  columnas;                 // cómo se describe un nivel (selector de niveles y docs/dificultad.md)
  notaNiveles?;             // aclaración sobre la curva, cuando la tabla sola no la explica (docs/dificultad.md)
  metricas?;                // métricas propias (las de getResult().extra) y cómo enseñarlas
  cargar: () => import('./juego');
}
```

### Unidades y maquetación

El tablero se mide en **unidades**: su lado corto vale siempre 1000, sea un iPhone en vertical
(≈ 1000 × 1800) o un monitor 4K apaisado (≈ 1900 × 1000). `ctx.ancho`, `ctx.alto`, `ctx.cx`,
`ctx.cy` y `ctx.vertical` describen el tablero; cambian al girar o redimensionar, y entonces
el motor llama a `resize()`. Lo normal es tener un método `disponer()` que se llama desde
`init()` y desde `resize()`. `src/motor/disposicion.ts` trae ayudas (`repartir`, `rejilla`,
`rejillaCuadrada`, `encajar`…). Los botones de respuesta van abajo (pulgar en el móvil), con
al menos 120 unidades de alto.

### Lo que da el contexto (`this.ctx`) y la clase base

- `this.p`: parámetros del nivel en vigor (cambian solos cuando la escalera sube o baja).
- `this.azar`: generador con semilla. **Todo** el azar del juego sale de aquí (nunca `Math.random`).
- `this.despues(segundos, fn)` / `this.ctx.cancelar(id)`: temporizadores en tiempo de juego
  (se congelan con la pausa). La lógica va con temporizadores; las animaciones, con
  `this.animar(objeto, { x, y, alpha, escala, rot }, segundos, { curva, retardo, alTerminar })`.
- `this.texto(cadena, { tam, peso, color, anchoMax })`, `this.grafico()`, `this.contenedor()`,
  `this.boton({ id, texto, teclas, atajo, ancho, alto, color, dibujo })`.
- `this.ctx.texturas` (`brillo`, `disco`, `anillo`, `chispa`) para `Sprite`.
- `src/motor/figuras.ts`: `dibujarFigura(g, forma, x, y, r, color, relleno, giro)` (12 formas ×
  4 rellenos), `dibujarFlecha`, `dibujarMarca`. `src/motor/paleta.ts`: colores del tablero y
  `COLORES` (8 colores de estímulo con variante segura para daltonismo y una marca de forma).
- `this.ctx.sonido`: `efecto(nombre)`, `tecla(indice, x)`, `estimulo(notas)` (sonido con
  precisión de muestra; devuelve el instante real de salida), `pan(x)`, `color()`.
- `this.ctx.fx`: `particulas`, `anillo`, `texto`, `sacudir`, `destello`.
- `this.ctx.indicacion(texto)`: cartel breve sobre el tablero.
- `this.ctx.ui.barraTiempo(ancho, color)`: barra de tiempo de un ensayo (`.poner(fraccion)`).

### Ensayos, puntuación y medición

```ts
this.ctx.marcarEstimulo();                 // el estímulo se pinta en el próximo fotograma
const tr = this.trValido(e);               // ms desde el estímulo; null si fue anticipada (< 150 ms)
this.marcador.acierto({ tr, limite, peso, x, y });   // suma puntos, racha, escalera, sonido y partículas
this.marcador.fallo({ tipo: 'error' | 'omision' | 'comision', x, y });
this.ctx.seguir(retardo, () => this.nuevoEnsayo());   // encadena ensayos (y termina si toca)
```

- Un ensayo = una llamada a `acierto` o a `fallo`. Los aciertos parciales dentro de un ensayo
  (cada toque de una secuencia) no se anotan: se les da sonido propio (`sonido.tecla`).
- `limite` (ms) es el plazo del ensayo: da la bonificación por velocidad y las estrellas.
  Multiplícalo por `ctx.factorTiempo` (vale más de 1 en zen y en la práctica).
- La entrada llega en `onInput(e)`: `e.tipo` (`abajo`, `mueve`, `arriba`, `tecla`, `suelta`),
  `e.x`, `e.y` (unidades), `e.zona` (id del botón tocado o asociado a la tecla), `e.codigo`,
  `e.caracter`, `e.t` (marca de tiempo del evento del sistema).
- Todo juego se puede jugar entero con teclado en PC (atajos visibles en los botones o
  etiquetas de tecla sobre los elementos) y con el dedo en el móvil.
- Ningún juego depende solo del color: si el color distingue estímulos, con `ctx.daltonico`
  se usa `colorDe(c, true)` y se añade la marca de forma de ese color.
- `ctx.practica` es la práctica guiada del tutorial: sin plazos, con pistas (`boton.resaltar`,
  textos de ayuda) y empezando por lo fácil.
- En `init()` no se enseña ningún estímulo: se programa el primero con `despues`.
- Nada de reservar memoria en `update()`/`render()`: los objetos de escena se crean en
  `init()` y se reutilizan.

- Los textos del tablero se crean con `this.texto(…)` (o `ctx.ui.texto`). No les pongas
  `padding` en el estilo: PixiJS 8 desplaza los textos con relleno cuando el ancla no es 0.
- Si el juego necesita contenido voluminoso (un diccionario, un banco de preguntas), va en
  archivos aparte que solo importa `juego.ts`, nunca `definicion.ts`: el catálogo que se
  carga al arrancar debe seguir siendo ligero.

### Pruebas

`pruebas/juegos/catalogo.test.ts` comprueba automáticamente cada definición (metadatos, los 50
niveles, que la dificultad progrese, que no haya promesas médicas). Los generadores puros de
`definicion.ts` (series, puzles con solución única…) llevan además su propio archivo de
pruebas en `pruebas/juegos/`.

### Probarlo sin manos

`herramientas/autojuego.js` (solo desarrollo) juega dentro de la app real. Para que pueda
jugar a un juego nuevo hay que añadirle su «estrategia»: una función que mira el estado de la
escena (la fase, la respuesta correcta) y pulsa la tecla o el punto del tablero adecuados.
Conviene, por eso, que la escena guarde en campos con nombre claro la fase y la respuesta
correcta del ensayo en curso.

```js
const { jugar, posar, sesion, resumen } = await import('/herramientas/autojuego.js');
await jugar('regla', { duracion: 25 }, { precision: 0.85 });   // una partida; resultado en window.__auto
await posar('matrices', { modo: 'nivel', nivel: 40 }, 1500);    // para hacer una captura a mitad
await sesion('diaria', { duracion: 10 });                        // una sesión guiada entera
```

Con `?demo` en la dirección la app abre un perfil de demostración en memoria (once semanas de
historial) y con `?demo=vacio` uno recién estrenado: sirven para revisar las pantallas de
progreso, los logros, el informe y la bienvenida sin tocar los datos reales.
