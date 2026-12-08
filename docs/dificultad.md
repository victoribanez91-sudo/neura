# Dificultad y niveles

> Las tablas de este documento se generan a partir del código de cada juego
> (`herramientas/dificultad.js`): son exactamente los parámetros que usa la app.

Todos los juegos comparten la misma escala: **50 niveles**. Todo está desbloqueado desde el
primer día y cada juego se puede jugar de cuatro maneras:

| Modo | Qué hace |
| --- | --- |
| **Adaptativo** (por defecto) | La dificultad se ajusta sola durante la partida. |
| **5 dificultades fijas** | Fácil = nivel 6 · Normal = nivel 16 · Difícil = nivel 27 · Experto = nivel 38 · Élite = nivel 47. |
| **Selector de niveles** | Cualquiera de los 50 niveles, con su mejor puntuación y sus estrellas. |
| **Variantes** | Clásico (con reloj), **zen** (sin reloj) y **contrarreloj**. |

## Modo adaptativo: la escalera

El objetivo es que cada persona juegue en la zona en la que acierta **entre el 75 % y el
85 %** de las veces: lo bastante difícil para exigir, lo bastante fácil para no frustrar.

Se usa el método «arriba-abajo ponderado» (Kaernbach, 1991): cada acierto sube un poco el
nivel y cada fallo lo baja más. El equilibrio está donde lo ganado con los aciertos compensa
lo perdido con los fallos:

```
p · subida = (1 − p) · bajada      →      bajada = subida · p / (1 − p)
```

Con un objetivo del 80 %, **un fallo baja cuatro veces lo que sube un acierto**. Detalles:

- **Arranque rápido**: hasta el primer fallo las subidas valen el doble, para llegar antes a
  la zona útil si el nivel de partida se quedó corto.
- **Afinado**: a partir de la sexta inversión de sentido los pasos se reducen al 60 %, para
  estabilizar la estimación.
- **Paso por juego**: la subida base es de 0,4 niveles por acierto. Los juegos con pocos
  ensayos por partida (secuencias, rompecabezas) usan un paso mayor, indicado en cada ficha,
  para que la escalera tenga tiempo de encontrar el nivel.
- **Estimación**: el nivel de una partida es la media de los niveles visitados después del
  arranque. La partida siguiente empieza medio nivel por debajo, para entrar en calor.
- **Juegos por bloques** (el n-back): el nivel no puede cambiar a mitad de una serie, así que
  se ajusta de una partida a la siguiente: 93 % o más de aciertos, +2 niveles; 85 %, +1;
  entre 72 % y 85 %, se queda; por debajo del 72 %, −1; por debajo del 58 %, −2.

La escalera está probada con jugadores simulados (`pruebas/nucleo/nucleo.test.ts`): converge
al nivel real del jugador y lo mantiene entre el 75 % y el 85 % de aciertos.

## Nivel fijo, estrellas e índice

- A **nivel fijo** (dificultades y selector) el nivel no se mueve. Cada partida da de 0 a 3
  **estrellas**: 1 con el 60 % de aciertos; 2 con el 80 % y una rapidez razonable; 3 con el
  90 % y respondiendo con soltura. Se guarda la mejor marca de cada nivel.
- El **índice** de una partida (0-1000) son 20 puntos por «nivel efectivo»: en adaptativo, el
  nivel estimado por la escalera; a nivel fijo, el nivel jugado corregido por la precisión
  (con un 80 % de aciertos cuenta el nivel tal cual).
- La **puntuación** de cada acierto es `(50 + 10 · nivel) × rapidez × racha`: hasta un 50 %
  más por responder rápido y hasta el doble con 20 aciertos seguidos. Los fallos no restan:
  cortan la racha y, en adaptativo, bajan el nivel.

## Zen y contrarreloj

- **Zen**: sin reloj. La partida dura un número fijo de ensayos y los plazos de respuesta son
  un 60 % más largos. Para practicar con calma.
- **Contrarreloj**: se empieza con poco tiempo; cada acierto suma segundos y cada fallo los
  resta. La partida dura lo que aguantes.

Ninguna de las dos mueve el nivel adaptativo guardado ni da estrellas: las condiciones son
distintas y mezclarlas falsearía la medida.

## Los 24 juegos, nivel a nivel

En cada tabla aparecen los niveles 1, 5, 10… 50. Los intermedios siguen la misma progresión.

### Memoria

#### 1 · Constelación

*Memoria.* Unas estrellas se iluminan una tras otra. Cuando terminen, tócalas en el mismo orden. Cada acierto alarga la secuencia.

- **Qué entrena:** Memoria de trabajo visoespacial: retener durante unos segundos una serie de posiciones y su orden.
- **Tarea de referencia:** Tarea de bloques de Corsi.
- **Adaptación:** respuesta a respuesta, paso de 1,5 niveles.
- **Partida clásica:** 90 s · **zen:** 10 ensayos · **contrarreloj:** empieza con 40 s, +8 s por acierto y −6 s por fallo.

| Nivel | Secuencia | Cielo | Ritmo | Giro |
| ---: | --- | --- | --- | --- |
| 1 | 3 estrellas | 6 en el cielo | 0,85 s | Sin giro |
| 5 | 4 estrellas | 7 en el cielo | 0,81 s | Sin giro |
| 10 | 4 estrellas | 8 en el cielo | 0,77 s | Sin giro |
| 15 | 5 estrellas | 9 en el cielo | 0,73 s | Sin giro |
| 20 | 6 estrellas | 10 en el cielo | 0,68 s | Sin giro |
| 25 | 6 estrellas | 11 en el cielo | 0,64 s | Sin giro |
| 30 | 7 estrellas | 12 en el cielo | 0,60 s | Gira 30° |
| 35 | 8 estrellas | 13 en el cielo | 0,55 s | Gira 60° |
| 40 | 8 estrellas | 14 en el cielo | 0,51 s | Gira 90° |
| 45 | 9 estrellas | 15 en el cielo | 0,46 s | Gira 150° |
| 50 | 9 estrellas | 16 en el cielo | 0,42 s | Gira 180° |

#### 2 · Eco

