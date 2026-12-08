# PROGRESO — Neura

> Documento vivo. Si retomas el proyecto en otra sesión, **lee esto primero** y continúa
> desde «Siguiente paso exacto». Leyenda: ✅ terminado y probado · 🟡 a medias · ❌ pendiente

_Última actualización: 2026-12-08 (sesión 1)_

## Resumen

**Versión 1.0 terminada, compilada y probada con las herramientas reales** (2026-12-08):

- los 24 juegos, el entrenamiento, las estadísticas, el sonido, el guardado y la documentación;
- `npm run typecheck`, `npm test` (499 pruebas) y `npm run build` pasan a la primera;
- la PWA compilada funciona **sin conexión** (probado apagando el servidor);
- `npm run exe` genera `entregables/NeuraPortable.exe` (4,4 MB), el instalador NSIS y el MSI;
  el portable crea `NeuraData/` junto al exe y recuerda la ventana;
- repositorio de Git con el historial por fases y las etiquetas `fase-1`, `fase-2`, `fase-3`
  y `v1.0`;
- **publicada** en GitHub: código en `https://github.com/victoribanez91-sudo/neura` (público),
  PWA en **`https://victoribanez91-sudo.github.io/neura/`** (GitHub Pages) y ejecutables de
  Windows en `https://github.com/victoribanez91-sudo/neura/releases` (versión «Neura v1.0»,
  compilados por GitHub).

**Probada en un iPhone real por el usuario** (2026-12-08): se instala desde Safari, funciona
sin conexión y el sonido va bien. Queda por probar ahí el traspaso por QR con la cámara.

## Evaluación neuropsicológica (rama `feat/evaluacion-neuropsicologica`, 2026-12-08)

Módulo nuevo **solo para el .exe** (el usuario pidió que la versión móvil quede como está):
doce pruebas en orden fijo, baremos reales, informe en PDF. Todo lo que hay que saber está en
`docs/evaluacion.md`. Código en `src/evaluacion/` (lógica y baremos) y `src/ui/evaluacion/`.

- Probado: 37 pruebas automáticas nuevas (536 en total), recorrido completo de las doce
  pruebas en el servidor de desarrollo con un jugador automático, y dentro del `.exe` real
  (aparece en Más, calibra a 60 Hz, dicta con la voz de Windows, guarda el perfil en
  `NeuraData`).
- La PWA compilada no lleva el módulo: mismos 62 archivos, y solo comparte el bloque de datos
  `estado.neuro`, vacío, para que las copias sean compatibles.
- **Pendiente del usuario**: el PDF del baremo de mayores de 49 años (ver
  `docs/baremos/LEEME.md`); sin él, con 50 años o más no hay comparación.
- Sin probar por una persona: nadie ha hecho la evaluación entera a mano; la exportación a
  PDF de este informe no se ha ejecutado dentro del `.exe` (usa el mismo camino que el
  informe mensual, que sí).
- No está en `main` ni publicado: falta que el usuario decida fusionar y sacar versión
  (etiqueta `v1.1`, subida sola).

## Estado del entorno (IMPORTANTE)

Instalado en el PC de desarrollo desde el 2026-12-08: **Node 26.14 (npm 11.21), Git 2.56,
Rust 1.100 y Visual Studio Build Tools 2022**. WebView2 ya venía con Windows. Cosas de este
PC que conviene saber:

- **La carpeta del proyecto tiene una ruta muy larga** (180 caracteres). Con ella, Rust falla
  al enlazar (`LNK1104`) si compila dentro de `src-tauri/target`. Hay que compilar con
  `CARGO_TARGET_DIR` apuntando a una carpeta corta (`scripts/copiar-exe.mjs` lo respeta).
  PowerShell 5.1 tampoco sabe recorrer `node_modules` entero.
- **PowerShell bloquea `npm.ps1` y `npx.ps1`** (política de ejecución por defecto) en las
  consolas normales: usar `npm.cmd` y `npx.cmd`. No se ha tocado la política del sistema.
- En una consola abierta antes de instalar las herramientas hay que refrescar el PATH.
- npm 11 avisa de que el guion de instalación de `esbuild` no está aprobado. No hace falta
  aprobarlo: Vite funciona igual.
