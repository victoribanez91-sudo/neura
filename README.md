# Neura

Suite de entrenamiento cognitivo para **PC (hasta 4K)** e **iPhone**, con un solo código.

- **24 juegos** breves (60-120 s) sobre tareas clásicas de la psicología experimental:
  memoria, atención, velocidad, reflejos, flexibilidad, razonamiento, cálculo y lenguaje.
- **Dificultad que se ajusta sola** (escalera adaptativa al 75-85 % de aciertos), además de
  5 dificultades fijas, selector de 50 niveles, modo zen y contrarreloj. Todo desbloqueado.
- **Entrenamiento diario** de 10-15 minutos con evaluación inicial, ciclos de cuatro semanas
  y retos semanales.
- **Sonido generado por código**: 14 ambientes para concentrarse, música que reacciona a tu
  racha y efectos afinados con ella. Ni una grabación.
- **Modo Enfoque** (25/5, 50/10 o a medida) y respiración guiada.
- **Progreso**: índices por área, evolución, reflejos, constancia, logros, récords e informe
  mensual en imagen o PDF.
- **Evaluación neuropsicológica** (solo en el programa de Windows): doce pruebas en orden
  fijo, con baremos españoles ajustados por edad y estudios, informe de percentiles en PDF y
  repetición cada tres meses. Orientativa: no sustituye una evaluación profesional. Ver
  [docs/evaluacion.md](docs/evaluacion.md).
- **Tus datos son tuyos**: se guardan solos en tu dispositivo, con copias de seguridad
  automáticas, exportación e importación (`.neura`) y traspaso por código QR. Sin cuentas,
  sin conexión, sin seguimiento.

> **Honestidad científica.** Neura no es un producto sanitario: no diagnostica, no trata ni
> previene nada, y no promete «subir el cociente intelectual». Se mejora en lo que se
> practica; cuánto se traslada a otras actividades sigue en discusión. Sus índices sirven
> para ver tu propia evolución, no para compararte con nadie.

## Los 24 juegos

| # | Juego | Área | En qué consiste |
| ---: | --- | --- | --- |
| 1 | Constelación | Memoria | Repetir el orden en que se encienden las estrellas (bloques de Corsi). |
| 2 | Eco | Memoria | Repetir una serie de tonos; al final, solo de oído. |
| 3 | Pulso N-Back | Memoria | ¿Coincide con lo de hace N pasos? Posición y, en los niveles dobles, sonido. |
| 4 | ¿Qué ha cambiado? | Memoria | Detectar la figura que ha cambiado tras una pausa. |
| 5 | Rutas | Memoria | Recordar y repetir un camino por una cuadrícula. |
| 6 | Flechas | Atención | Responder a la flecha central ignorando las de los lados (tarea de flancos). |
| 7 | Enjambre | Atención | Seguir con la vista varios puntos entre otros iguales. |
| 8 | Intruso | Atención | Encontrar la figura distinta (búsqueda visual). |
| 9 | Tinta | Atención | Decir el color de la tinta, no lo que pone la palabra (Stroop). |
| 10 | ¿Igual que antes? | Velocidad | ¿Es la misma figura que la anterior? Rápido. |
| 11 | Semáforo | Velocidad | Responder a la señal… salvo cuando hay que frenar. |
| 12 | Ojo de halcón | Velocidad | Identificar lo del centro y localizar un destello en la periferia. |
| 13 | Rayo | Reflejos | Tiempo de reacción puro. También es el «medidor de reflejos» diario. |
| 14 | Diana | Reflejos | Tocar las dianas rápido y en el centro (ley de Fitts). |
| 15 | Al milímetro | Reflejos | Pulsar en el instante exacto en que el punto llega a la línea. |
| 16 | Cambio de regla | Flexibilidad | Clasificar por color, forma o tamaño según la regla que mande. |
| 17 | Rotación | Flexibilidad | ¿Es la misma figura girada, o su reflejo? |
| 18 | Lluvia de cálculos | Cálculo | Resolver operaciones antes de que lleguen al suelo. |
| 19 | Balanza | Razonamiento | Deducir qué figura pesa más a partir de varias balanzas. |
| 20 | Torre | Razonamiento | Reproducir el modelo en el mínimo de movimientos (torre de Londres). |
| 21 | Estimación | Cálculo | Decir dónde hay más sin contar, y situar números en una recta. |
| 22 | Matrices | Razonamiento | Descubrir el patrón y elegir la figura que falta. |
| 23 | Anagramas | Lenguaje | Formar la palabra con las letras desordenadas. |
| 24 | Palabra exacta | Lenguaje | Elegir la palabra que dice justo eso, entre casi sinónimos. |