*Memoria.* Suena una serie de tonos, cada uno en su pulsador. Cuando termine, repítela tocando los pulsadores en el mismo orden. En los niveles altos los pulsadores ya no se iluminan: solo cuenta el oído.

- **Qué entrena:** Memoria de trabajo auditiva: retener durante unos segundos una serie de sonidos y el orden en que han sonado.
- **Tarea de referencia:** Tareas de amplitud de memoria auditiva (repetir series), con el formato del clásico juego de luces y tonos.
- **Adaptación:** respuesta a respuesta, paso de 1,5 niveles.
- **Partida clásica:** 90 s · **zen:** 10 ensayos · **contrarreloj:** empieza con 40 s, +8 s por acierto y −6 s por fallo.

| Nivel | Serie | Pulsadores | Ritmo | Luz |
| ---: | --- | --- | --- | --- |
| 1 | 3 tonos | 4 pulsadores | 0,70 s | Con luz |
| 5 | 4 tonos | 4 pulsadores | 0,68 s | Con luz |
| 10 | 4 tonos | 4 pulsadores | 0,64 s | Con luz |
| 15 | 5 tonos | 5 pulsadores | 0,61 s | Con luz |
| 20 | 6 tonos | 5 pulsadores | 0,58 s | Luz al 91 % |
| 25 | 6 tonos | 6 pulsadores | 0,55 s | Luz al 45 % |
| 30 | 7 tonos | 6 pulsadores | 0,51 s | Solo sonido |
| 35 | 8 tonos | 7 pulsadores | 0,48 s | Solo sonido |
| 40 | 8 tonos | 7 pulsadores | 0,45 s | Solo sonido |
| 45 | 9 tonos | 8 pulsadores | 0,42 s | Solo sonido |
| 50 | 9 tonos | 8 pulsadores | 0,38 s | Solo sonido |

#### 3 · Pulso N-Back

*Memoria.* Una casilla se ilumina a cada pulso. Pulsa «Posición» si es la misma que hace N pasos. En los niveles dobles suena además un sonido: pulsa «Sonido» si es el mismo que hace N pasos.

- **Qué entrena:** Memoria de trabajo: mantener una serie en mente e ir actualizándola sin parar. La versión doble añade atención dividida entre vista y oído.
- **Tarea de referencia:** Tarea n-back (Kirchner, 1958) y su versión doble (Jaeggi y colaboradores).
- **Adaptación:** de una partida a la siguiente (por bloques).
- **Partida clásica:** 90 s · **zen:** 20 ensayos · **contrarreloj:** empieza con 40 s, +4 s por acierto y −5 s por fallo.

| Nivel | N | Canales | Ritmo | Señuelos |
| ---: | --- | --- | --- | --- |
| 1 | 1 atrás | Solo posición | 3,00 s | Sin señuelos |
| 5 | 1 atrás | Posición y sonido | 3,00 s | Sin señuelos |
| 10 | 2 atrás | Solo posición | 3,00 s | Sin señuelos |
| 15 | 2 atrás | Solo posición | 2,35 s | 17 % señuelos |
| 20 | 2 atrás | Posición y sonido | 2,65 s | 9 % señuelos |
| 25 | 3 atrás | Solo posición | 3,00 s | Sin señuelos |
| 30 | 3 atrás | Solo posición | 2,45 s | 14 % señuelos |
| 35 | 3 atrás | Posición y sonido | 2,75 s | 6 % señuelos |
| 40 | 3 atrás | Posición y sonido | 2,20 s | 20 % señuelos |
| 45 | 4 atrás | Solo posición | 2,20 s | 20 % señuelos |
| 50 | 4 atrás | Posición y sonido | 2,20 s | 20 % señuelos |

#### 4 · ¿Qué ha cambiado?

*Memoria.* Verás unas figuras durante un momento. Desaparecen y vuelven a aparecer con una sola distinta: tócala. Cuantas más figuras y más breve el vistazo, más difícil.

- **Qué entrena:** Memoria visual a corto plazo: retener varios objetos a la vez (su forma, su color y dónde están) durante unos segundos.
- **Tarea de referencia:** Tarea de detección de cambios (Luck y Vogel, 1997).
- **Adaptación:** respuesta a respuesta, paso de 1,2 niveles.
- **Partida clásica:** 90 s · **zen:** 10 ensayos · **contrarreloj:** empieza con 40 s, +7 s por acierto y −6 s por fallo.

| Nivel | Figuras | Vistazo | Pausa | Cambio |
| ---: | --- | --- | --- | --- |
| 1 | 3 figuras | 2,50 s | pausa de 0,90 s | Forma y color |
| 5 | 3 figuras | 2,37 s | pausa de 0,95 s | Forma y color |
| 10 | 4 figuras | 2,21 s | pausa de 1,01 s | Forma y color |
| 15 | 5 figuras | 2,04 s | pausa de 1,07 s | Forma o color |
| 20 | 5 figuras | 1,88 s | pausa de 1,13 s | Forma o color |
| 25 | 6 figuras | 1,72 s | pausa de 1,19 s | Forma o color |
| 30 | 7 figuras | 1,55 s | pausa de 1,26 s | Forma parecida |
| 35 | 7 figuras | 1,39 s | pausa de 1,32 s | Forma parecida |
| 40 | 8 figuras | 1,23 s | pausa de 1,38 s | Relleno o forma parecida |
| 45 | 9 figuras | 1,06 s | pausa de 1,44 s | Relleno o forma parecida |
| 50 | 10 figuras | 0,90 s | pausa de 1,50 s | Relleno o forma parecida |

#### 5 · Rutas

*Memoria.* Un camino se dibuja casilla a casilla sobre la rejilla y desaparece. Rehazlo desde la salida, arrastrando el dedo o tocando las casillas en orden.

- **Qué entrena:** Memoria de trabajo espacial: retener una trayectoria, es decir, una serie de posiciones encadenadas y su orden.
- **Tarea de referencia:** Tareas de memoria de recorridos sobre una rejilla, emparentadas con los bloques de Corsi y los laberintos de memoria.
- **Adaptación:** respuesta a respuesta, paso de 1,5 niveles.
- **Partida clásica:** 90 s · **zen:** 10 ensayos · **contrarreloj:** empieza con 40 s, +8 s por acierto y −6 s por fallo.