- `.claude/launch.json` tiene tres servidores: `neura-dev` (Vite, puerto 5173), `neura-pwa`
  (la PWA compilada en `dist/`, puerto 4173; en el navegador integrado el service worker solo
  se registra si el puerto es exactamente el configurado) y `neura-sin-node` (el banco antiguo).

Antes de tener Node se trabajó con un **banco de pruebas sin Node** (carpeta `herramientas/`,
solo desarrollo, no entra en ninguna compilación). Sigue funcionando, pero ya no hace falta.
**Ojo:** su service worker se queda registrado en `localhost:5173`; si se ha usado en un
navegador, hay que darlo de baja antes de abrir ahí el servidor real de Vite.

- `herramientas/servidor.ps1`: servidor estático en PowerShell (`http://localhost:5173/`).
  Configurado en `.claude/launch.json` como `neura-sin-node`.
- `herramientas/sw-dev.js`: service worker que transpila TypeScript/TSX al vuelo. Las
  dependencias salen de un mapa de importación (`herramientas/arranque.js`) con las mismas
  versiones que `package.json`.
- `herramientas/tipos.html`: equivalente a `tsc --noEmit` en el navegador, con las
  declaraciones **reales** de todas las dependencias (también Vitest, Vite, sus complementos y
  los tipos de Node) y los mismos archivos que `tsconfig.json`: `src`, `pruebas` y
  `vite.config.ts`. Resultado en `window.__resultado`.
- `herramientas/pruebas.html[?f=filtro]`: ejecuta `pruebas/**/*.test.ts` con un mini Vitest
  (`herramientas/mod/vitest.js`; las pruebas deben ceñirse a su subconjunto de `expect`:
  no hay `toMatchObject`).
- `herramientas/autojuego.js`: jugador automático para revisar cada juego dentro de la app
  real (`jugar(id, opciones, {precision})`, `posar(...)`, `sesion(tipo, {duracion})`,
  `resumen()`). Se equivoca adrede según `precision`. Con partidas acortadas hay juegos que
  no llegan a 4 respuestas: entonces el nivel no se mueve (regla del motor, no un fallo).
- `herramientas/dificultad.js` + `herramientas/recibir.ps1`: generan `docs/dificultad.md` a
  partir del código de los juegos (ver la cabecera de `dificultad.js`).
- `herramientas/ampliar-diccionario.js` + `herramientas/vocabulario/`: amplían el diccionario
  de Anagramas (escriben `src/juegos/anagramas/extras.ts`).
- Ganchos de desarrollo en la app: `window.__jugar`, `__partida`, `__nav`, `__neura`,
  `__audio`. Con `?demo` en la dirección se abre un **perfil de demostración en memoria** con
  once semanas de historial (`src/dev/demo.ts`); con `?demo=vacio`, un perfil recién
  estrenado (para ver la bienvenida). Nada de esto existe en la versión publicada.

## Siguiente paso exacto

La versión 1.0 está cerrada y publicada. Lo que queda:

1. **En el iPhone**, lo que falta por comprobar (la instalación, el uso sin conexión y el
   sonido ya los ha confirmado el usuario): el traspaso por QR con la cámara, el audio con la
   pantalla bloqueada y los fotogramas por segundo. **En Android** (Chrome) no se ha probado
   nada: el usuario quiere instalarla también en un móvil Android.
2. Mantenimiento del flujo de GitHub Actions: las acciones que usa (`checkout@v4`,
   `setup-node@v4`, `upload-artifact@v4`, `download-artifact@v4` y
   `softprops/action-gh-release@v2`) funcionan, pero GitHub avisa de que están hechas para
   Node 20 y las ejecuta con Node 24; conviene subirlas de versión cuando se toque el flujo
   (y comprobar entonces el flujo entero: un cambio ahí puede romper la publicación).
3. Mejoras posibles, sin urgencia: ampliar el diccionario de Anagramas con un diccionario
   libre completo (habría que descargarlo y citar su licencia) y firmar el `.exe` (sin firma,
   Windows SmartScreen avisa la primera vez).

Cómo se publica: cada cambio que llega a `main` pasa tipos y pruebas en GitHub y vuelve a
publicar la PWA en Pages. Para una versión nueva con instaladores, crear la etiqueta (`v1.1`…)
y subirla **sola** (`git push origin v1.1`): GitHub no lanza el flujo cuando se suben más de
tres etiquetas a la vez, que es lo que pasó con `v1.0` (hubo que lanzarlo a mano desde
*Actions → Compilar → Run workflow* eligiendo la etiqueta).

