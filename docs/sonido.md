# El sonido de Neura

Todo lo que suena en Neura —los 14 ambientes, la música, los efectos y los estímulos
auditivos de los juegos— **se genera por código en tiempo real**. No hay ni una grabación,
ni un bucle, ni una muestra: por tanto no hay derechos de autor de nadie, la app pesa muy
poco y ningún ambiente se repite jamás.

El código está en `src/audio/`; las pruebas (37, sobre el DSP puro) en
`pruebas/audio/audio.test.ts`.

## 1. Arquitectura

```
  [ambiente]──volumen──atenuación─┐
  [música]────volumen──atenuación─┤
  [efectos]───volumen─────────────┼─► mezcla ─► maestro ─► temporizador ─► LIMITADOR ─► salida
  [binaural]──volumen─────────────┤                                            └─► medidor
  envíos ─► reverberación ────────┘
```

| Pieza | Dónde | Qué hace |
| --- | --- | --- |
| `motor.ts` | hilo principal | Monta el grafo de Web Audio y ofrece la interfaz (`audio.ponerAmbiente`, `ponerMusica`, `efecto`, `estimulo`…). |
| `worklet/procesadores.ts` | **hilo de audio** | Registra los cuatro procesadores de AudioWorklet. |
| `worklet/ambientes*.ts` | hilo de audio | Los 14 generadores de ambiente. |
| `worklet/compositor.ts` | hilo de audio | Compone y toca la música adaptativa. |
| `worklet/sinte.ts` | hilo de audio | Sintetizador polifónico (música, efectos y estímulos). |
| `worklet/limitador.ts` | hilo de audio | Limitador maestro con anticipación. |
| `worklet/dsp.ts` | hilo de audio | Ruidos, filtros y osciladores básicos. |
| `efectos.ts`, `tonalidad.ts` | puros | Cada efecto descrito como notas; escalas y tónica comunes. |

**Por qué AudioWorklet**: el sonido se sintetiza en el hilo de audio del sistema, no en el
de la interfaz. Aunque la pantalla esté ocupada pintando partículas a 4K, el audio no se
entrecorta; y como la música se compone *dentro* del worklet (con su propio reloj, en
muestras), sigue sonando bien con la ventana en segundo plano.

Reglas del código que corre en el worklet: nada de reservar memoria mientras suena (todo se
crea al construir), todo determinista a partir de una semilla (por eso se puede probar con
Vitest sin navegador) y ninguna dependencia del DOM.

La **reverberación** usa una respuesta al impulso también generada por código (ruido con
caída exponencial que pierde brillo con el tiempo, más unas primeras reflexiones distintas
en cada canal).

El **limitador** final mira unos milisegundos por delante: cuando llega un pico, la ganancia
ya ha bajado. La salida no satura por muchas capas que coincidan.

## 2. Tres capas, cada una con su volumen

1. **Ambiente** — el paisaje de fondo para concentrarse.
2. **Música** — acompaña a la partida y reacciona a cómo juegas.
3. **Efectos** — respuesta inmediata a cada acción.

El mezclador (Más → Sonido y ambientes) tiene un volumen por capa, un volumen general,
silencio global, favoritos y temporizador de apagado. Los deslizadores siguen una curva
cuadrática, porque el oído es logarítmico: la mitad del recorrido suena a «la mitad».

Todas las capas están **calibradas** entre sí: cada ambiente y cada perfil de música tiene
una ganancia ajustada midiendo su nivel medio (RMS), para que al cambiar de juego o de
ambiente no haya saltos de volumen. Los ruidos agudos van algo más bajos porque el oído los
percibe más fuertes.

## 3. Los 14 ambientes

Cada ambiente es un generador que escribe audio estéreo muestra a muestra. La receta común:
**ruido filtrado + pequeños sucesos aleatorios + modulaciones que deambulan** (cada parámetro
elige de vez en cuando un destino nuevo al azar y se acerca despacio). Por eso no suenan a
bucle: no lo son.