| Nivel | Rejilla | Camino | Ritmo | Salida |
| ---: | --- | --- | --- | --- |
| 1 | 4×4 | 4 casillas | 0,45 s | Salida marcada |
| 5 | 4×4 | 4 casillas | 0,43 s | Salida marcada |
| 10 | 4×4 | 6 casillas | 0,41 s | Salida marcada |
| 15 | 5×5 | 7 casillas | 0,38 s | Salida marcada |
| 20 | 5×5 | 8 casillas | 0,36 s | Salida marcada |
| 25 | 6×6 | 9 casillas | 0,34 s | Salida sin marcar |
| 30 | 6×6 | 10 casillas | 0,31 s | Salida sin marcar |
| 35 | 6×6 | 11 casillas | 0,29 s | Salida sin marcar |
| 40 | 7×7 | 12 casillas | 0,27 s | Salida sin marcar |
| 45 | 7×7 | 13 casillas | 0,24 s | Salida sin marcar |
| 50 | 7×7 | 14 casillas | 0,22 s | Salida sin marcar |

### Atención

#### 6 · Flechas

*Atención.* Aparece una fila de flechas. Indica hacia dónde apunta la del centro lo más rápido que puedas. Las de los lados intentarán despistarte.

- **Qué entrena:** Atención selectiva y control de la interferencia: quedarte con lo relevante cuando lo que lo rodea empuja hacia otra respuesta.
- **Tarea de referencia:** Tarea de flancos de Eriksen.
- **Adaptación:** respuesta a respuesta.
- **Partida clásica:** 75 s · **zen:** 40 ensayos · **contrarreloj:** empieza con 30 s, +1,2 s por acierto y −3 s por fallo.

| Nivel | Tiempo | Incongruentes | Flancos | Exposición |
| ---: | --- | --- | --- | --- |
| 1 | 2,40 s | 30 % | 2 | Fija |
| 5 | 2,18 s | 32 % | 2 | Fija |
| 10 | 1,91 s | 36 % | 4 | Fija |
| 15 | 1,67 s | 39 % | 4 | Fija |
| 20 | 1,45 s | 42 % | 4 | Fija |
| 25 | 1,25 s | 45 % | 4 | 460 ms |
| 30 | 1,07 s | 48 % | 6 | 400 ms |
| 35 | 0,91 s | 51 % | 6 ×3 filas | 340 ms |
| 40 | 0,79 s | 54 % | 6 ×3 filas | 280 ms |
| 45 | 0,70 s | 57 % | 6 ×3 filas | 210 ms |
| 50 | 0,65 s | 60 % | 6 ×3 filas | 150 ms |

#### 7 · Enjambre

*Atención.* Unos puntos se iluminan un momento. Después todos se vuelven iguales y empiezan a moverse. Cuando paren, señala los que estaban iluminados.

- **Qué entrena:** Atención dividida y sostenida: seguir varios objetos a la vez mientras se mueven y se cruzan con otros idénticos.
- **Tarea de referencia:** Tarea de seguimiento de múltiples objetos (Pylyshyn y Storm, 1988).
- **Adaptación:** respuesta a respuesta, paso de 2 niveles.
- **Partida clásica:** 90 s · **zen:** 6 ensayos · **contrarreloj:** empieza con 45 s, +10 s por acierto y −8 s por fallo.

| Nivel | A seguir | Enjambre | Velocidad | Duración |
| ---: | --- | --- | --- | --- |
| 1 | 2 puntos | 5 en total | 150 u/s | 5 s |
| 5 | 2 puntos | 5 en total | 175 u/s | 5 s |
| 10 | 3 puntos | 7 en total | 200 u/s | 6 s |
| 15 | 3 puntos | 8 en total | 230 u/s | 6 s |
| 20 | 4 puntos | 10 en total | 260 u/s | 7 s |
| 25 | 4 puntos | 10 en total | 285 u/s | 7 s |
| 30 | 5 puntos | 13 en total | 315 u/s | 7 s |
| 35 | 5 puntos | 13 en total | 345 u/s | 8 s |
| 40 | 6 puntos | 14 en total | 375 u/s | 8 s |
| 45 | 6 puntos | 14 en total | 400 u/s | 9 s |
| 50 | 6 puntos | 14 en total | 430 u/s | 9 s |

#### 8 · Intruso

*Atención.* Todas las figuras son iguales menos una. Encuéntrala y tócala cuanto antes. Al principio salta a la vista; después hay que fijarse en la combinación de forma y color, en el giro o en el relleno.

- **Qué entrena:** Atención selectiva y búsqueda visual: recorrer una escena con orden y dar con lo que importa entre muchos elementos parecidos.
- **Tarea de referencia:** Tarea de búsqueda visual (Treisman y Gelade, 1980): búsqueda por un rasgo y por conjunción de rasgos.
- **Adaptación:** respuesta a respuesta, paso de 0,5 niveles.
- **Partida clásica:** 75 s · **zen:** 30 ensayos · **contrarreloj:** empieza con 30 s, +2 s por acierto y −4 s por fallo.

| Nivel | Figuras | Plazo | Diferencia |
| ---: | --- | --- | --- |
| 1 | 6 figuras | 6,0 s | Otra forma y color |
| 5 | 9 figuras | 5,7 s | Otra forma y color |
| 10 | 12 figuras | 5,4 s | Otra forma o color |
| 15 | 16 figuras | 5,0 s | Otra forma o color |
| 20 | 19 figuras | 4,6 s | Otra forma o color |
| 25 | 23 figuras | 4,3 s | Conjunción |
| 30 | 26 figuras | 3,9 s | Conjunción |
| 35 | 30 figuras | 3,6 s | Conjunción |
| 40 | 33 figuras | 3,2 s | Giro o relleno |
| 45 | 37 figuras | 2,9 s | Giro o relleno |
| 50 | 40 figuras | 2,5 s | Giro o relleno |

#### 9 · Tinta