Subir desde este PC: los comandos de Git que lanza el asistente no pueden pedir credenciales
(no se le permite abrir ventanas); la primera subida se autorizó desde el panel de Terminal
con el método de código (`GCM_GITHUB_AUTHMODES=device`). El permiso queda guardado en el
Administrador de credenciales de Windows.

Para recompilar: `npm run build` (PWA en `dist/`) y, con `CARGO_TARGET_DIR` en una ruta corta,
`npm run exe`. Ojo: `npm run exe` deja en `dist/` la variante para el ejecutable (sin service
worker); para publicar la PWA hay que volver a lanzar `npm run build`.

## Módulos

| Módulo | Estado | Notas |
| --- | --- | --- |
| Configuración (Vite, TS, PWA, Tauri) | ✅ | `tsc`, Vitest, `vite build` y `tauri build` pasan. La PWA precarga 62 archivos (2,2 MB); el paquete inicial pesa 250 kB comprimido y el motor de juego se carga aparte. |
| `src/nucleo` (azar, estadística, escalera, puntuación, fechas, formato, PDF) | ✅ | Con pruebas. |
| `src/datos` (almacén, integridad, copias, fusión, migraciones, QR, backends) | ✅ | IndexedDB real incluido. Backend Tauri probado dentro del ejecutable. |
| `src-tauri` (datos atómicos en NeuraData, ventana) | ✅ | Compila sin avisos. Probado: crea `NeuraData`, escribe estado, diario y copias, recuerda la ventana y adapta el tamaño inicial al monitor. |
| Motor de audio (`src/audio`) | ✅ | 14 ambientes, música generativa adaptativa (5 perfiles), efectos en tonalidad, limitador, mezclador, binaural/isócrono. |
| Motor de juego (`src/motor`) | ✅ | Escenario Pixi (4K, calidad gráfica), bucle con delta, entrada con marca de tiempo, marcador, escalera, tutorial/práctica, pausa, contrarreloj/zen, registro. |
| Interfaz (`src/ui`) | ✅ | Inicio, Juegos, ficha de juego, partida, resultado, sesión guiada, respiración, Enfoque, Sonido, Ajustes, Progreso (panel con gráficas), Logros y récords, Copias de seguridad, Informe mensual, Acerca de, bienvenida y avisos de arranque. |
| Entrenamiento (`src/entrenamiento`) | ✅ | Evaluación inicial (8 pruebas), sesión diaria, ciclo de 4 semanas (3 + descarga) con reevaluación, retos semanal y de fin de semana. |
| Progreso (`src/progreso`) | ✅ | Índices, racha, evolución, reflejos, mapa de calor, mejor hora y ambiente (sin confundir con la mejora de fondo), informe mensual, logros (59) y récords. |
| Modo Enfoque y respiración | ✅ | 25/5, 50/10 y a medida; reloj con hora real; minutos anotados. Pausa activa de 30 s opcional. |
| Exportar / importar / QR | ✅ | Archivo `.neura`, fusión sin duplicados, restaurar con aviso de lo que se dejaría de ver, QR animado (emisor y lector con cámara; ida y vuelta probada con las dos librerías, sin cámara real). |
| Informe mensual | ✅ | Imagen A4 dibujada con Canvas 2D; exporta PNG y PDF (generador de PDF propio). |
| Iconos y pantallas de arranque | ✅ | `scripts/generar-iconos.ps1` (PowerShell + System.Drawing): PWA, iPhone, `.ico` del exe. Ya generados. |
| Documentación (`README`, `docs/`) | ✅ | `README.md`, `docs/dificultad.md` (generado del código, 24 juegos), `docs/planificador.md`, `docs/sonido.md`, `docs/juegos.md`. |
| Ejecutables | ✅ | `entregables/NeuraPortable.exe` (4,4 MB), `Neura_1.0.0_x64-setup.exe` (NSIS, 2,2 MB) y `Neura_1.0.0_x64_es-ES.msi` (2,8 MB). No van en el repositorio (se generan con `npm run exe`); los que compila GitHub en cada etiqueta `v*` se descargan desde *Releases*. Los instaladores no se han ejecutado: solo el portable compilado en este PC. Sin firma digital. |
| GitHub Actions | ✅ | `.github/workflows/compilar.yml`: tipos, pruebas, PWA (y GitHub Pages), ejecutables de Windows y publicación en etiquetas `v*`. Estrenado el 2026-12-08 y todo pasó a la primera: tipos, pruebas y PWA (Ubuntu, Node 22), publicación en Pages, ejecutables (Windows, 3 min) y la versión «Neura v1.0» con el portable y los dos instaladores adjuntos. |
| Git | ✅ | Repositorio creado con `scripts/iniciar-git.ps1`: 16 commits en español por bloques de trabajo y etiquetas `fase-1`, `fase-2`, `fase-3` y `v1.0`. Rama `main`, con remoto `origin` en GitHub (`victoribanez91-sudo/neura`, público). |