## Cómo usarla

### En Windows (sin instalar)

Descarga `NeuraPortable.exe` de la
[última versión publicada](https://github.com/victoribanez91-sudo/neura/releases/latest).

`NeuraPortable.exe` es un único archivo. Cópialo donde quieras (también a un USB o a una
carpeta de OneDrive o Google Drive) y ábrelo. Crea a su lado una carpeta **`NeuraData`** con
todo tu progreso en archivos JSON legibles: llévate el ejecutable y esa carpeta, y te llevas
todo.

- **F11**: pantalla completa. La ventana recuerda tamaño, posición y monitor.
- Si prefieres instalarla, usa el instalador (`Neura_…_x64-setup.exe` o el `.msi`): entonces
  los datos van a tu carpeta de usuario y sobreviven a actualizaciones y desinstalaciones.
- Necesita Microsoft Edge WebView2, que ya viene con Windows 10 y 11. Ese motor guarda su
  caché en `%LOCALAPPDATA%\app.neura.entrenamiento`; ahí no hay nada de tu progreso.
- La primera vez, Windows puede avisar de que no conoce el programa (el ejecutable no lleva
  firma digital): «Más información» → «Ejecutar de todas formas».
- No abras la misma carpeta `NeuraData` en dos ordenadores a la vez.

### En el iPhone (app instalable)

1. Abre **<https://victoribanez91-sudo.github.io/neura/>** en **Safari** (antes de iOS 16.4
   es el único navegador del iPhone que permite instalarla).
2. Toca **Compartir** → **Añadir a pantalla de inicio**.

Desde ese icono se abre a pantalla completa y funciona **sin conexión**. En el iPhone los
datos viven dentro de la app instalada: si borras el icono, se borran. Neura te recuerda una
vez por semana que exportes una copia (Más → Copias de seguridad).

### En el navegador del ordenador

Abre la misma dirección en Chrome, Edge o Firefox. También se puede instalar como aplicación.

### Pasar el progreso de un dispositivo a otro

**Más → Copias de seguridad**. Dos caminos, y los dos **fusionan** (no se duplica nada ni se
pierde lo más reciente):

- **Pasar con QR**: un dispositivo muestra una secuencia de códigos QR y el otro la lee con
  la cámara. Sin cables ni nube.
- **Exportar / Importar archivo** `.neura`: por AirDrop, correo, USB o lo que prefieras.
  Cualquier archivo de `NeuraData/copias/` sirve tal cual.

## Compilar desde el código

### Requisitos (Windows)

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
winget install Rustlang.Rustup
winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

Node.js basta para la PWA; Rust y las Build Tools de C++ solo hacen falta para el `.exe`.
Después de instalarlos, abre una terminal nueva.

### Órdenes

| Orden | Qué hace |
| --- | --- |
| `npm install` | Instala las dependencias. |
| `npm run dev` | Servidor de desarrollo en `http://localhost:5173/`. |
| `npm run typecheck` | Comprueba los tipos (TypeScript estricto) de la app, las pruebas y la configuración. |
| `npm test` | Ejecuta las pruebas (Vitest). |
| `npm run build` | Compila la PWA en `dist/` (lista para cualquier alojamiento estático con HTTPS). |
| `npm run preview` | Sirve `dist/` para probar la PWA compilada. |
| `npm run tauri dev` | Abre la app de escritorio en modo desarrollo. |
| `npm run exe` | Compila el ejecutable y deja en `entregables/` **`NeuraPortable.exe`** y los instaladores (NSIS y MSI). |
| `npm run iconos` | Regenera iconos y pantallas de arranque (PowerShell; no hace falta normalmente). |