*Atención.* Aparece el nombre de un color escrito con tinta de un color. Elige el color de la tinta lo más rápido que puedas, aunque la palabra diga otra cosa. En niveles altos, si la palabra llega dentro de un marco, toca responder a lo que dice.

- **Qué entrena:** Atención selectiva e inhibición: responder a lo que se pide frenando una respuesta automática, como es leer.
- **Tarea de referencia:** Tarea de Stroop (1935), con ensayos de regla invertida en los niveles altos.
- **Adaptación:** respuesta a respuesta.
- **Partida clásica:** 75 s · **zen:** 40 ensayos · **contrarreloj:** empieza con 30 s, +0,9 s por acierto y −3 s por fallo.

| Nivel | Tiempo | Colores | Incongruentes | Marco |
| ---: | --- | --- | --- | --- |
| 1 | 3,00 s | 3 colores | 40 % no coinciden | Sin marco |
| 5 | 2,75 s | 3 colores | 43 % no coinciden | Sin marco |
| 10 | 2,45 s | 4 colores | 47 % no coinciden | Sin marco |
| 15 | 2,17 s | 4 colores | 51 % no coinciden | Sin marco |
| 20 | 1,91 s | 4 colores | 56 % no coinciden | Sin marco |
| 25 | 1,67 s | 5 colores | 60 % no coinciden | Sin marco |
| 30 | 1,45 s | 5 colores | 64 % no coinciden | 12 % con marco |
| 35 | 1,26 s | 5 colores | 68 % no coinciden | 16 % con marco |
| 40 | 1,09 s | 6 colores | 72 % no coinciden | 21 % con marco |
| 45 | 0,97 s | 6 colores | 76 % no coinciden | 25 % con marco |
| 50 | 0,90 s | 6 colores | 80 % no coinciden | 30 % con marco |

### Velocidad y reflejos

#### 10 · ¿Igual que antes?

*Velocidad.* Las figuras aparecen una tras otra. Para cada una, di si es exactamente igual que la anterior. En niveles altos también cuentan el color y el relleno.

- **Qué entrena:** Velocidad de procesamiento: comparar y decidir sobre información sencilla en muy poco tiempo, manteniendo la precisión.
- **Tarea de referencia:** Tareas de comparación sucesiva y velocidad perceptiva (como los subtests de búsqueda de símbolos).
- **Adaptación:** respuesta a respuesta.
- **Partida clásica:** 60 s · **zen:** 50 ensayos · **contrarreloj:** empieza con 25 s, +1 s por acierto y −3 s por fallo.

| Nivel | Tiempo | Formas | Rasgos | Casi iguales |
| ---: | --- | --- | --- | --- |
| 1 | 2,20 s | 3 formas | Solo forma | Sin trampas |
| 5 | 1,98 s | 3 formas | Solo forma | Sin trampas |
| 10 | 1,73 s | 4 formas | Forma y color | 31 % casi iguales |
| 15 | 1,50 s | 5 formas | Forma y color | 37 % casi iguales |
| 20 | 1,29 s | 6 formas | Forma y color | 42 % casi iguales |
| 25 | 1,11 s | 7 formas | Forma, color y relleno | 48 % casi iguales |
| 30 | 0,95 s | 7 formas | Forma, color y relleno | 53 % casi iguales |
| 35 | 0,81 s | 8 formas | Forma, color y relleno | 59 % casi iguales |
| 40 | 0,71 s | 9 formas | Forma, color y relleno | 64 % casi iguales |
| 45 | 0,63 s | 10 formas | Forma, color y relleno | 70 % casi iguales |
| 50 | 0,60 s | 10 formas | Forma, color y relleno | 75 % casi iguales |

#### 11 · Semáforo

*Velocidad.* Las señales llegan una tras otra. Si es de paso (círculo verde), toca lo antes posible. Si es de alto (otra forma), no toques. Casi todas son de paso: lo difícil es frenar a tiempo.

- **Qué entrena:** Velocidad de respuesta con control inhibitorio: reaccionar rápido sin dejarse llevar cuando toca parar.
- **Tarea de referencia:** Tarea go/no-go y, en los niveles altos, tarea de señal de stop (Logan y Cowan, 1984).
- **Adaptación:** respuesta a respuesta.
- **Partida clásica:** 60 s · **zen:** 40 ensayos · **contrarreloj:** empieza con 25 s, +0,5 s por acierto y −3 s por fallo.

| Nivel | Ritmo | Plazo | Señal de alto | Posición |
| ---: | --- | --- | --- | --- |
| 1 | cada 1,50 s | 900 ms | Alto en rojo | En el centro |
| 5 | cada 1,42 s | 840 ms | Alto en rojo | En el centro |
| 10 | cada 1,31 s | 770 ms | Alto en rojo | En el centro |
| 15 | cada 1,22 s | 700 ms | Alto en rojo | Posición variable |
| 20 | cada 1,12 s | 640 ms | Alto en rojo | Posición variable |
| 25 | cada 1,03 s | 580 ms | Alto en verde | Posición variable |
| 30 | cada 0,95 s | 530 ms | Alto en verde | Posición variable |
| 35 | cada 0,87 s | 480 ms | Alto casi igual | Posición variable |
| 40 | cada 0,80 s | 440 ms | Alto casi igual, 21 % tardíos | Posición variable |
| 45 | cada 0,74 s | 400 ms | Alto casi igual, 35 % tardíos | Posición variable |
| 50 | cada 0,70 s | 380 ms | Alto casi igual, 50 % tardíos | Posición variable |

#### 12 · Ojo de halcón

*Velocidad.* Mira al centro. Un destello muy breve enseña una figura en el centro y, a la vez, un punto en algún lugar alrededor. Después di qué figura era y señala dónde estaba el punto.

- **Qué entrena:** Velocidad perceptiva y amplitud del campo visual útil: recoger de un vistazo lo que hay en el centro y en la periferia a la vez.
- **Tarea de referencia:** Tarea de campo visual útil (UFOV; Ball y Owsley).
- **Adaptación:** respuesta a respuesta, paso de 1 nivel.
- **Partida clásica:** 75 s · **zen:** 12 ensayos · **contrarreloj:** empieza con 40 s, +4 s por acierto y −5 s por fallo.