## Juegos (24)

Todos: definición pura con tabla de 50 niveles + escena; adaptativo, 5 dificultades, selector
de 50 niveles, zen y contrarreloj; tutorial interactivo; táctil y teclado.

| # | Juego | Área | Estado |
| --- | --- | --- | --- |
| 1 | Constelación | Memoria | ✅ |
| 2 | Eco | Memoria | ✅ |
| 3 | Pulso N-Back | Memoria | ✅ |
| 4 | ¿Qué ha cambiado? | Memoria | ✅ |
| 5 | Rutas | Memoria | ✅ |
| 6 | Flechas | Atención | ✅ |
| 7 | Enjambre | Atención | ✅ |
| 8 | Intruso | Atención | ✅ |
| 9 | Tinta | Atención | ✅ |
| 10 | ¿Igual que antes? | Velocidad | ✅ |
| 11 | Semáforo | Velocidad | ✅ |
| 12 | Ojo de halcón | Velocidad | ✅ |
| 13 | Rayo | Reflejos | ✅ |
| 14 | Diana | Reflejos | ✅ |
| 15 | Al milímetro | Reflejos | ✅ |
| 16 | Cambio de regla | Flexibilidad | ✅ |
| 17 | Rotación | Flexibilidad | ✅ |
| 18 | Lluvia de cálculos | Cálculo | ✅ |
| 19 | Balanza | Razonamiento | ✅ |
| 20 | Torre | Razonamiento | ✅ |
| 21 | Estimación | Cálculo | ✅ |
| 22 | Matrices | Razonamiento | ✅ |
| 23 | Anagramas | Lenguaje | ✅ (7.000 palabras propias, 220.000 formas válidas) |
| 24 | Palabra exacta | Lenguaje | ✅ (586 preguntas propias) |

## Decisiones tomadas (y por qué)

- **Stack**: el recomendado (TypeScript estricto + Vite + React + PixiJS v8 + Framer Motion +
  Web Audio/AudioWorklet + Dexie + Tauri 2 + vite-plugin-pwa). Sin cambios.
- **Identificadores y comentarios en español** en todo el código propio. Única excepción: la
  interfaz común de los juegos conserva los nombres de la especificación (`GameDefinition`,
  `init`, `update`, `render`, `onInput`, `getResult`).
- **Cada juego son dos archivos**: `definicion.ts` (metadatos + tabla de 50 niveles; código
  puro, se prueba en Node y se carga al arrancar) y `juego.ts` (la escena; se descarga al
  jugar junto con PixiJS, para que la app arranque rápido).
- **Unidades del tablero**: el lado corto del tablero mide siempre 1000 unidades, en un iPhone
  o en 4K. Los juegos maquetan en esas unidades; el motor escala y rasteriza los textos a la
  resolución final. El marcador (puntos, racha, nivel, tiempo) es DOM/React por nitidez y
  accesibilidad; los estímulos van en el lienzo para controlar el instante en que se pintan.
- **Medición**: inicio del estímulo = marca del fotograma que lo pinta + un periodo de
  refresco; respuesta = `event.timeStamp` de `pointerdown`/`keydown`; estímulos sonoros
  programados en el reloj de audio con la latencia de salida compensada. Anticipadas
  (< 150 ms) y ensayos con pausa no entran en los tiempos de reacción.