Si el proyecto está en una carpeta de ruta muy larga, la compilación de Rust falla al enlazar
(`LNK1104`: el enlazador de Windows no pasa de 260 caracteres). Se arregla compilando en una
carpeta corta, por ejemplo:

```powershell
$env:CARGO_TARGET_DIR = 'C:\neura-target'; npm run exe
```

### El historial de Git

El proyecto se escribió en un PC que aún no tenía Git, así que el historial se creó al final
con `scripts/iniciar-git.ps1`: un commit por bloque de trabajo, en el orden de las tres fases,
con las etiquetas `fase-1`, `fase-2`, `fase-3` y `v1.0`. El reparto está en
`scripts/historial-git.txt`. Los commits intermedios agrupan el trabajo por temas; el estado
que se compila y se prueba entero es `v1.0`.

### Publicar la PWA para el iPhone

`dist/` es una web estática con rutas relativas: funciona en la raíz de un dominio o en una
subcarpeta. El flujo de GitHub Actions incluido (`.github/workflows/compilar.yml`) la publica
en **GitHub Pages** en cada cambio de la rama principal (activa una vez *Settings → Pages →
Source: GitHub Actions*), y en cada etiqueta `v*` compila los ejecutables de Windows y los
adjunta a una publicación.

Este repositorio ya lo hace: la PWA está en <https://victoribanez91-sudo.github.io/neura/> y
los ejecutables, en [Releases](https://github.com/victoribanez91-sudo/neura/releases). Con el
plan gratuito de GitHub, Pages solo funciona en repositorios públicos; y la página publicada
la puede abrir cualquiera que tenga la dirección (restringirla exige GitHub Enterprise Cloud).

Para sacar una versión nueva, crea la etiqueta y súbela **sola** (`git push origin v1.1`):
GitHub no lanza el flujo cuando se suben más de tres etiquetas de una vez. Si pasa, se puede
lanzar a mano en *Actions → Compilar → Run workflow*, eligiendo la etiqueta.

## Cómo está hecho

| Tecnología | Para qué |
| --- | --- |
| TypeScript estricto + Vite + React | Aplicación e interfaz. |
| PixiJS 8 (WebGL) | Los juegos: 60 fps, a la densidad real de la pantalla, hasta 4K. |
| Motion (Framer Motion) | Transiciones de la interfaz. |
| Web Audio + AudioWorklet | Todo el sonido, sintetizado fuera del hilo de la interfaz. |
| IndexedDB (Dexie) / archivos (Tauri) | Guardado, detrás de una única capa de datos. |
| vite-plugin-pwa | App instalable y sin conexión en el iPhone. |
| Tauri 2 | Ejecutable de Windows pequeño (usa el WebView2 del sistema). |

```
src/
  nucleo/         Azar con semilla, estadística, escalera adaptativa, puntuación, fechas, PDF
  datos/          Almacén, integridad (SHA-256), copias, fusión, migraciones, QR, backends
  audio/          Motor de audio; worklet/ = ambientes, compositor, sintetizador, limitador
  motor/          Motor de juego común: escenario Pixi, bucle, entrada, marcador, registro
  juegos/<id>/    Cada juego: definicion.ts (pura, 50 niveles) + juego.ts (la escena)
  entrenamiento/  Evaluación, planificador diario, ciclo de 4 semanas, retos
  progreso/       Índices, estadísticas, logros y récords
  app/            Servicios de la app (arranque, navegación, avisos, logros)
  plataforma/     Lo que cambia entre exe, iPhone y navegador (archivos, ventana, entorno)
  ui/             Pantallas y componentes de React, estilos
src-tauri/        Lado nativo (Rust): carpeta NeuraData con escritura atómica, ventana
pruebas/          Pruebas (Vitest)
docs/             Documentación técnica
herramientas/     Banco de pruebas sin Node (solo desarrollo; no entra en la compilación)
```

Documentación:

- [`docs/dificultad.md`](docs/dificultad.md) — la escalera adaptativa y los 50 niveles de cada juego.
- [`docs/planificador.md`](docs/planificador.md) — cómo se decide el entrenamiento de cada día.
- [`docs/sonido.md`](docs/sonido.md) — cómo se genera todo el sonido.
- [`docs/juegos.md`](docs/juegos.md) — cómo se escribe un juego nuevo.
- [`PROGRESO.md`](PROGRESO.md) — estado del proyecto, decisiones y errores conocidos.

### Medición

Los tiempos se toman con `performance.now()`: el inicio de un estímulo es el fotograma en que
se pinta, la respuesta es la marca de tiempo del propio evento (`pointerdown` o `keydown`,
nunca `click`), y los estímulos sonoros se programan en el reloj de audio con la latencia de
salida compensada. Las respuestas de menos de 150 ms se descartan por anticipadas, los
tiempos se guardan separados por tipo de entrada (táctil, ratón, teclado) y las pausas largas
quedan anotadas.

### Tus datos

- **Guardado inmediato** al terminar cada partida; un entrenamiento a medias se retoma.
- **Escrituras atómicas** (archivo temporal + volcado a disco + renombrado) y respaldo de la
  versión anterior.
- **Suma de comprobación** en cada documento. Si uno está dañado se usa su respaldo y, si
  tampoco vale, la última copia de seguridad válida; la app siempre te lo cuenta.
- **Copias automáticas**: una por día jugado (las 30 últimas en PC, 10 en el iPhone) y una
  por mes en PC, más una copia previa antes de importar, restaurar o borrar.
- **Formato con versión** y migraciones probadas.

## Licencias y créditos

El código de Neura es original de este proyecto.

**Sonido.** No hay ninguna grabación ni muestra: los ambientes, la música y los efectos se
sintetizan en tiempo real. No hay, por tanto, audio de terceros que citar.

**Imágenes.** Iconos, logotipo e ilustraciones de los juegos están dibujados por código para
este proyecto.

**Palabras.** El diccionario de *Anagramas* (`src/juegos/anagramas/`: unas 7.000 palabras
objetivo de 4 a 10 letras repartidas en tres tramos de frecuencia, cerca de 2.900 verbos que
se conjugan por código y más de 200.000 formas válidas en total) y las 586 preguntas de
*Palabra exacta* son de elaboración propia para este proyecto y se publican como dominio
público ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.es)). No proceden de
ningún diccionario ni corpus de terceros. Casi la mitad de las palabras de *Anagramas* admiten
más de una respuesta (con las letras de GRANITO también vale INGRATO), y el juego las da
todas por buenas; aun así, al no salir de un diccionario completo, puede quedar alguna
palabra correcta sin reconocer. Añadirla es una línea en `palabras.ts`, y
`herramientas/ampliar-diccionario.js` busca más candidatas en las listas de
`herramientas/vocabulario/`.