| Ambiente | Cómo está hecho |
| --- | --- |
| Lluvia suave | Lecho de ruido rosa filtrado (el «shhh») y gotas sueltas: impulsos que excitan resonadores agudos repartidos por el estéreo. |
| Tormenta lejana | La lluvia en versión densa y oscura, con truenos a lo lejos: ruido marrón muy filtrado con varios retumbos encadenados. |
| Bosque con pájaros | Brisa entre las hojas, varios pájaros (cada uno una pequeña máquina de estados con su canto) y un carpintero lejano. |
| Río | Bandas de ruido cuya frecuencia y volumen se agitan deprisa (el borboteo) y burbujas: senos cortos que suben de tono al apagarse. |
| Olas | Dos trenes de olas desfasados (cada ola sube, rompe y se retira con un siseo largo) sobre el rumor del mar. |
| Viento en la montaña | Tres bandas de ruido (rugido, cuerpo y silbido) que siguen a ráfagas lentas. |
| Chimenea | Rugido grave del fuego con un leve aleteo, siseo tenue y chasquidos de leña de amplitud muy desigual. |
| Cafetería tranquila | Varias «personas» que no dicen nada inteligible: fuente glotal por tres filtros de formantes que saltan de vocal en vocal, con ritmo de sílabas y pausas; tintineo de tazas y, a ratos, la cafetera. |
| Biblioteca | Casi silencio: tono de sala muy bajo y, de tarde en tarde, una página, alguien que escribe, pasos amortiguados. |
| Estación espacial | Nota grave de parciales que respiran cada uno a su ritmo, zumbido de máquinas, ventilación y algún eco de sonar. |
| Flujo profundo | Colchón sonoro lento y cálido: siete voces que entran y salen eligiendo notas de un acorde que cambia muy despacio. |
| Ruido marrón | Grave y envolvente; muy estable a propósito. |
| Ruido rosa | Misma energía por octava; más cálido que el blanco. |
| Ruido blanco | Toda la banda por igual, suavizado arriba para que no canse. |

Los ambientes tonales (Estación espacial, Flujo profundo) se afinan con la misma tónica que
la música y los efectos.

### Ambiente por defecto de cada familia de juegos

| Familia | Ambiente | Música | Por qué |
| --- | --- | --- | --- |
| Memoria | silencio | Acordes suaves | Nada que compita con lo que hay que retener. |
| Atención | Ruido marrón | Nota grave sostenida | Un fondo estable que tapa distracciones. |
| Velocidad y reflejos | silencio | Pulso electrónico | El ritmo empuja; el ambiente estorbaría. |
| Flexibilidad | silencio | Texturas cambiantes | El timbre cambia de color cuando cambia la regla. |
| Razonamiento y cálculo | silencio | Piano generativo | Tranquila y sin prisa. |
| Lenguaje | Biblioteca | sin música | Con palabras conviene oír la voz interior. |
| Juegos de oído (Eco, n-back sonoro) | silencio | sin música | Nada que tape los estímulos. |

Cada juego admite su propia elección (se guarda por juego) desde su ficha.

## 4. Música adaptativa

La música es **generativa**: se compone mientras suena, con progresiones de acordes elegidas
por probabilidades de transición, y no se repite. Hay cinco perfiles:

| Perfil | Familia | Carácter |
| --- | --- | --- |
| Acordes suaves (`pads`) | Memoria | Acordes cálidos y lentos, sin melodía. Modo lidio. |
| Nota grave sostenida (`drone`) | Atención | Tónica y quinta casi inmóviles. |
| Pulso electrónico (`pulso`) | Velocidad | Bombo, bajo, arpegio y platos sobre una rejilla de semicorcheas. Modo dórico. |
| Texturas cambiantes (`texturas`) | Flexibilidad | Timbres que cambian de color poco a poco. |
| Piano generativo (`piano`) | Razonamiento | Piano eléctrico suave con frases que nunca se repiten. Escala mayor. |

El juego le manda tres números, y el compositor los suaviza y responde por **capas**:

| Parámetro | De dónde sale | Qué cambia |
| --- | --- | --- |
| **Intensidad** (0-1) | `0,2 + 0,5 · racha/15 + 0,3 · (nivel−1)/49` | Entran más capas, más brillo y más densidad. |
| **Tensión** (0-1) | Sube de 0 a 1 durante los **últimos 10 segundos** | Pulso agudo, platos y una subida de ruido filtrado. |
| **Tempo** | `94 + 0,9 · nivel + 1,2 · racha` (pulsaciones por minuto) | El perfil rítmico se acelera con la dificultad y la racha. |

Al acabar la partida, la música **resuelve** en el acorde de tónica. En Cambio de regla,
cada cambio de regla provoca además un cambio de color tímbrico.