- **Variantes**: clásico (reloj), zen (sin reloj, cupo de ensayos, límites ×1,6) y
  contrarreloj (reloj corto que suma con aciertos y resta con fallos). Zen y contrarreloj no
  mueven el nivel adaptativo guardado ni dan estrellas.
- **Tutorial** = tarjeta de instrucciones + práctica guiada con el propio juego (nivel 1, sin
  prisa, con pistas, 3 aciertos). La primera vez sale solo; después, desde la ficha del juego.
- **Guardado como diario de partidas**: las partidas son registros inmutables con `id` único
  repartidos en un documento por mes (`partidas-AAAA-MM`, mes en UTC); el resto (ajustes,
  progreso, plan) va en un documento `estado`. El progreso por juego se **reconstruye del
  diario** en cada arranque, así un cierre brusco nunca deja datos incoherentes y fusionar dos
  dispositivos es unir diarios por `id`.
- **Suma de comprobación SHA-256 sobre JSON canónico** (claves ordenadas) dentro de cada
  documento, para que el archivo siga siendo JSON legible y editable sin romper la suma por
  cambios de sangrado.
- **Lado nativo propio en vez de `plugin-fs`**: órdenes Rust pequeñas (`datos_leer`,
  `datos_escribir`…) con escritura atómica real (temporal + `fsync` + renombrado) y rutas
  confinadas a `NeuraData`. Menos permisos y control total.
- **Modo portable**: se activa si el .exe se llama «…portable…» o si ya existe `NeuraData`
  a su lado. La versión instalada guarda en `%APPDATA%` para que desinstalar no borre nada.
- **Estado de la ventana** guardado por código propio en `NeuraData/ventana.json` (viaja con
  la versión portable; el plugin oficial lo guardaría fuera).
- **Copias = mismo formato que la exportación** (`.neura`, JSON con suma + gzip): cualquier
  archivo de `NeuraData/copias/` se puede importar tal cual en el iPhone.
- **Importar fusiona; restaurar sustituye (y lo avisa)**: el diálogo de restaurar dice
  cuántas partidas posteriores se dejarían de ver y ofrece «Fusionar». Los ajustes solo se
  sustituyen si el usuario lo elige. Antes de importar, restaurar o borrar se guarda copia.
- **QR animado**: la copia `.neura` se reparte en tramas de 600 bytes (cabecera con serie,
  índice y total) que se muestran en bucle; el lector las junta en cualquier orden. Así el
  QR lleva TODO el historial y se importa por el mismo camino que un archivo.
- **Escalera adaptativa**: método arriba-abajo ponderado (Kaernbach) con objetivo del 80 %
  (un fallo baja 4 veces lo que sube un acierto), arranque rápido y afinado tras 6 inversiones.
  En juegos donde el nivel no puede cambiar a mitad de bloque (n-back) se ajusta por partida.
  Con menos de 4 respuestas en una partida el nivel no se mueve.
- **Audio 100 % sintetizado en AudioWorklet** (ambientes, música generativa y efectos): ni una
  muestra grabada, cero licencias. La música se compone dentro del worklet para que no dependa
  de temporizadores del hilo principal (sigue sonando con la pestaña en segundo plano).
- **Escenario de juego siempre oscuro**, también con el tema claro: contraste y condiciones de
  medición idénticas con ambos temas.
- **Un solo lienzo WebGL para toda la app** (se reutiliza entre partidas). WebGL y no WebGPU:
  funciona igual en WebView2 y en Safari de iPhone.
- **Gráficas propias en SVG** (radar, líneas, mapa de calor, barras divergentes), sin
  librería. Colores de serie comprobados (banda de luminosidad, daltonismo, contraste) en
  oscuro y en claro; los colores de identidad de las áreas solo se usan en iconos, no como
  series. Cada gráfica tiene leyenda, etiquetas directas, cursor al pasar y tabla de datos.
- **«Mejor hora» y «mejor ambiente»** comparan cada partida con las partidas vecinas del mismo
  juego (no con la media de siempre), para que la mejora de fondo no parezca un efecto de la
  hora. Si no hay datos bastantes o la diferencia es pequeña, la app lo dice.
- **Evaluación**: ocho pruebas de 60 s (una por área), unos 11 minutos con las transiciones.
  Todas salen del nivel 6 salvo Anagramas, que sale del 7 (`nivelPrueba` en su definición):
  el 6 cae allí en el final de la banda de 4 letras, con solo palabras poco frecuentes.