| Nivel | Destello | Distancia | Distractores | Figuras |
| ---: | --- | --- | --- | --- |
| 1 | 500 ms | punto a 250 u | Sin distractores | figuras 0 % parecidas |
| 5 | 440 ms | punto a 267 u | Sin distractores | figuras 8 % parecidas |
| 10 | 370 ms | punto a 289 u | Sin distractores | figuras 18 % parecidas |
| 15 | 300 ms | punto a 310 u | 6 distractores | figuras 29 % parecidas |
| 20 | 240 ms | punto a 331 u | 8 distractores | figuras 39 % parecidas |
| 25 | 190 ms | punto a 353 u | 11 distractores | figuras 49 % parecidas |
| 30 | 150 ms | punto a 374 u | 13 distractores | figuras 59 % parecidas |
| 35 | 110 ms | punto a 396 u | 16 distractores | figuras 69 % parecidas |
| 40 | 90 ms | punto a 417 u | 19 distractores | figuras 80 % parecidas |
| 45 | 70 ms | punto a 439 u | 21 distractores | figuras 90 % parecidas |
| 50 | 60 ms | punto a 460 u | 24 distractores | figuras 100 % parecidas |

#### 13 · Rayo

*Reflejos.* Espera con calma. En un momento imprevisible caerá un rayo: toca la pantalla (o pulsa Espacio) lo antes posible. Si te adelantas, no cuenta.

- **Qué entrena:** Tiempo de reacción simple: la rapidez con la que detectas una señal y pones en marcha la respuesta. Es sensible al sueño, al cansancio y a la hora del día.
- **Tarea de referencia:** Tarea de tiempo de reacción simple con periodo de espera variable.
- **Adaptación:** respuesta a respuesta, paso de 0,8 niveles.
- **Partida clásica:** 60 s · **zen:** 20 ensayos · **contrarreloj:** empieza con 25 s, +2,5 s por acierto y −4 s por fallo.

| Nivel | Plazo | Espera | Señuelos | Sonoras |
| ---: | --- | --- | --- | --- |
| 1 | 900 ms | 2 s–3 s | Sin señuelos | Solo luz |
| 5 | 820 ms | 2 s–3 s | Sin señuelos | Solo luz |
| 10 | 730 ms | 2 s–3 s | Sin señuelos | Solo luz |
| 15 | 640 ms | 1 s–4 s | 14 % | Solo luz |
| 20 | 560 ms | 1 s–4 s | 18 % | Solo luz |
| 25 | 490 ms | 1 s–4 s | 23 % | Solo luz |
| 30 | 420 ms | 1 s–4 s | 27 % | 29 % sonoras |
| 35 | 360 ms | 1 s–4 s | 32 % | 34 % sonoras |
| 40 | 310 ms | 1 s–5 s | 36 % | 40 % sonoras |
| 45 | 270 ms | 1 s–5 s | 41 % | 45 % sonoras |
| 50 | 250 ms | 1 s–5 s | 45 % | 50 % sonoras |

#### 14 · Diana

*Reflejos.* Las dianas aparecen en cualquier punto y se van cerrando. Tócalas antes de que desaparezcan y lo más cerca posible del centro. En niveles altos se mueven, salen varias a la vez y hay señuelos que no debes tocar.

- **Qué entrena:** Rapidez y precisión del movimiento hacia un blanco: localizarlo, apuntar y acertar en muy poco tiempo.
- **Tarea de referencia:** Tareas de puntería rápida y ley de Fitts (1954).
- **Adaptación:** respuesta a respuesta.
- **Partida clásica:** 60 s · **zen:** 40 ensayos · **contrarreloj:** empieza con 25 s, +0,8 s por acierto y −3 s por fallo.

| Nivel | Tamaño | Duración | A la vez | Extras |
| ---: | --- | --- | --- | --- |
| 1 | radio 110 | 2,20 s | 1 diana | Quietas, sin señuelos |
| 5 | radio 104 | 2,04 s | 1 diana | Quietas, sin señuelos |
| 10 | radio 97 | 1,84 s | 1 diana | 8 % señuelos |
| 15 | radio 90 | 1,66 s | 2 a la vez | 11 % señuelos |
| 20 | radio 83 | 1,48 s | 2 a la vez | 14 % señuelos |
| 25 | radio 76 | 1,32 s | 2 a la vez | 16 % señuelos, se mueven a 55 u/s |
| 30 | radio 69 | 1,16 s | 2 a la vez | 19 % señuelos, se mueven a 80 u/s |
| 35 | radio 61 | 1,03 s | 3 a la vez | 22 % señuelos, se mueven a 105 u/s |
| 40 | radio 54 | 0,91 s | 3 a la vez | 25 % señuelos, se mueven a 130 u/s |
| 45 | radio 47 | 0,81 s | 3 a la vez | 27 % señuelos, se mueven a 155 u/s |
| 50 | radio 40 | 0,75 s | 3 a la vez | 30 % señuelos, se mueven a 180 u/s |

#### 15 · Al milímetro

*Reflejos.* Un punto avanza por una pista hacia una línea. Toca la pantalla (o pulsa Espacio) en el instante exacto en que la cruza. En niveles altos el punto se esconde antes de llegar y tendrás que calcular cuándo lo hace.

- **Qué entrena:** Anticipación temporal: estimar cuándo va a ocurrir algo que se mueve y sincronizar tu respuesta con ello, también cuando dejas de verlo.
- **Tarea de referencia:** Tareas de anticipación de coincidencia y de estimación del tiempo hasta el contacto.
- **Adaptación:** respuesta a respuesta, paso de 0,8 niveles.
- **Partida clásica:** 60 s · **zen:** 15 ensayos · **contrarreloj:** empieza con 30 s, +3 s por acierto y −4 s por fallo.