En el entrenamiento diario **el sonido no se corta entre juegos**: el ambiente hace un
fundido cruzado de segundo y medio hacia el del juego siguiente y la música cambia de perfil
dejando que las notas que sonaban se apaguen solas.

### Atenuación automática

Cuando suena un efecto importante (récord, logro, fin de partida, subida de nivel, campana),
la música baja al 45 % y el ambiente al 72 % durante algo menos de un segundo, y vuelven
solos. El efecto se oye sin tener que competir.

## 5. Efectos en tonalidad

Música, ambientes tonales y efectos comparten **tónica y escala**. La tónica cambia cada día
(do, re, mi bemol, fa, sol o la), para que la app no suene siempre igual, y los efectos usan
la escala pentatónica de la tonalidad vigente: un acierto nunca desafina con la música.

- **Acierto**: una campanita cuya nota **sube por la pentatónica con la racha** (una nota por
  acierto; da la vuelta tras dos octavas y media). Desde el quinto acierto seguido se añade
  un brillo una octava arriba, y cada diez, un pequeño adorno.
- **Fallo**: grave, redondo y corto. Informa sin castigar.
- **Omisión**, **cuenta atrás**, **¡ya!**, **fin**, **récord**, **estrella**, **subida y bajada
  de nivel**, **logro**, **pausa**… cada uno es una pequeña figura en la misma escala.
- **Posición estéreo**: los efectos de acierto y fallo suenan desde donde estaba el estímulo
  en la pantalla (panorámica según su posición horizontal).

Todos los efectos están descritos como listas de notas en `efectos.ts`: funciones puras que
el motor convierte en mensajes para el sintetizador.

## 6. Estímulos auditivos y medición

En los juegos de oído (Eco, el canal sonoro de Pulso N-Back) el sonido **es** el estímulo, y
hay que saber cuándo se oyó de verdad:

1. La nota se programa en el reloj de audio con **precisión de muestra** (unos 60 ms en el
   futuro, para que nunca llegue tarde).
2. Ese instante se traduce al reloj de `performance.now()` con `getOutputTimestamp()`, que
   ya incluye la **latencia de salida** del dispositivo (y, si el navegador no lo ofrece, con
   la latencia que declara el contexto de audio).
3. El tiempo de reacción se mide desde ese instante, no desde que se dio la orden.

Los ocho sonidos del n-back sonoro son cuatro timbres muy distintos (marimba, campana, pitido
y soplo), cada uno en dos registros: se reconocen sin formación musical.

## 7. Tonos binaurales e isocrónicos (opcional)

Desactivados por defecto. Al activarlos, la app avisa de que **los binaurales necesitan
auriculares** y explica con honestidad qué son:

- **Binaural**: dos tonos puros, uno por oído, separados unos pocos hercios (alrededor de
  200 Hz). El «batido» no existe en el aire: lo construye el sistema auditivo.
- **Isocrónico**: un solo tono que se enciende y se apaga varias veces por segundo. Funciona
  también con altavoces.

Hay tres ritmos (6 Hz «calma», 10 Hz «relajado», 15 Hz «atento») y volumen propio. A algunas
personas les resulta agradable para concentrarse; **su efecto sobre el rendimiento no está
demostrado** y la app lo dice así.

## 8. iPhone

- **El audio solo puede arrancar tras un toque.** El primer gesto llama a
  `audio.desbloquear()`; hasta entonces se recuerda lo que debería estar sonando.
- **Interruptor lateral de silencio**: con la sesión de audio en modo «reproducción» la app
  suena aunque el interruptor esté activado (hay un ajuste, «Respetar el modo silencio»,
  para lo contrario).
- **Llamadas, Siri y cambios de app** suspenden el audio: al volver se reanuda y, si el
  sistema ha invalidado el contexto, se reconstruye el grafo entero.
- **Pantalla bloqueada (modo Enfoque)**: la salida se encamina por un elemento de audio, que
  el sistema trata como reproducción multimedia. Añade algo de latencia, así que solo se
  activa fuera de las partidas.

## 9. Temporizador de apagado

Desde el mezclador se puede programar el apagado del ambiente y la música. Los últimos 20
segundos son un fundido de salida.

## 10. Licencias

No hay sonidos de terceros que citar. El código de síntesis es propio; las únicas ideas
tomadas de la literatura son técnicas de dominio público: el filtro de variable de estado
con topología TPT (Zavalishin), el filtro de ruido rosa de Paul Kellet y la corrección
polyBLEP para reducir el aliasing de los osciladores.