- **Logros**: 59, calculados del diario (se pueden recalcular tras importar). Premian
  constancia y progreso propio; ninguno empuja a jugar de más en un día.
- **Récord**: solo se anuncia cuando había una marca que batir. La primera partida de un
  juego, o la primera en contrarreloj, bate un cero y no se celebra.
- **Informe mensual dibujado con Canvas 2D** (no captura de pantalla): sale idéntico en todos
  los dispositivos, en A4. El PDF se genera con un escritor mínimo propio (una página con la
  imagen en JPEG), sin librería.
- **Iconos por código con PowerShell + System.Drawing** en vez de un script de Node: se pueden
  generar en este PC sin instalar nada y el resultado queda en el repositorio.
- **Números**: formato español con punto de millares también en cuatro cifras («9.968»), para
  que los marcadores queden alineados.
- **Anagramas, curva por bandas**: la longitud de la palabra manda (4 a 10 letras). Dentro de
  cada banda el vocabulario pasa de cotidiano a poco frecuente y el plazo se acorta; al ganar
  una letra se vuelve a lo cotidiano y los dos primeros niveles dan la primera letra. La
  dificultad hace, pues, un pequeño diente de sierra entre bandas: es deliberado.
- **Anagramas, diccionario propio en tres capas**: palabras objetivo (`palabras.ts`), verbos
  que se conjugan por código (`verbos.ts`) y una ampliación (`extras.ts`) con unas 1.000
  palabras y verbos que nunca salen pero dan otra respuesta válida. La ampliación la escribe
  una herramienta a partir de 20.000 palabras candidatas redactadas para el proyecto, de las
  que solo conserva las que comparten letras con alguna palabra objetivo. Casi la mitad de las
  palabras admiten así más de una respuesta. Las malsonantes se aceptan pero nunca se enseñan.
- **Tipos de Node en `tsconfig.json`** (`"types": ["vite/client", "node"]`) y `@types/node`
  entre las dependencias de desarrollo: Vitest y la configuración de Vite los traen de todos
  modos, y así el resultado no depende de por dónde entren. Por eso los temporizadores se
  guardan como `ReturnType<typeof setTimeout>` o se usan con `window.setTimeout`.
- **Historial de Git creado al final**: sin Git durante el desarrollo, el historial se crea
  con un guion, por bloques de trabajo en el orden de las fases. Los commits intermedios
  agrupan por temas; el estado que se compila y se prueba entero es el último (`v1.0`).
- **Motor de juego en un paquete aparte**: `PantallaPartida` (con el motor y PixiJS) se carga
  con `React.lazy` desde `src/ui/partida/PartidaPerezosa.tsx` y se adelanta cuando la app
  queda en reposo. El paquete inicial bajó de 360 a 250 kB comprimidos.
- **Tamaño inicial de la ventana adaptado al monitor**: sin geometría guardada, la ventana no
  pasa del 92 % del ancho ni del 86 % del alto del monitor y se centra (un portátil de
  1280 × 800 no da para los 1360 × 860 de la configuración).
- **Las columnas de las rejillas de maquetación son `minmax(0, 1fr)`** (`.pantalla__dentro`,
  `.seccion`, la bienvenida): una columna automática crece hasta el ancho mínimo de su
  contenido, y un solo control ancho ensanchaba la pantalla entera en un móvil. Los botones a
  todo el ancho parten su rótulo si no cabe.

## Errores encontrados y corregidos (para no repetirlos)

- `envolver()` calculaba la suma, esperaba y luego serializaba el objeto vivo: si los datos
  cambiaban entre medias, el archivo salía con una suma que no cuadraba. Ahora se serializa
  todo antes de la primera espera (hay prueba de regresión).
- Al recuperar un mes desde su respaldo no se unían las partidas más nuevas de la última
  copia de seguridad. Corregido en `Almacen.abrir()`.
- En modo solo lectura (datos de una versión futura) se podía crear copias, restaurar y
  borrar. Ahora se rechaza.
- **PixiJS 8.9: restos de letras al final de los textos del lienzo** cuando el tablero se
  pinta a escala menor que 1 (ventanas pequeñas, pantallas de densidad 1). Pixi limpia el
  lienzo de texto reutilizado con la escala del último texto aún puesta. Corregido en
  `src/motor/escenario.ts` (`corregirLimpiezaDeTextos`): se quita la transformación antes de
  limpiar.