| Nivel | Margen | Recorrido | Tramo oculto | Pista |
| ---: | --- | --- | --- | --- |
| 1 | ± 120 ms | 2,2 s | A la vista | Siempre igual |
| 5 | ± 109 ms | 2,1 s | A la vista | Siempre igual |
| 10 | ± 97 ms | 2,0 s | A la vista | Siempre igual |
| 15 | ± 84 ms | 1,9 s | 15 % oculto | Siempre igual |
| 20 | ± 73 ms | 1,8 s | 21 % oculto | Siempre igual |
| 25 | ± 62 ms | 1,7 s | 28 % oculto | Siempre igual |
| 30 | ± 52 ms | 1,6 s | 34 % oculto | Dirección variable |
| 35 | ± 43 ms | 1,5 s | 41 % oculto | Dirección variable |
| 40 | ± 35 ms | 1,4 s | 47 % oculto | Dirección variable |
| 45 | ± 29 ms | 1,3 s | 54 % oculto | Dirección variable |
| 50 | ± 25 ms | 1,2 s | 60 % oculto | Dirección variable |

### Flexibilidad

#### 16 · Cambio de regla

*Flexibilidad.* Cada figura tiene un color y una forma. Un rótulo dice qué regla manda: con COLOR respondes al color; con FORMA, a la forma. La regla cambia cuando menos lo esperas y, en niveles altos, se suma una tercera: TAMAÑO.

- **Qué entrena:** Flexibilidad cognitiva: cambiar de criterio con rapidez y soltar la regla anterior, que es lo que más cuesta.
- **Tarea de referencia:** Paradigma de cambio de tarea con señal (task switching).
- **Adaptación:** respuesta a respuesta.
- **Partida clásica:** 75 s · **zen:** 40 ensayos · **contrarreloj:** empieza con 30 s, +1,3 s por acierto y −3 s por fallo.

| Nivel | Tiempo | Cambios | Aviso | Reglas |
| ---: | --- | --- | --- | --- |
| 1 | 3,00 s | 20 % de cambios | Aviso 800 ms antes | 2 reglas |
| 5 | 2,76 s | 22 % de cambios | Aviso 650 ms antes | 2 reglas |
| 10 | 2,48 s | 26 % de cambios | Aviso 500 ms antes | 2 reglas |
| 15 | 2,21 s | 29 % de cambios | Aviso 350 ms antes | 2 reglas |
| 20 | 1,96 s | 32 % de cambios | Aviso 200 ms antes | 2 reglas |
| 25 | 1,73 s | 35 % de cambios | Aviso 50 ms antes | 2 reglas |
| 30 | 1,52 s | 38 % de cambios | Sin aviso previo | 3 reglas |
| 35 | 1,34 s | 41 % de cambios | Sin aviso previo | 3 reglas |
| 40 | 1,18 s | 44 % de cambios | Sin aviso previo | 3 reglas |
| 45 | 1,07 s | 47 % de cambios | Sin aviso previo | 3 reglas |
| 50 | 1,00 s | 50 % de cambios | Sin aviso previo | 3 reglas |

#### 17 · Rotación

*Flexibilidad.* Verás dos figuras. La segunda está girada: decide si es la misma que la primera o su imagen en un espejo. Para saberlo tendrás que darle la vuelta mentalmente.

- **Qué entrena:** Rotación mental y flexibilidad espacial: transformar una imagen en la cabeza y mirarla desde otro punto de vista.
- **Tarea de referencia:** Tarea de rotación mental de Shepard y Metzler (1971).
- **Adaptación:** respuesta a respuesta, paso de 0,6 niveles.
- **Partida clásica:** 75 s · **zen:** 20 ensayos · **contrarreloj:** empieza con 35 s, +3 s por acierto y −4 s por fallo.

| Nivel | Figura | Giro | Referencia | Tiempo |
| ---: | --- | --- | --- | --- |
| 1 | 4 casillas | hasta 90° en pasos de 90° | Referencia derecha | 8,0 s |
| 5 | 4 casillas | hasta 90° en pasos de 90° | Referencia derecha | 7,5 s |
| 10 | 5 casillas | hasta 90° en pasos de 45° | Referencia derecha | 6,9 s |
| 15 | 5 casillas | hasta 135° en pasos de 45° | Referencia derecha | 6,3 s |
| 20 | 6 casillas | hasta 135° en pasos de 45° | Referencia derecha | 5,7 s |
| 25 | 6 casillas | hasta 150° en pasos de 15° | Referencia derecha | 5,1 s |
| 30 | 6 casillas | hasta 150° en pasos de 15° | Referencia girada | 4,6 s |
| 35 | 6 casillas | hasta 165° en pasos de 15° | Referencia girada | 4,1 s |
| 40 | 7 casillas | hasta 180° en pasos de 15° | Referencia girada | 3,7 s |
| 45 | 7 casillas | hasta 180° en pasos de 15° | Referencia girada | 3,3 s |
| 50 | 7 casillas | hasta 180° en pasos de 15° | Referencia girada | 3,0 s |

### Razonamiento y cálculo

#### 18 · Lluvia de cálculos

*Cálculo.* Caen operaciones desde lo alto. Escribe el resultado y la gota estalla sola: no hace falta confirmar. Si una llega al suelo, se pierde.

- **Qué entrena:** Cálculo mental con soltura: recuperar resultados y operar deprisa mientras repartes la atención entre varias operaciones.
- **Tarea de referencia:** Tareas de fluidez aritmética con límite de tiempo.
- **Adaptación:** respuesta a respuesta.
- **Partida clásica:** 75 s · **zen:** 25 ensayos · **contrarreloj:** empieza con 30 s, +2 s por acierto y −4 s por fallo.

| Nivel | Operaciones | Caída | Ritmo | A la vez |
| ---: | --- | --- | --- | --- |
| 1 | Sumas | cae en 9,0 s | una cada 3,5 s | de una en una |
| 5 | Sumas | cae en 8,6 s | una cada 3,4 s | de una en una |
| 10 | Sumas y restas | cae en 8,2 s | una cada 3,2 s | hasta 2 a la vez |
| 15 | Sumas y restas | cae en 7,7 s | una cada 3,0 s | hasta 2 a la vez |
| 20 | Tablas de multiplicar | cae en 7,3 s | una cada 2,8 s | hasta 2 a la vez |
| 25 | Las cuatro operaciones | cae en 6,8 s | una cada 2,6 s | hasta 3 a la vez |
| 30 | Las cuatro operaciones | cae en 6,3 s | una cada 2,4 s | hasta 3 a la vez |
| 35 | Dos pasos | cae en 5,9 s | una cada 2,2 s | hasta 3 a la vez |
| 40 | Dos pasos | cae en 5,4 s | una cada 2,0 s | hasta 4 a la vez |
| 45 | Números mayores | cae en 5,0 s | una cada 1,8 s | hasta 4 a la vez |
| 50 | Números mayores | cae en 4,5 s | una cada 1,6 s | hasta 4 a la vez |