**Dependencias.**

| Componente | Licencia |
| --- | --- |
| [Inter](https://rsms.me/inter/) (tipografía, vía Fontsource) | SIL Open Font License 1.1 |
| [React](https://react.dev/) | MIT |
| [PixiJS](https://pixijs.com/) | MIT |
| [Motion](https://motion.dev/) (Framer Motion) | MIT |
| [Dexie](https://dexie.org/) | Apache 2.0 |
| [Tauri](https://tauri.app/) | MIT / Apache 2.0 |
| [QR Code Generator](https://github.com/kazuhikoarase/qrcode-generator) | MIT |
| [jsQR](https://github.com/cozmo/jsQR) | Apache 2.0 |
| Vite, vite-plugin-pwa, Vitest, TypeScript (solo desarrollo) | MIT / Apache 2.0 |

**Tareas en las que se basan los juegos** (todas de la literatura científica, de uso libre):
amplitud visoespacial (bloques de Corsi), n-back, detección de cambios, tarea de flancos
(Eriksen), seguimiento de objetos múltiples, búsqueda visual, Stroop, comparación de
símbolos, go/no-go, campo de visión útil, tiempo de reacción simple, ley de Fitts,
anticipación de coincidencia, cambio de tarea, rotación mental, cálculo mental, torre de
Londres, sentido numérico, matrices progresivas, fluidez y precisión léxicas.