- **PixiJS 8.9: los textos con `padding` se pintan desplazados** (−2 · relleno · ancla): los
  centrados quedaban corridos arriba y a la izquierda (8 unidades una etiqueta de 50, 17 un
  texto de 112). `Kit.texto` ya no pone relleno; comprobado que con Inter no se cortan
  tildes ni rabos de letra.
- `ctx.seguir(retardo, fn)` solo miraba si el tiempo estaba agotado al llamarlo: si se agotaba
  durante la espera empezaba un ensayo de más. Ahora se comprueba también al cumplirse.
- El logotipo SVG compartía el identificador del degradado entre copias: con la barra lateral
  oculta (móvil), las demás copias perdían el trazo. Cada copia lleva ahora su identificador.
- `esm.sh` servía versiones incompatibles de las dependencias de Framer Motion y PixiJS por
  duplicado (solo afecta al banco sin Node): fijadas en `herramientas/arranque.js`.
- Si el backend de Tauri falla dentro del .exe, la app caía a IndexedDB sin decir nada. Ahora
  lo avisa al arrancar y en Copias de seguridad.
- **Curva `rebote` en recorridos largos**: animar la posición con rebote hace que el objeto
  se pase un 10 % del recorrido; en Anagramas una ficha que cruzaba el tablero se salía de su
  casilla (y de la pantalla) un instante. La posición frena sin pasarse y el muelle va solo en
  el tamaño.
- **`position: sticky` y relleno del contenedor**: Chromium mide el `bottom` de un elemento
  pegajoso desde la caja de contenido del contenedor que se desplaza, es decir, descontando
  su relleno. El botón «Jugar» de la ficha flotaba 80 px más arriba de lo debido y tapaba
  texto en ventanas bajas. El hueco para la barra de navegación va ahora en
  `.pantalla__dentro` y `.pantalla` no lleva relleno abajo.
- La pantalla de resultado anunciaba «Nuevo récord (antes 0)» en la primera partida en
  contrarreloj de un juego ya jugado en clásico. Ver «Récord» en las decisiones.
- **`tsc` real frente al banco del navegador**: el banco comprobaba las pruebas contra un
  Vitest de mentira y no incluía `vite.config.ts`, que necesita los tipos de Node. Ahora usa
  las declaraciones reales y los mismos archivos que `tsconfig.json`. (La caché de tipos del
  banco va por paquete y versión: al cambiar el filtro de un paquete hay que cambiarle el
  nombre.)
- **`LNK1104` al compilar Rust**: la ruta de la carpeta del proyecto es tan larga que los
  archivos intermedios pasan de 260 caracteres. Se compila con `CARGO_TARGET_DIR` en una ruta
  corta. No era un fallo del código: el lado nativo compiló a la primera y sin avisos.
- **Primer arranque del `.exe` en una pantalla pequeña**: la ventana por defecto no cabía y
  Windows la pegaba a la esquina, con la parte de abajo tras la barra de tareas. Ver «Tamaño
  inicial de la ventana» en las decisiones.
- **Desbordamiento horizontal en el iPhone** en la bienvenida (el botón principal no cabía y
  empujaba el contenido 15 px fuera) y en Ajustes (42 px, por unos segmentos con cuatro
  opciones). Ver «Las columnas de las rejillas» en las decisiones. Repasadas las quince
  pantallas a 375 px: ninguna se sale ya.

## Errores conocidos / pendientes de verificar

- **En un iPhone real** el usuario ha confirmado (2026-12-08) la instalación desde Safari, el
  uso sin conexión y el sonido; no informó de nada cortado en pantalla. Sin probar: lectura
  de QR con la cámara, audio con la pantalla bloqueada y fotogramas por segundo.
- **Nada probado en Android**: debería ir bien en Chrome (mismo motor que el navegador de las
  pruebas), pero no se ha visto en un móvil real.
- Los instaladores (NSIS y MSI) se generan bien pero no se han ejecutado; el `.exe` no lleva
  firma digital (aviso de SmartScreen).
- El ejecutable portable deja la caché de WebView2 en `%LOCALAPPDATA%\app.neura.entrenamiento`
  (el progreso sí va entero en `NeuraData`).