#### 19 · Balanza

*Razonamiento.* Varias balanzas comparan unas figuras con otras. Míralas todas y deduce cuál es la figura que más pesa (o la que menos, si es lo que se pregunta).

- **Qué entrena:** Razonamiento deductivo: encadenar varias comparaciones para llegar a una conclusión que ninguna da por sí sola.
- **Tarea de referencia:** Problemas de inferencia transitiva (series de tres términos) con balanzas.
- **Adaptación:** respuesta a respuesta, paso de 1,2 niveles.
- **Partida clásica:** 90 s · **zen:** 10 ensayos · **contrarreloj:** empieza con 45 s, +7 s por acierto y −6 s por fallo.

| Nivel | Figuras | Balanzas | Tipo | Pregunta | Plazo |
| ---: | --- | --- | --- | --- | --- |
| 1 | 3 figuras | 2 balanzas | Una contra una | La que más pesa | 20 s |
| 5 | 3 figuras | 2 balanzas | Una contra una | La que más pesa | 19 s |
| 10 | 4 figuras | 3 balanzas | Una contra una | La que más pesa | 18 s |
| 15 | 4 figuras | 3 balanzas | Una contra una | Más o menos | 17 s |
| 20 | 4 figuras | 3 balanzas | Con sumas | Más o menos | 16 s |
| 25 | 4 figuras | 3 balanzas | Sumas e igualdades | Más o menos | 15 s |
| 30 | 4 figuras | 3 balanzas | Sumas e igualdades | Más o menos | 14 s |
| 35 | 4 figuras | 3 balanzas | Sumas e igualdades | Más o menos | 13 s |
| 40 | 5 figuras | 4 balanzas | Sumas e igualdades | Más o menos | 12 s |
| 45 | 5 figuras | 4 balanzas | Sumas e igualdades | Más o menos | 11 s |
| 50 | 5 figuras | 4 balanzas | Sumas e igualdades | Más o menos | 10 s |

#### 20 · Torre

*Razonamiento.* Arriba se ve la colocación objetivo. Mueve las bolas de una varilla a otra, de una en una y siempre la de arriba, hasta dejarlas igual. Cada varilla admite un número distinto de bolas. Piensa antes de mover: los movimientos están contados.

- **Qué entrena:** Planificación: anticipar varios pasos, ordenar submetas y resistir el impulso de mover antes de tener el plan.
- **Tarea de referencia:** Torre de Londres (Shallice, 1982).
- **Adaptación:** respuesta a respuesta, paso de 1,5 niveles.
- **Partida clásica:** 120 s · **zen:** 8 ensayos · **contrarreloj:** empieza con 50 s, +9 s por acierto y −6 s por fallo.

| Nivel | Mínimo | Bolas | Margen | Plazo |
| ---: | --- | --- | --- | --- |
| 1 | 2 movimientos | 3 bolas | +2 de margen | 30 s |
| 5 | 3 movimientos | 3 bolas | +2 de margen | 29 s |
| 10 | 4 movimientos | 3 bolas | +1 de margen | 28 s |
| 15 | 4 movimientos | 3 bolas | +1 de margen | 27 s |
| 20 | 5 movimientos | 3 bolas | +1 de margen | 26 s |
| 25 | 6 movimientos | 3 bolas | +1 de margen | 25 s |
| 30 | 7 movimientos | 3 bolas | Sin margen | 24 s |
| 35 | 5 movimientos | 4 bolas | +1 de margen | 23 s |
| 40 | 6 movimientos | 4 bolas | +1 de margen | 22 s |
| 45 | 7 movimientos | 4 bolas | Sin margen | 21 s |
| 50 | 8 movimientos | 4 bolas | Sin margen | 20 s |

#### 21 · Estimación

*Cálculo.* Dos grupos de puntos aparecen un instante: di en qué lado hay más, sin contar. En niveles altos tendrás además que situar un número en una recta que solo tiene marcados los extremos.

- **Qué entrena:** Sentido numérico: estimar cantidades y magnitudes de un vistazo, la base intuitiva sobre la que se apoya el cálculo.
- **Tarea de referencia:** Comparación de numerosidades (sistema numérico aproximado) y tarea de la recta numérica (Siegler y Opfer, 2003).
- **Adaptación:** respuesta a respuesta.
- **Partida clásica:** 75 s · **zen:** 30 ensayos · **contrarreloj:** empieza con 30 s, +1,5 s por acierto y −3 s por fallo.

| Nivel | Razón | Puntos | Exposición | Recta |
| ---: | --- | --- | --- | --- |
| 1 | 2,00 : 1 | hasta 12 | 1,20 s | Sin recta |
| 5 | 1,83 : 1 | hasta 16 | 1,13 s | Sin recta |
| 10 | 1,66 : 1 | hasta 21 | 1,03 s | Sin recta |
| 15 | 1,52 : 1 | hasta 26 | 0,94 s | Recta 0-100 (±8,0 %) |
| 20 | 1,41 : 1 | hasta 31 | 0,85 s | Recta 0-100 (±7,3 %) |
| 25 | 1,32 : 1 | hasta 36 | 0,76 s | Recta 0-100 (±6,6 %) |
| 30 | 1,26 : 1 | hasta 40 | 0,67 s | Recta 0-100 (±5,9 %) |
| 35 | 1,20 : 1 | hasta 45 | 0,58 s | Recta 0-1.000 (±5,1 %) |
| 40 | 1,16 : 1 | hasta 50 | 0,48 s | Recta 0-1.000 (±4,4 %) |
| 45 | 1,13 : 1 | hasta 55 | 0,39 s | Recta 0-1.000 (±3,7 %) |
| 50 | 1,10 : 1 | hasta 60 | 0,30 s | Recta 0-1.000 (±3,0 %) |