- En el `.exe`, la ventana solo se guarda en `ventana.json` si se ha movido o cambiado de
  tamaño alguna vez (si no, se abre siempre con el tamaño por defecto, que es lo mismo).
- El navegador integrado pausa las animaciones cuando la ventana de la app no está a la vista:
  las pruebas automáticas de juego (`autojuego.js`) solo avanzan con la ventana visible.
- En *Palabra exacta*, las preguntas vistas hace poco se recuerdan en el almacenamiento local
  del navegador (no en `NeuraData`): es una ayuda para no repetir, no parte del progreso.
- *Anagramas*: el diccionario es propio, no un diccionario completo. Puede quedar alguna
  palabra correcta sin reconocer como respuesta alternativa, y el generador de formas da por
  buena alguna que no existe («penso» junto a «pienso»); se prefirió aceptar de más.
- *Anagramas* en un iPhone, con palabras de 9 y 10 letras (niveles 38-50): las casillas de la
  respuesta miden unos 35-39 px de ancho, por debajo de los 44 pt. Las fichas de la bandeja y
  los botones sí los cumplen; quitar una letra concreta tocándola pide algo más de puntería
  (el botón «Borrar» quita la última).

## Recuento de verificación

Con las herramientas reales (Node 26, TypeScript 5.8, Vitest 3.2, Vite 7, Tauri 2):

- `npm run typecheck`: **0 errores** (`src`, `pruebas` y `vite.config.ts`).
- `npm test`: **35 archivos, 499 pruebas, 0 fallos**, en Node.
- `npm run build`: PWA con service worker y 62 archivos precargados. **Sin conexión**:
  servidor apagado, la app recarga, navega y abre un juego desde la caché.
- `npm run exe`: lado nativo sin avisos; portable e instaladores generados.
- **Dentro del ejecutable real** (conducido por el puerto de depuración de WebView2): arranque
  en carpeta limpia, bienvenida, ficha de juego, una partida entera de «¿Igual que antes?»
  (90 respuestas), resultado y pantalla de copias, sin errores. En disco quedan `estado.json`
  con su respaldo, `partidas/2026-12.json` con su suma de comprobación y dos copias `.neura`
  (diaria y mensual). Cierra limpio, sin temporales sueltos. La ventana movida se reabre en
  el mismo sitio y con el mismo tamaño.
- Servidor de desarrollo real (`npm run dev`): partida suelta y sesión diaria completas.
- **Publicada** (`https://victoribanez91-sudo.github.io/neura/`): carga con HTTPS bajo la
  subcarpeta, service worker activo con toda la precarga en caché (56 archivos: las 62
  entradas del manifiesto de precarga traen repetidos los cinco iconos y el manifiesto web,
  con la misma revisión, y Workbox los guarda una vez), manifiesto, iconos y pantallas de
  arranque accesibles, sin errores en consola, y un juego arranca. Lo que compila GitHub es
  idéntico a lo compilado en este PC (mismos nombres con huella en los 62).
- **Versión «Neura v1.0» en GitHub**: `NeuraPortable.exe` (4,41 MB), `Neura_1.0.0_x64-setup.exe`
  (2,21 MB) y `Neura_1.0.0_x64_es-ES.msi` (2,82 MB), compilados en los servidores de GitHub.
  No se han descargado ni ejecutado.

Además, de antes y repetido tras los últimos cambios:

- Rendimiento: 60 fps estables con el lienzo a 3840 × 2160 (4K real) en Enjambre y Diana a
  nivel 40, calidad automática, en el PC de desarrollo. Falta medirlo en un iPhone.
- Las quince pantallas caben a 375 px de ancho (iPhone) y a 1280 × 800 (portátil).
- En la app real, con el jugador automático: los 24 juegos completan una partida sin errores;
  evaluación inicial completa de 8 pruebas y sesión diaria completa (con resumen, racha y
  logros); copias (crear, restaurar, fusionar); QR de ida y vuelta (61 tramas generadas y
  leídas con las dos librerías); informe mensual (PNG y PDF generados).
- Anagramas, además: clásico, zen y contrarreloj; teclado y toques; pistas, intento fallido,
  respuesta alternativa, tutorial; vertical (iPhone y tableta) y apaisado, de 4 a 10 letras.