#### 22 · Matrices

*Razonamiento.* Una cuadrícula de 3 × 3 sigue un patrón por filas y columnas, pero le falta la última casilla. Elige, entre seis opciones, la figura que la completa.

- **Qué entrena:** Razonamiento abstracto: descubrir reglas (qué se repite, qué avanza, qué se reparte) y aplicarlas a un caso nuevo.
- **Tarea de referencia:** Matrices progresivas de Raven.
- **Adaptación:** respuesta a respuesta, paso de 1,5 niveles.
- **Partida clásica:** 120 s · **zen:** 8 ensayos · **contrarreloj:** empieza con 60 s, +12 s por acierto y −8 s por fallo.

| Nivel | Reglas | Tipo | Opciones | Plazo |
| ---: | --- | --- | --- | --- |
| 1 | 1 regla | Por filas | Opciones distintas | 40 s |
| 5 | 1 regla | Por filas | Opciones distintas | 39 s |
| 10 | 1 regla | Reparto de tres | Opciones distintas | 37 s |
| 15 | 2 reglas a la vez | Progresión | Opciones distintas | 36 s |
| 20 | 2 reglas a la vez | Reparto de tres | Opciones parecidas | 34 s |
| 25 | 2 reglas a la vez | Reparto y progresión | Opciones parecidas | 33 s |
| 30 | 3 reglas a la vez | Progresión | Opciones parecidas | 31 s |
| 35 | 3 reglas a la vez | Reparto y progresión | Opciones parecidas | 30 s |
| 40 | 3 reglas a la vez | 2 repartos de tres | Opciones casi iguales | 28 s |
| 45 | 3 reglas a la vez | 2 repartos y progresión | Opciones casi iguales | 27 s |
| 50 | 3 reglas a la vez | 2 repartos y progresión | Opciones casi iguales | 25 s |

### Lenguaje

#### 23 · Anagramas

*Lenguaje.* Aparecen desordenadas las letras de una palabra. Colócalas en orden antes de que se agote el plazo: vale la palabra buscada y cualquier otra correcta que use todas las letras. Las tildes no cuentan al formarla.

- **Qué entrena:** Acceso al vocabulario y ortografía: encontrar una palabra a partir de sus letras sueltas obliga a tantear sílabas y a rebuscar deprisa entre las palabras que ya conoces.
- **Tarea de referencia:** Resolución de anagramas, una tarea clásica en el estudio del acceso al léxico.
- **Adaptación:** respuesta a respuesta, paso de 1 nivel.
- **Evaluación inicial:** empieza en el nivel 7 (los demás juegos, en el 6).
- **Partida clásica:** 90 s · **zen:** 12 ensayos · **contrarreloj:** empieza con 40 s, +6 s por acierto y −3 s por fallo.

| Nivel | Palabras | Vocabulario | Plazo | Apoyo |
| ---: | --- | --- | --- | --- |
| 1 | 4 letras | cotidiano | 18 s por palabra | primera letra colocada |
| 5 | 4 letras | poco frecuente | 15 s por palabra | sin letra de apoyo |
| 10 | 5 letras | común | 20 s por palabra | sin letra de apoyo |
| 15 | 6 letras | cotidiano | 26 s por palabra | primera letra colocada |
| 20 | 6 letras | poco frecuente | 21,5 s por palabra | sin letra de apoyo |
| 25 | 7 letras | cotidiano | 28,5 s por palabra | sin letra de apoyo |
| 30 | 7 letras | poco frecuente | 24 s por palabra | sin letra de apoyo |
| 35 | 8 letras | poco frecuente | 30 s por palabra | sin letra de apoyo |
| 40 | 9 letras | cotidiano | 36 s por palabra | sin letra de apoyo |
| 45 | 10 letras | cotidiano | 42 s por palabra | primera letra colocada |
| 50 | 10 letras | poco frecuente | 36 s por palabra | sin letra de apoyo |

La dificultad avanza por bandas según la longitud de la palabra (4 letras en los niveles 1-6, 5 en 7-14, 6 en 15-22, 7 en 23-30, 8 en 31-37, 9 en 38-44 y 10 en 45-50). Dentro de cada banda el vocabulario pasa de cotidiano a poco frecuente y el plazo se acorta; al ganar una letra, el vocabulario vuelve a ser cotidiano, el plazo se alarga y los dos primeros niveles dan la primera letra ya colocada.

#### 24 · Palabra exacta

*Lenguaje.* Verás una definición, una frase con un hueco o una palabra suelta, y cuatro opciones muy parecidas entre sí. Solo una es la exacta: elígela antes de que se acabe el tiempo.

- **Qué entrena:** Precisión léxica y rapidez de acceso al vocabulario: distinguir matices entre palabras cercanas y dar con la justa sin rodeos.
- **Tarea de referencia:** Pruebas de vocabulario de elección múltiple: definiciones, sinónimos, antónimos y frases incompletas.
- **Adaptación:** respuesta a respuesta, paso de 1 nivel.
- **Partida clásica:** 90 s · **zen:** 15 ensayos · **contrarreloj:** empieza con 45 s, +4 s por acierto y −5 s por fallo.

| Nivel | Vocabulario | Preguntas | Plazo |
| ---: | --- | --- | --- |
| 1 | Cotidiano | Definiciones y frases | 12,0 s |
| 5 | Cotidiano y general | Con sinónimos | 11,6 s |
| 10 | Cotidiano y general | Con sinónimos y antónimos | 11,1 s |
| 15 | General | Con sinónimos y antónimos | 10,6 s |
| 20 | General y culto | Con sinónimos y antónimos | 10,1 s |
| 25 | Culto | Con sinónimos y antónimos | 9,6 s |
| 30 | Culto y selecto | Con sinónimos y antónimos | 9,0 s |
| 35 | Selecto | Con sinónimos y antónimos | 8,5 s |
| 40 | Selecto | Con sinónimos y antónimos | 8,0 s |
| 45 | Selecto y erudito | Con sinónimos y antónimos | 7,5 s |
| 50 | Erudito | Con sinónimos y antónimos | 7,0 s |

