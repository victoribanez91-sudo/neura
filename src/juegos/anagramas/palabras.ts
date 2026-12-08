/**
 * Palabras del diccionario de Anagramas (sustantivos, adjetivos y adverbios; los verbos están
 * en `verbos.ts`).
 *
 * Lista redactada expresamente para Neura y publicada como CC0 (dominio público): no procede
 * de ningún diccionario ni corpus ajeno. Están escritas con su ortografía (tildes incluidas);
 * el juego las normaliza para formar la palabra y las enseña bien escritas al resolver.
 *
 * - `OBJETIVOS`: palabras que pueden salir en la partida, en tres tramos de frecuencia de uso
 *   (cotidianas, comunes y poco frecuentes). El código las reparte por número de letras; las
 *   líneas van agrupadas por longitud solo para que la lista sea fácil de mantener.
 * - `OTRAS`: palabras que no salen como objetivo pero se dan por buenas si el jugador las
 *   forma (palabras cortas, gramaticales, gentilicios, participios irregulares…).
 * - `VETADAS`: palabras malsonantes. Se aceptan si alguien las escribe (son palabras), pero el
 *   juego no las propone, no las enseña y evita que las fichas desordenadas las formen.
 */

export const OBJETIVOS: readonly string[] = [
  // ───────────────────────────── Tramo 1: cotidianas ─────────────────────────────
  `
  casa mesa cama sofá baño piso vaso taza copa olla cubo pila caja ropa bota mano dedo pelo cara boca
  codo ceja niño niña hijo hija papá mamá bebé gato pato vaca rana lobo mono toro león loro pavo pera
  piña coco higo nuez agua vino café sopa miel flor rosa hoja rama raíz luna nube rayo lago isla roca
  humo hora ayer mayo tren moto taxi cine país mapa goma tiza nota tema bola dado sala rojo azul gris
  alto bajo rico malo solo todo poco otro duro frío seco caro sano loco fino raro vivo roto amor vida
  idea cosa lado tipo zona boda beso risa jefe hada mago cola pata pico piel nido lana hilo tela lazo
  nudo peso kilo euro cero tres seis ocho diez once doce cien suma foto meta club juez pena odio duda
  cena obra arte coro mula puma foca búho orca atún mora maíz flan puré zumo gota lupa nave nata ogro
  oído palo polo pozo puño rato remo saco sapo tapa tubo vela yema cuna dama dato edad faro fila hoyo
  lodo moda muro pino rata ruta seta bata bala bote buey cabo caña capa cita coma cruz daño guía joya
  lata leña masa moño paja plan rabo raya reno seda tiro vena peor

  padre madre primo prima nieto nieta amigo amiga chico chica mujer señor joven gente novio novia
  reina brazo pecho hueso nariz labio oreja talón barba salud silla pared techo suelo patio salón
  llave plato horno jarra reloj manta cajón jabón peine radio papel libro lápiz regla clase letra
  frase punto resta juego globo baile disco piano color queso huevo carne pollo arroz pasta fruta
  fresa limón melón tarta dulce bollo caldo leche falda gorro gorra bolso calle plaza banco playa
  campo cielo mundo barco avión coche rueda motor viaje hotel museo torre perro cerdo oveja cabra
  burro gallo tigre zorro cebra pulpo araña abeja mosca ratón árbol fruto noche tarde lunes enero
  marzo abril junio julio otoño ahora antes nunca luego lejos cerca abajo fuera nuevo viejo bueno
  feliz guapo sucio lleno vacío pobre fácil lento gordo flaco largo corto ancho débil suave claro
  negro verde listo tonto igual mismo mucho mejor mayor menor cinco siete nueve fuego hielo nieve
  arena barro monte costa selva cueva valle miedo culpa sueño ruido humor éxito lugar sitio bolsa
  metro litro lista fecha siglo grupo tenis golpe salto carta sello móvil cable tecla vídeo dolor
  gripe calor sudor ducha crema gafas bruja robot barca pesca carro casco freno pista cojín acera
  tarea pizza yogur trigo mitad doble final medio norte oeste pieza traje pluma manga marca mareo
  marco multa nivel olivo orden patín pedal pelea perla pinza piojo plano poema polvo prisa pulga
  punta queja rampa razón ritmo rival roble rollo ronda rubio sabio sabor salsa santo señal serie
  signo socio sordo suela susto tabla tacón talla tapón tarro temor tinta toque torpe torta total
  trapo trato trono trozo truco tumba turno único vagón valor vapor venta verso vista viuda vocal
  vuelo yerno zurdo mango mirlo oruga podio jamón circo

  abuelo abuela hombre señora marido esposa vecino pareja adulto cuerpo cabeza diente lengua cuello
  hombro pierna frente sillón puerta cocina cuarto jardín toalla espejo cuadro pelota cuento fiesta
  regalo música tambor flauta dibujo pincel sandía cereza tomate patata pepino azúcar aceite harina
  helado pastel comida camisa abrigo guante zapato parque puente tienda tierra teatro granja pueblo
  ciudad barrio pájaro águila paloma conejo hierba planta martes jueves agosto verano pronto arriba
  dentro triste alegre limpio fuerte blanco veinte viento lluvia piedra bosque dinero precio moneda
  semana minuto vuelta equipo fútbol premio cámara médico fiebre herida sangre vacuna champú anillo
  collar corona duende dragón cohete puerto camión sartén nevera mantel escoba basura timbre percha
  balcón tejado garaje fuente farola verdad nombre número cuenta examen alumno recreo sábado mañana
  morado marrón grande bonito barato rápido amable mojado húmedo salado amargo oscuro último detrás
  encima debajo delfín jirafa ciervo gusano trueno niebla volcán piloto maleta pijama muñeca oficio
  empleo sueldo pulmón bigote sábana camino lavabo novela siesta sirena suerte tejido título trenza
  visita huella humano animal botón broma buzón canela cañón cereal colcha coleta colina concha
  cuerda cuerno década diario docena empate enfado engaño escena espada espina esposo estufa figura
  flecha frasco fuerza futuro ganado genial guerra hambre hígado hocico huerta huerto idioma imagen
  jarabe jinete juicio ladrón látigo lector ligero llanto madera maduro mancha marcha melena mezcla
  mirada modelo molino motivo mueble muelle muerte nación nevada niñera objeto olfato orilla paella
  página parada pasado patada payaso pedazo perdón pereza pesado pintor pirata portal postre prenda
  quince rábano racimo recado receta región rincón riñón rizado rosado rostro rugido saludo seguro
  sesión sombra sonido suegro subida tamaño terror tesoro tijera tímido trampa trineo veneno violín
  caries cómodo gorila maceta peonza pomelo turrón millón masaje músico tiempo

  tobillo espalda barriga rodilla cepillo cebolla lechuga galleta cerveza iglesia mentira deberes
  maestro colegio escuela mochila estuche tijeras domingo viernes febrero octubre segundo naranja
  pequeño difícil cansado enfermo delgado primero después siempre todavía delante caballo gallina
  tiburón ballena lagarto tortuga camello hormiga caracol montaña oficina fábrica palacio autobús
  billete vestido bufanda corbata pulsera plátano manzana pescado botella bandeja enchufe colchón
  palabra lección pizarra pupitre juguete canción trabajo persona familia hermano hermana anciano
  corazón músculo cerebro cintura mejilla pestaña cabello teclado revista noticia anuncio mensaje
  llamada momento deporte carrera partido jugador portero árbitro campeón medalla piscina tobogán
  cuchara tenedor armario estante lámpara cortina ventana pasillo terraza esquina anzuelo tractor
  fregona pintura bandera ciruela ejemplo fracaso gigante girasol granizo hermoso insecto jornada
  lágrima lechuza llegada máquina máscara miembro milagro mostaza mudanza nadador negocio nublado
  opinión oración oxígeno paisaje palmera pañuelo peligro perfume policía raqueta rasguño remedio
  retraso retrato reunión secreto sección semilla sentido silbido sobrino soldado sonrisa talento
  ternera vajilla ventaja verdura viajero vinagre volante zumbido abanico acuario agujero alegría
  almacén amistad aplauso asiento balanza bañador batalla batería belleza bombero burbuja caldero
  camilla campana canasta canguro capitán carreta carroza cartero cáscara castaña castigo catarro
  cazador cemento central cerilla cerrojo chaleco chorizo chuleta colmena columna comedor consejo
  cosecha costura cristal crucero cuidado culebra curioso derecha derrota desfile destino disfraz
  doctora dormido edredón empresa enemigo energía entrada escalón espacio esponja extraño felpudo
  florero frutero ganador gaviota gorrión hoguera horario ladrido lechero letrero libreta llavero
  lombriz madrina maestra maletín manzano mapache maqueta mascota mendigo mirador ombligo padrino
  palillo pantano paquete párpado peluche pistola planeta plancha polilla pradera propina puchero
  quiosco refugio regaliz rellano respeto salvaje sardina sendero soplido suspiro taladro tarjeta
  tatuaje taxista tornado tostada tráfico tulipán turista vaquero ardilla cañería huracán leñador
  manopla nenúfar peldaño perejil piragua plumero tablero tiovivo artista emoción

  invierno amarillo contento enfadado valiente nervioso estrecho caliente temprano bastante distinto
  cangrejo elefante mosquito mariposa estrella tormenta desierto estación hospital farmacia edificio
  castillo pasajero paraguas pantalón chaqueta sandalia calcetín cinturón bolsillo desayuno almuerzo
  merienda caramelo pimiento ensalada tortilla cuchillo lavadora bombilla almohada chimenea cuaderno
  problema profesor historia estómago garganta teléfono pantalla película mediodía semáforo escalera
  alfombra columpio refresco guitarra príncipe princesa pastilla aventura bailarín barbilla basurero
  bizcocho cachorro cafetera calabaza camarero carnaval ciclista cirujano cocinero concurso criatura
  dentista diamante ejército episodio equipaje escarcha escritor esfuerzo etiqueta fantasma frontera
  gimnasia golosina guisante huérfano impuesto incendio infancia invitado lentejas librería limonada
  linterna llovizna manguera marinero martillo mecánico medicina mejillón monedero morcilla muchacho
  natación orquesta paciente panadero pandilla papelera parrilla patinete pegatina perchero perezoso
  pescador picadura pimienta pingüino precioso pregunta recuerdo regadera remolque ruiseñor señorita
  serrucho servicio sombrero sonajero sudadera taburete telaraña tragedia trapecio travieso triciclo
  trompeta tropiezo uniforme vitamina vivienda zapatero sencillo silencio sorpresa taquilla tornillo
  victoria monstruo mordisco aburrido adelante agujetas alimento almendra amanecer anteayer apellido
  apetito armónica ascensor aspirina avellana banquete botiquín bromista camiseta cantante cantidad
  capítulo caravana cariñoso cascabel catedral cerámica coliflor comienzo corredor cuadrado cucharón
  delantal descanso despacho despensa director disgusto elegante empanada empleado especial fabuloso
  familiar favorito festival frutería garbanzo gasolina gimnasio legumbre limpieza mayonesa piruleta
  aguacate alfabeto avestruz boquerón borrador caracola cazadora comedero cumplido desorden dormilón
  estanque hojalata horchata libélula limonero mamífero merengue pantufla papagayo patinaje pelícano
  pistacho polvorón portería ratonera vendedor zambomba

  simpático tranquilo demasiado diferente siguiente serpiente cocodrilo carretera panadería cafetería
  bicicleta conductor pendiente bocadillo chocolate mermelada zanahoria salchicha bolígrafo ordenador
  periódico dirección autopista primavera madrugada zapatilla enfermera escenario flequillo jardinero
  mandarina pesadilla relámpago resfriado sombrilla submarino terremoto triángulo vestuario accidente
  atardecer atracción auricular berenjena billetero cabalgata caballero cacahuete campesino cansancio
  carcajada cartulina colección compañero confianza corriente cucaracha despedida detective distancia
  diversión ejercicio encuentro enfermero escondite escultura espagueti espinacas esqueleto estornudo
  excursión explosión felicidad fontanero fotógrafo frambuesa furgoneta grapadora hortaliza lagartija
  maravilla marioneta mentiroso papelería peluquero zapatería heladería albóndiga almohadón bailarina
  calabacín camionero campanada carnicero cerradura chaparrón chimpancé comisaría cucharada cucurucho
  dentadura dibujante disparate escorpión esmeralda espárrago estropajo fregadero gallinero guardería
  hechicero herradura hinchazón madrastra mariquita mayúscula melocotón minúscula mostrador palomitas
  pastelero periquito purpurina renacuajo rosquilla tostadora trampolín zoológico anochecer automóvil
  camioneta cerrajero comodidad ensaimada envidioso merendero pegamento profesora rompeolas

  aeropuerto biblioteca cremallera servilleta estudiante televisión cumpleaños vacaciones calendario
  medianoche pantalones ambulancia asignatura bienvenida campamento carpintero carretilla cosquillas
  deportista dinosaurio dormitorio enfermedad entrenador envoltorio equilibrio escalofrío escaparate
  escritorio estantería futbolista golondrina habitación hipopótamo hormiguero invitación macarrones
  maleducado manzanilla maquillaje microondas murciélago nacimiento naturaleza paracaídas pasatiempo
  pastelería peluquería plastilina sacapuntas ventilador videojuego carnicería pescadería barrendero
  colchoneta contraseña dromedario escarabajo lavandería luciérnaga madriguera socorrista telescopio
  tirachinas trapecista ventanilla violinista abecedario agricultor arquitecto aspiradora astronauta
  aventurero caligrafía cementerio comestible confitería constipado crucigrama cuadrícula encantador
  espectador excavadora explorador fotografía gasolinera juguetería montañismo nochevieja precipicio
  salvavidas termómetro tocadiscos transporte

  olor ramo bobo golf surf útil blusa bulto canoa carpa común dátil lunar milla poeta rombo
  rugby bolos bombo koala morsa tejón tucán álamo bizco alubia azotea barril bayeta bocina cactus
  cajero chicle chófer churro clavel colilla cumbre gemelo jersey liebre manera muleta muñeco peatón
  peseta placer pulgar sastre suéter trucha vidrio víbora blando cierto enorme tierno acción asunto
  bocado broche billar caimán jaguar iguana medusa mofeta urraca venado abedul hiedra acelga guinda
  puerro anorak mitón rebeca laguna meseta hockey kárate cursor canoso alcalde alcohol alfiler algodón
  altavoz arbusto bandido bañera borrego capilla capucha carpeta caseta cazuela centena chándal
  cigarro cigüeña colador colonia confeti cordero corneta estadio estatua guardia hebilla lenteja
  marisco navidad pólvora rotulador silbato antiguo moderno redondo próximo ciencia comedia aparato
  experto alambre albañil cadáver control defensa especie fortuna anguila búfalo carnero gacela
  marmota merluza amapola castaño ciprés geranio higuera lavanda naranjo tomillo brócoli espinaca
  repollo orégano azafata granjero librero azulejo baldosa bisagra inodoro mesilla retrete camisón
  chancla abdomen arteria béisbol maracas saxofón trombón fichero tableta vistoso soñador risueño
  materno paterno delicado infantil aceituna ajedrez alquiler barbacoa barranco batidora cacerola
  calamar callejón chubasco ciempiés codorniz colgante conserje costilla discoteca instituto langosta
  misterio pasaporte persiana principio religión respuesta televisor universo vergüenza correcto
  perfecto artículo cicatriz juventud carácter abejorro flamenco leopardo almendro alcachofa arándano
  champiñón croqueta gazpacho magdalena natillas vainilla alicates rastrillo artesano banquero
  reportero mecedora ventanal albornoz bermudas aguacero arrecife catarata espinilla intestino meñique
  voleibol acordeón pandereta xilófono gramática cargador escáner impresora internet navegador
  portátil servidor amistoso colorido llamativo clarinete baloncesto balonmano pantorrilla hambriento
  bidón cálido asador babero paleta tiesto vivero tanque cheque bellota brújula buñuelo mellizo ahijado
  esmalte granate ecuador aluminio camarote plateado rallador acuarela bacteria satélite sargento
  bisnieto hexágono abrelatas bisabuelo porcelana pentágono fotocopia micrófono provincia exprimidor
  aficionado
  `,

  // ───────────────────────────── Tramo 2: comunes ─────────────────────────────
  `
  bici alma modo leve puro reto fama rima tono haba apio mina pipa soga trío clan duna filo foco gala
  gema giro lava luto ocio onda peña rubí viga voto yeso yoga lujo mito caos asco caso paso raza rezo
  riña sede seña tasa teja tira tomo tope tuna vago vals vara velo viña visa yate acto aire alga anís
  apto arco área arma aseo asno aula auto azar base beca bono cana caza cebo cera chal cima cojo cono
  copo cría dios faja fase fiel fuga gana gasa gozo grúa heno imán iris jade leal lila lima lino liso
  lomo lona lote menú mero miga mimo moho mole mudo nabo nana nuca óleo oval paga pago pala paro
  pase peca pega peón popa poro proa raíl real reja rifa robo roce rudo seno sexo sino tabú taco tala
  tila zeta ágil baúl fijo soso hipo rizo mata

  abeto abono abuso acero ácido acoso actor adobe agudo aguja ajeno álbum aldea aleta ancla andén
  ángel ánimo anual apodo apoyo apuro aroma asado asma astro atajo ático átomo audio autor avena
  aviso ayuda bache bahía balón balsa banda barra bello bicho boina bomba borde brasa bravo breve
  brisa brote bruto bucle buque burla cacao calma calvo canal canto capaz carga cargo causa celda
  celos cesta ciclo cifra cinta cisne civil clave clavo clima cobre cofre cómic copia coral corte
  coste crudo cruel cruce cuero culto cuota curva denso deuda dieta digno dique dólar dosis drama
  duelo dueño enano envío época error espía etapa extra falla falso falta fatal fauna favor feria
  feroz fibra ficha fideo finca firma firme flojo flora flota flujo folio fondo forma frito furia
  gamba ganga ganso garra gasto genio gesto gnomo grado gramo grano grasa grave grifo grito guion
  guiso gusto habla hábil hacha hebra himno hogar hongo honor horma hucha hueco ideal ídolo jaula
  jugo junta justo labor lanza legal lejía lente libra libre licor líder línea lindo llama llano
  local logro lucha macho magia malla manía manto marea matiz mecha media menta metal misa mixto
  molde momia monja monje moral mueca muela mural musgo mutuo niñez noble noria norma obvio ojera
  ópera pacto palma panda paño parto pauta peaje placa plaga plata plazo pleno plomo pompa poste
  prado presa preso pulpa pulso puñal rabia racha radar rango rasgo recta recto reino renta resto
  revés riego rodeo ruina rumbo rumor rural saldo sauce serio sidra soplo suero sutil tacto tallo
  telón tenso terco tesis texto tibio tinte tirón trago trama tramo tribu tripa tropa tumor túnel
  tutor unión valla varón vejez veloz verbo verja vicio virus vital viudo yegua zanja caída cupón
  pañal picor sauna tebeo termo tieso rocío mando parte pausa hondo funda grada nuera ostra muslo
  avaro bambú farol fallo rehén ansia deseo héroe erizo

  abismo acento acceso acorde actriz adicto adorno aduana afecto agenda agente agonía ahorro ajuste
  alarma alerta aliado alivio almeja altura amante anchoa ángulo antena arroyo arruga asalto áspero
  astuto ataque atleta atraco aurora avance avería avispa bajada baraja bastón batido bebida bestia
  bloque bodega bombón bondad brillo brocha bronce buitre butaca cabaña cabina cadena cadera cambio
  cancha canica carbón cárcel careta cariño carril cartel cartón casero casino castor celoso ceniza
  centro césped charco chispa chiste choque chorro cierre código colega cometa comité coraje corcho
  cordón corral correa correo cráneo cráter cresta criado crimen crisis cuervo cuesta cuñado delito
  diablo diseño divino doctor dorado dureza efecto elogio embudo encaje enigma enlace ensayo entero
  envase escama escaso escudo esfera espera espeso espuma estado estilo eterno evento exacto exceso
  exilio fábula factor famoso fatiga fiable filete filtro fluido formal franja fraude fresco fusión
  galope gancho gemido género global gloria goloso gotera gracia grieta grillo grosor grueso hábito
  halcón hamaca hazaña hélice hembra hilera horror hostal huelga índice íntimo inútil jabalí jarrón
  joroba joyero jungla jurado ladera lancha lápida latido laurel legado lejano lesión lienzo límite
  litera locura lujoso lumbre mágico maldad manada manual marfil margen marino mármol matriz máximo
  mejora mentón menudo mérito método minero mínimo misión módulo montón moreno mortal nativo navaja
  néctar nervio neutro nómada novato núcleo obrero obispo océano ofensa oferta oleaje olvido opción
  órgano origen pálido pánico parche pasaje pasión pastor patria patrón pecado pecera pelaje peluca
  pepita perfil pésimo pétalo pícaro pincho pisada pitido plural póliza pomada porche posada postal
  potaje prensa propio prueba puñado pupila pureza quieto ración ráfaga rancho rastro rebaja rebaño
  recibo rector refrán relato remate remoto rencor repaso reposo reptil riesgo rodaja rótulo rutina
  saliva salmón seísmo sequía sereno sermón severo sierra sigilo sílaba simple sirope sólido sonoro
  sorteo sótano suceso suelto sujeto tabaco tablón tacaño taller tapete tarifa tarima templo tendón
  teoría tetera tirano tirante tocino torero torneo tóxico trance trébol tregua trofeo trompa tronco
  tuerca túnica umbral unidad válido vejiga velero virtud visión vulgar yunque zócalo social normal
  actual casual mental dental fiscal visual activo cómico lógico típico físico mítico básico étnico
  lírico óptico dudoso jugoso odioso mimoso nuboso rocoso poesía apatía abadía deidad viudez acidez
  aridez avidez fineza vileza bajeza finura rotura ramaje rodaje ropero salero oyente moción loción

  acuerdo afición alianza amenaza anuario aprecio aprieto arcilla asfalto asombro aspecto atuendo
  balance báscula bengala bisonte bostezo brindis burgués caldera calidad calzada campaña cápsula
  captura caricia caridad cautela caverna censura certeza chapuza chupete cigarra clásico cliente
  clínica cobarde condena corteza crédito cuartel defecto déficit derrame desafío detalle diálogo
  dichoso dictado diestro difunto diluvio dominio eclipse encanto encargo entorno envidia erosión
  esclavo escolta esencia esquema estanco estéril éxtasis fachada ficción follaje fórmula frontal
  función funeral galaxia galería garrote glaciar grabado gráfico granada granero granito granuja
  guarida hechizo helecho higiene honesto honrado hormona huésped humilde ilusión impacto imperio
  impulso indicio inercia ingenio ingenuo ingreso inmenso insulto intento interés intriga intruso
  invasor invento inverso jaqueca jeringa juvenil lamento lástima lealtad lectura leyenda litoral
  liviano llanura malicia maligno mandato mansión marqués matanza materia mazapán mazorca melodía
  memoria mención mercado meteoro miedoso mineral místico molesto molusco monarca monitor montaje
  mosaico muestra muralla musical mutante neblina nobleza notario novedad nuclear nudillo ocasión
  oficial opuesto orgullo paisano paladar palanca palmada palomar pantera paraíso parodia párrafo
  partida patente pensión perilla permiso petardo picante píldora pintada pionero plácido pobreza
  podrido popular portada portazo postura potente prisión privado proceso profeta promesa público
  púrpura quejido quiebra química rabieta radical rapidez rebelde recinto recluta recurso reflejo
  reforma régimen regidor regreso reinado relieve renglón reparto rescate reserva residuo respiro
  resumen retorno revuelo rigidez riqueza robusto romance rotundo ruidoso rústico sagrado salario
  sanción sangría sanidad selecto sensato silueta símbolo sincero síntoma sistema socorro solemne
  solidez solista sollozo soltero sombrío soporte sorbete sordera sucesor súplica susurro taberna
  tabique táctica taurino técnica temblor temible terapia término terreno testigo timidez titular
  toronja torpedo tortura trámite tratado tribuna tributo triunfo trópico tubería tumbona tumulto
  turbina turismo urgente usuario vacante valioso válvula vanidad vegetal verdugo versión víctima
  vidente vientre vigente villano violeta visible vistazo vitrina víveres volumen zodiaco tensión
  soledad humedad entidad fealdad ausente decente docente regente latente furioso ansioso sabroso
  amoroso borroso costoso exitoso forzoso gaseoso grasoso honroso oloroso quejoso terroso verdoso
  piadoso egoísta tenista modista barbero cochero herrero tintero cultura factura gordura juntura
  largura montura negrura ruptura ternura textura tintura anchura bravura cordura racismo egoísmo
  civismo cinismo vendaje plumaje anclaje drenaje doblaje marcaje posible creíble estable notable
  potable durable legible cautivo cultivo esquivo festivo emotivo archivo estribo crítico trágico
  técnico teórico cósmico exótico heroico irónico nórdico poético químico rítmico sísmico térmico
  general natural capital espiral inicial parcial mundial laboral literal lateral gradual marcial
  matinal neutral nupcial puntual sensual sideral teatral trivial virtual arrozal cafetal canario
  sumario temario agencia fluidez lucidez madurez calidez escasez pesadez tozudez dejadez torpeza
  firmeza fiereza agudeza crudeza armonía mayoría minoría cirugía tiranía lotería minería joyería
  tutoría mejoría emisión omisión evasión adición edición porción demonio desagüe desmayo establo
  fósforo informe maldito maratón ocupado pelotón pesebre plomizo regadío viruela

  ambición atención creación duración elección fracción posición reacción relación rotación solución
  traición petición vocación votación invasión decisión división difusión dimisión agresión sucesión
  obsesión posesión admisión comisión revisión colisión adopción aviación curación devoción ecuación
  erupción medición munición negación libertad voluntad dignidad densidad facultad gravedad igualdad
  realidad seriedad sociedad suciedad variedad vecindad ansiedad claridad crueldad falsedad humildad
  santidad utilidad obesidad frialdad elemento tormento segmento pigmento gracioso poderoso generoso
  glorioso luminoso numeroso pegajoso sigiloso valeroso vanidoso venenoso vigoroso virtuoso caluroso
  chistoso doloroso espumoso lluvioso tramposo ambiente reciente teniente creyente presente inocente
  ardiente distante instante restante atacante calmante cortante chocante exigente pariente poniente
  prudente viviente aparente torrente pianista cronista realista analista golfista oculista ganadero
  guerrero mesonero molinero posadero relojero tesorero avispero matadero lavadero cenicero trastero
  fractura frescura estatura abertura apertura armadura amargura blancura espesura heroísmo realismo
  ciclismo bautismo machismo lenguaje sabotaje homenaje carruaje embalaje fuselaje tonelaje abordaje
  chantaje terrible horrible sensible flexible adorable variable culpable probable rentable tangible
  fugitivo negativo objetivo positivo adhesivo agresivo creativo decisivo efectivo excesivo ofensivo
  relativo sucesivo plástico elástico orgánico político práctico pacífico atlético católico dinámico
  enérgico escénico esférico estético fanático genérico genético idéntico jurídico lunático metálico
  metódico numérico olímpico patético retórico satírico tropical esencial personal original nacional
  regional habitual infernal informal inmortal integral invernal material medieval memorial opcional
  oriental pastoral peatonal pedestal policial racional terminal temporal terrenal tribunal triunfal
  vertical vendaval matorral naranjal pedregal robledal glosario herbario primario estuario operario
  corsario unitario ausencia herencia licencia potencia urgencia creencia docencia dolencia gerencia
  vigencia estancia ganancia vagancia candidez desnudez esbeltez honradez pequeñez placidez redondez
  robustez sensatez tirantez delgadez tristeza ligereza sutileza aspereza anarquía cobardía compañía
  cortesía economía fantasía garantía profecía rebeldía simetría simpatía sinfonía travesía valentía
  villanía zoología biología ecología dinastía pulmonía tontería cercanía cofradía alcaldía asesoría
  cilindro cisterna cómplice gobierno hipnosis hojaldre infierno insignia justicia maestría malestar
  maniobra maullido monólogo moraleja multitud murmullo náufrago orquídea pabellón pajarita parásito
  patrulla penumbra percance pestillo petróleo pimentón pirámide platillo polémica práctica precario
  preludio presagio presidio préstamo presunto pretexto prodigio producto profundo progreso prórroga
  protesta querella registro remolino respaldo revuelta ronquido rozadura sacudida semestre síndrome
  solvente sospecha surtidor talismán tertulia tiniebla tonelada tracción trayecto tremendo turbante
  turquesa ungüento vehículo vencedor ventisca veterano viaducto vidriera violento acogedor botánica
  cabecera calavera catálogo chatarra circuito colmillo conjunto convento criminal decorado derrumbe
  desastre descuido deshielo desnivel despegue dictador diminuto discurso disimulo epidemia escopeta
  escudero espíritu guardián hipoteca holgazán indeciso indígena infinito insomnio instinto inválido
  inventor jorobado juguetón labrador ladrillo legítimo levadura maremoto mediocre merecido ministro
  moderado monótono ofendido pasadizo pasarela patriota peculiar pensador pestañeo plegable portavoz
  provecho puntapié refinado resbalón suplente suspenso consuelo infusión

  expresión extensión inversión confusión exclusión inclusión expansión depresión impresión confesión
  profesión previsión precisión bendición condición educación ejecución elevación evolución excepción
  fundación formación grabación imitación infección inyección intención invención maldición migración
  narración nutrición ocupación operación oposición población reducción redacción reflexión rendición
  salvación selección sensación situación tentación tradición ubicación vibración hermandad humanidad
  identidad intimidad necesidad oscuridad propiedad seguridad tempestad habilidad capacidad velocidad
  autoridad comunidad actividad debilidad eternidad facilidad fidelidad tonalidad totalidad vitalidad
  juramento armamento fragmento monumento documento argumento pavimento sedimento orgulloso peligroso
  ambicioso espantoso estudioso horroroso laborioso montañoso ostentoso religioso rencoroso tenebroso
  ventajoso delicioso grandioso talentoso sirviente residente incidente ocurrente frecuente excelente
  brillante constante emigrante habitante ignorante militante navegante semejante vigilante visitante
  abundante agobiante ambulante arrogante dominante imponente obediente referente repelente sonriente
  coherente impotente flautista guionista humorista idealista novelista optimista pesimista alpinista
  pacifista mensajero ingeniero jornalero misionero tabernero verdadero vertedero candelero azucarero
  paragüero hermosura partitura quemadura soldadura travesura cobertura dictadura envoltura idealismo
  optimismo pesimismo organismo mecanismo atletismo alpinismo fanatismo personaje reportaje espionaje
  hospedaje engranaje arbitraje reciclaje increíble invisible imposible agradable admirable aceptable
  razonable saludable confiable memorable miserable favorable inestable impecable intocable atractivo
  colectivo defensivo deportivo digestivo directivo educativo ejecutivo exclusivo explosivo expresivo
  impulsivo incentivo intensivo intuitivo operativo pensativo primitivo selectivo eléctrico romántico
  económico histórico turístico artístico auténtico climático diabético dramático ecológico frenético
  higiénico magnético simbólico sintético volcánico principal manantial municipal ocasional universal
  cañaveral honorario literario necesario ordinario seminario solitario santuario comisario sanitario
  solidario accesorio auditorio paciencia tendencia violencia presencia audiencia exigencia inocencia
  prudencia sentencia elegancia fragancia instancia sustancia estrechez estupidez sencillez fortaleza
  gentileza extrañeza jerarquía monarquía autonomía filosofía geografía geometría ideología soberanía
  antipatía artesanía biografía categoría sabiduría ganadería tesorería mercancía auditoría horizonte
  inquilino obstáculo prejuicio proverbio requisito semblante trinchera privación promoción radiación
  recepción intuición sugestión alambrada almanaque apetitoso asombroso atmósfera autógrafo balneario
  bandolero barómetro beneficio cabellera calamidad candidato carbonero carcelero carnívoro cartílago
  centinela ceremonia comadreja comprador concierto conocedor conquista consejero contrario costumbre
  crucifijo cuchicheo curandero delantero descuento desempleo desengaño desenlace desgracia desprecio
  destierro discípulo disturbio domicilio embajador emperador escándalo esperanza esplendor estupendo
  evidencia forastero gabardina garrapata gladiador herbívoro hipócrita homicidio honorable imparcial
  incrédulo individuo ingenioso inquietud inspector intervalo laberinto llamarada mandíbula manicomio
  margarita membrillo milímetro naufragio obstinado ordenanza palabrota palangana pantanoso parroquia
  pasamanos perímetro plantilla posguerra precavido presumido propósito proyectil recorrido remolacha
  sacerdote sepultura serenidad sonámbulo tarántula telegrama temporada tentáculo testarudo tirabuzón
  trampilla vagabundo verdulero vertiente voltereta zarzamora

  conclusión emigración equitación limitación percepción perfección precaución predicción producción
  proporción protección proyección puntuación reparación repetición resolución revolución superación
  traducción transición valoración vegetación curiosidad dificultad amabilidad antigüedad honestidad
  inmensidad intensidad maternidad mortalidad normalidad paternidad sinceridad movimiento casamiento
  sacramento testamento suplemento reglamento parlamento condimento regimiento misterioso silencioso
  sospechoso tembloroso vergonzoso victorioso presidente comandante importante gobernante permanente
  resistente suficiente continente componente expediente recipiente detergente competente periodista
  economista accionista columnista maquinista paisajista prisionero extranjero estructura literatura
  caricatura periodismo vandalismo aterrizaje formidable incansable incontable inevitable lamentable
  inflamable respetable vulnerable compatible disponible inservible preferible definitivo imperativo
  inofensivo preventivo productivo progresivo recreativo fantástico automático científico horizontal
  industrial monumental imaginario inventario legendario originario secretario secundario voluntario
  comentario millonario adversario centenario empresario formulario planetario repertorio territorio
  directorio existencia frecuencia influencia obediencia ocurrencia referencia residencia sugerencia
  abundancia arrogancia ignorancia tolerancia vigilancia constancia delicadeza tecnología ciudadanía
  cronología ortografía psicología astronomía cerrajería ferretería enfermería ingeniería caballería
  secretaría aplicación asociación aspiración concepción conducción confección convicción corrección
  decoración definición dedicación demolición depuración desilusión devolución disciplina discreción
  distinción estimación excavación expedición exposición generación graduación indicación inspección
  inundación meditación motivación navegación ocultación oscilación plantación presunción recreación
  relajación reputación suposición suspensión vacilación acantilado accidental acelerador adivinanza
  agradecido anfiteatro antepasado apasionado avaricioso barandilla borrachera brutalidad buhardilla
  cachivache campanario campeonato caprichoso cargamento catástrofe centímetro cigarrillo comediante
  compromiso corazonada cordillera cuarentena desventaja enredadera entusiasmo envidiable estrategia
  estribillo excelencia exhibición extremidad fabricante fascinante fundamento intérprete invencible
  libertador licenciado lubricante madrugador manifiesto matrimonio monasterio negociante parlanchín
  pintoresco privilegio pronóstico propaganda quirúrgico recompensa rectángulo reformador repugnante
  resplandor sacrificio sumergible terciopelo titiritero torbellino trabajador tripulante vecindario
  villancico zambullida

  alud dual afán impar árido cloro broca cesto grato matón panel droga agrio atroz banjo fagot balda
  nalga polar magro iluso ebrio banana boleto caucho franco frágil eficaz ilegal brusco parejo rígido
  ballet biblia bronca cáncer célula cólera cólico estrés índole sector babosa besugo chinche cobaya
  cóndor coyote faisán grulla mantis acacia acebo azahar enebro sésamo cincel punzón altillo zaguán
  atolón estepa fiordo islote páramo tundra bíceps pelvis pómulo cuerdo dañino fértil hostil inmune
  meloso rancio turbio tardío fugaz precoz gélido azafrán azucena cachete camarón absurdo cercano
  derecho directo extremo incapaz injusto intenso mediano similar supremo audacia ceguera carencia
  embarazo énfasis molestia período presión alacrán cacatúa colibrí cotorra gavilán hámster camelia
  jacinto narciso endibia escuadra alfarero escultor tresillo sujetador ciénaga canilla empeine
  laringe álgebra alocado altivo angosto anónimo bárbaro bendito burlón carnoso celeste cordial
  crónico diverso erguido erróneo esbelto extenso fornido genuino gruñón intacto modesto morboso
  nítido notorio postizo tajante unánime buscador cardenal contable encuesta quirófano república
  sindicato alérgico anterior atrasado borracho discreto gratuito grosero inferior interior ridículo
  superior bienestar búsqueda calvicie conducta conflicto contacto criterio cualidad cuestión
  dimensión distrito divorcio doctrina escritura fenómeno hipótesis industria prestigio prioridad
  rivalidad soberbia albatros antílope armadillo camaleón guepardo jilguero lenguado salamandra
  eucalipto hortensia magnolia requesón espátula soldador psicólogo traductor cajonera picaporte
  tendedero alpargata afluente península riachuelo amígdala antebrazo clavícula esternón glándula
  omóplato vértebra bádminton senderismo contrabajo cartabón bondadoso cabezota campestre cauteloso
  cerebral chillón compacto complejo confuso cotidiano duradero eficiente engreído entusiasta
  espléndido estricto evidente exquisito exterior femenino fragante frondoso hogareño incierto
  indirecto inmediato inmóvil intermedio masculino múltiple nocturno nutritivo oportuno perverso
  propenso radiante repentino siniestro soberbio suculento terrestre vacilante veraniego superficie
  cuidadoso magnífico artificial consciente espontáneo gigantesco imprudente particular respetuoso
  sangriento piragüismo leotardos crisantemo alcornoque obligación injusticia emergencia

  abad acné afín aspa ateo caño cano elfo emir éter foso frac soda urna vial añil aéreo ajuar alero
  añejo argot babor beige bilis bingo bisté borla buche bulbo canje chile cutis dócil duque envés
  fogón harén hiato laico latín látex lecho legua liana morbo morro óvulo villa ferry bedel cursi
  alarde albino aleteo antojo apego arcada ataúd balido bobina bóveda brutal caliza cantor carmín
  cecina claxon clímax convoy corcel culata débito deudor ducado ermita escaño estera follón guiñol
  pagano quicio quilla estaño níquel nailon prisma fucsia índigo tóner boceto protón diadema domador
  donante alergia fármaco migraña milenio víspera platino carmesí mortero pérgola emisora locutor
  neurona probeta altitud comarca coronel ascenso cabida fichaje frenazo bochorno angustia euforia
  hijastro quincena congreso diputado embajada análisis hormigón hornillo parterre zarzuela electrón
  molécula longitud paralelo batallón descenso empujón hallazgo recuento compasión decepción padrastro
  trimestre peregrino anestesia escarlata cartelera editorial meridiano municipio almirante publicidad
  democracia espumadera archivador documental
  `,

  // ───────────────────────────── Tramo 3: poco frecuentes ─────────────────────────────
  `
  alba aval bozo brío cepo ceño coto dote ente fosa gula hado hiel hito jota lema loza mies musa nexo
  odre orbe orla pira rito saga sien tilo urbe veta yugo zaga aura auge boga buzo cala edén laúd mota
  ocre olmo silo soez tara ubre vaho vate veto aria asta bazo boya brea bula clon feto halo hule ibis
  lapa limo lira loma maná mazo mena napa oboe ojal onza opio pana pita poda pomo pose poso raso riel
  ruin sebo sima tajo tina tiña toga tuba tufo vado veda vega yodo zinc cepa cota cuba cuña gamo sota
  tino bulo crin foro haya losa mozo nodo nulo roña sumo neto timo

  alfil alias aliño altar amago ámbar anexo arado arcén ardor arnés arpón asilo audaz axila ayuno
  azada azote balde bando barón basto bazar beato berro bozal bruma busto cabal canon casta casto
  catre cauce cauto cedro censo cerco cetro chapa chivo choza cieno cirio clero colmo comba conde
  corzo credo criba cromo dardo debut dedal delta diana dicha diván docto dogma dorso dueto ébano
  edema élite encía enojo esquí ética etnia éxodo faena fango fardo farsa feudo fiero fisco fobia
  fósil fuero fusil gaita galán galgo garza golfo gozne grava grumo gruta hedor hiena honda horca
  horda huida hurto ingle istmo jalea jaque jerga junco labia lacio lacra lacre lance lapso lepra
  letal limbo lince lirio llaga lonja lucro mafia magno malva manso miope motín mugre nácar nardo
  natal naval necio nicho ninfa nogal novel obeso oblea ocaso oliva opaco osado óvalo óxido pajar
  palco panal pasmo pasto patán pavor penal peñón perno peste pinar pinta piñón pique pitón polea
  polen porra porte potro prior prole prosa pudor pugna rapaz recio redil regio reojo retén rigor
  rojez ronco rosal rosca rubor rueca sable salmo salva salvo sarna sarro satén savia sazón secta
  sedal senda senil sepia sesgo sigla símil sismo sodio solar sonda sorbo surco tacha tahúr tapia
  tapiz tasca tedio telar tempo tenaz tenor tenue terna terso tesón tiara tifón timón titán toldo
  tonel tórax torso tosco traba traza trino trote trufa turba usual usura útero vaina vasto venia
  vigía vigor viril visón voraz vulgo yelmo yermo zafio zarza zueco boato botín cenit cisma filón
  garbo linde rocín falaz fatuo fútil impío parco sagaz ufano vacuo venal veraz yerto betún bufón
  cáliz cardo copla corsé flema furor gesta guasa hurón jalón latón mamut mesón misil mitin naipe
  navío nimio pardo pillo plebe reúma risco ruedo sopor tamiz tifus vivaz

  alcoba amparo ánfora anhelo asesor ateneo atraso azufre balada bancal barniz batuta bélico biombo
  bolera borrón botica botijo brecha bribón brinco bufete camada canapé candil canino cantón cañada
  capote casaca caudal cebada cédula cerezo chacal cínico clamor cloaca cobijo coloso compás cónsul
  cordel cosmos costal costra crespo cuenca cúpula decano decoro demora deriva desdén desliz desván
  dispar divisa doblez dulzor edicto elenco empeño empuje encina enredo escote esmero espiga estaca
  estafa estela estima faraón festín fianza fiasco filial flanco fogata fortín fragua fresno fuelle
  fulgor gaceta galera gamuza garita gentil gentío germen glotón gorjeo gozoso gremio halago harapo
  hinojo hogaza hollín idilio ímpetu infame infiel isleño jazmín jornal júbilo juglar ladino lechón
  legión levita libreto linaje loncha lozano lucero lúcido luneta macizo madeja maizal maleza manejo
  manjar mantón mañoso marina mártir masivo mástil médula menaje merced mímica morada mugido náusea
  noción nocivo nómina nutria ocioso odisea ojeada olivar óptimo orador órbita ordeño ornato ortiga
  osadía otoñal ovillo padrón paraje parral pasivo penoso perdiz petaca pezuña piedad piropo plagio
  plasma pleito pliego pócima poción pólipo ponche previo primor pulcro pulido quiste racial rareza
  ratero reacio realce recelo recodo redada rédito regazo relevo remesa reparo repisa resaca reseña
  resina retazo retina retiro retoño ribera ritual roedor romero ropaje rudeza rufián rugoso
  sandez sátira secano sedoso senado serrín siervo sinfín sobrio solera soneto sostén sufijo sultán
  sumiso talego tenaza tercio terrón timbal tinaja tocado tonada tónico tópico tostón trasto trauma
  trigal trillo trompo tropel truhan tutela úlcera usanza utopía vacuno vaivén vasija velada vellón
  vereda vergel vianda viñedo virgen visera zafiro zurrón abrojo acervo ademán adalid aldaba alhaja
  almena apogeo arenga asceta asedio atavío atisbo axioma azogue bagaje blasón cábala calaña candor
  conato coraza crisol cúmulo dádiva dilema dintel efigie égloga elixir esbozo fausto fervor fisura
  hastío ironía legajo libelo lustre mesura miasma oropel paliza porfía proeza rapiña raudal recato
  ribete secuaz solapa tapujo umbría veleta cizaña exiguo eximio frugal huraño ignoto inerme ínfimo
  inicuo inocuo jocoso locuaz mendaz mordaz obtuso pacato pingüe remiso somero tozudo fogoso zarzal
  arenal

  berrido boquete carcoma cornisa estrago falacia forraje frenesí heraldo herejía hidalgo incauto
  indulto injerto letanía letargo lingote lisonja magnate milicia níspero nitidez novicio ofrenda
  pedrada pellejo peñasco perrera pliegue polizón pollino pórtico póstumo prefijo prófugo prólogo
  púlpito rendija resorte retablo rollizo rosario sabueso sainete salitre secuela sedante señuelo
  síncope soltura sosiego sudario tétanos témpano tibieza tímpano topacio tráquea tugurio ultraje
  validez vasallo ventosa vértice vigilia vocablo voltaje zancada zancudo zángano zozobra acólito
  afrenta agravio alarido albacea alegato almíbar altivez anatema andamio arancel arrabal arraigo
  arsenal augurio bastión bonanza brebaje cabildo cadalso cántaro caótico cátedra codicia cohecho
  colofón congoja cortejo cuantía declive decreto delirio denuedo desaire descaro desidia desvelo
  disputa donaire dulzura emblema embuste empalme enclave encomio ensueño epopeya equidad escollo
  escoria espasmo espolón estigma estirpe estoque estrofa exordio florete frontón gárgola gestión
  hechura heredad holgura homilía inquina insidia jurista latitud lejanía letrina litigio lozanía
  mampara mancebo marasmo marisma mecenas meandro minucia mirilla molicie mordaza mortaja mutismo
  oblicuo oprobio oquedad orfebre panacea penuria pericia pillaje plañido pleamar postigo premisa
  pujanza quimera redoble remanso remilgo resabio reyerta soborno socavón sordina talante tunante
  vástago desazón diáfano efímero egregio epítome erudito escueto espurio holgado ímprobo insigne
  laxitud longevo nefasto neófito ominoso onírico oneroso pródigo prolijo sucinto taimado vetusto
  voluble pomposo tedioso viscoso

  abolengo adefesio alcurnia alevosía alféizar algarada alquimia amnistía antídoto apología arrebato
  artimaña auspicio aversión azabache baluarte barbarie barrunto bitácora borrasca bullicio cadencia
  calumnia capricho carestía certamen cimiento custodia derroche desatino designio destello destreza
  ebanista embeleso embrollo engendro enjambre enmienda entereza epígrafe epitafio escarnio espectro
  flaqueza folclore gallardo grandeza gratitud guarismo hartazgo hostería humareda incienso jolgorio
  lamparón madrigal maleante martirio melindre menester mezquino mojigato nimiedad parábola paradoja
  parangón parapeto parloteo patíbulo perfidia pináculo plegaria plenitud potestad prebenda precepto
  presteza primicia prístino refriega regocijo renombre reproche retahíla salmodia sarcasmo sedición
  serenata simiente sinopsis sinrazón subsidio suntuoso suplicio tesitura trasiego trifulca tropelía
  veleidad vendimia vestigio vorágine zarandeo inefable acérrimo alborozo altanero apócrifo ardoroso
  beatitud bonhomía comedido contrito denodado desdicha diatriba dilación ecuánime enjundia entuerto
  gregario impávido incólume indómito insípido insólito lacónico lánguido obcecado obsoleto pertinaz
  renuente timorato versátil abrasión cohesión adhesión exención ignición locución brevedad majestad
  pubertad saciedad juicioso pesaroso sudoroso bastidor claustro espinazo galardón hospicio impostor
  mendrugo nebulosa pedernal portento pudiente redentor tornasol ultramar ensenada monserga pamplina
  guirigay zipizape zalamero prosaico tiránico titánico

  atropello clemencia contienda corolario discordia escrúpulo franqueza hegemonía hipérbole idolatría
  ignominia impericia indigente indolente jactancia languidez nostalgia peripecia perspicaz pulcritud
  quebranto sapiencia semblanza sucedáneo templanza tosquedad turbación usufructo veredicto vicisitud
  vislumbre vituperio zalamería candoroso conjetura cortapisa desabrido disidente estrépito eufemismo
  hedonismo hilaridad indeleble intrépido inusitado macilento magnánimo pletórico proscrito recóndito
  superfluo vehemente veleidoso verosímil altiplano apicultor cobertizo cortesano desamparo elocuente
  ferviente fisonomía guirnalda incógnita malhechor metrópoli pantomima pergamino pregonero relicario
  simulacro taciturno temerario trapicheo travesaño vestíbulo estampida inmersión expulsión regresión
  concesión procesión provisión partición obtención mediación hendidura coyuntura mimetismo catecismo
  vasallaje bandidaje mestizaje andamiaje plausible infalible indomable paliativo permisivo sensitivo
  lucrativo didáctico hipnótico hispánico sinfónico lapidario monetario velatorio opulencia eminencia
  lactancia burguesía pedagogía algarabía penitente inherente insolente emergente lisonjero menoscabo
  minucioso raigambre sagacidad sobriedad temeridad verborrea cabizbajo desmesura fruslería hojarasca
  sabihondo cuchitril mamotreto rifirrafe santiamén vericueto

  abnegación admonición elocuencia ineludible inexorable meticuloso perentorio petulancia taumaturgo
  vehemencia crepúsculo desparpajo escaramuza hipocresía indulgente infortunio parsimonia pesadumbre
  prepotente primigenio propensión pusilánime sempiterno suspicacia vanagloria descalabro entelequia
  galimatías mequetrefe paparrucha tejemaneje aspaviento estropicio anticuario aparejador benefactor
  bienhechor cautiverio confidente cristalino deslealtad diligencia dramaturgo estandarte filántropo
  firmamento latifundio magistrado manuscrito melancolía predilecto procedente quebradizo sortilegio
  transeúnte yacimiento hemisferio negligente sedentario purgatorio mercenario itinerario penitencia
  militancia relevancia magnetismo reumatismo desventura implacable reversible primordial torrencial
  brillantez habladuría infantería artillería

  ovino tonal antro albor estío peral idóneo formol berbiquí arreos ascuas asueto bodrio brazal campal
  conexo copete clérigo cóncavo dactilar doliente
  `,
];

/** Palabras válidas que no salen como objetivo. */
export const OTRAS = `
  ajo ala ama amo año ara asa ave bar cal can col día don dúo eco eje era fin gas gol hoz ira ley luz
  mal mar mes ojo ola oca oro oso pan par paz pez pie pío red res rey río ron sal ser sol son sur tal
  tea té tía tío uña uva vez vía voz yen zoo oda osa púa reo rol tul tez faz gen haz ion bus tos vid
  lid sed feo uno una dos mil eso esa ese zar sor ría rúa vil uso

  pero para como sino aunque porque cuando donde mientras desde hasta entre sobre hacia contra según
  durante mediante tras ante este esta estos estas esos esas aquel aquella aquellos aquellas ello ella
  ellos ellas nosotros vosotros usted ustedes nuestro vuestro suyo tuyo mío cuyo cual cuales quien
  quienes algo alguien nadie nada cada toda otra misma tanto cuanto poca mucha varios ambos cualquier
  cualquiera ninguno ningún alguno algún demás menos casi apenas quizá quizás acaso también tampoco
  además incluso jamás aquí allí allá acá ahí enfrente alrededor adonde afuera adentro atrás anoche
  entonces bien así asimismo deprisa despacio adrede aposta gratis ojalá hola adiós vale pues salvo
  excepto conforme

  cuatro trece catorce dieciséis treinta cuarenta cincuenta sesenta setenta ochenta noventa ciento
  tercero quinto sexto séptimo octavo noveno décimo

  abierto escrito vuelto muerto cubierto resuelto impreso descrito devuelto envuelto descubierto
  absuelto disuelto inscrito suscrito prescrito revuelto

  español francés inglés alemán italiano portugués ruso chino japonés griego romano árabe moro turco
  sueco suizo danés belga polaco checo croata serbio búlgaro rumano húngaro irlandés escocés galés
  holandés noruego finlandés islandés andaluz gallego vasco catalán balear manchego madrileño
  sevillano mexicano cubano peruano chileno argentino colombiano venezolano boliviano uruguayo
  paraguayo ecuatoriano brasileño canadiense indio hindú persa iraní iraquí sirio egipcio marroquí
  argelino tunecino israelí judío hebreo africano asiático europeo americano latino hispano celta
  godo galo íbero azteca maya inca

  amén arpa atlas átono caco cacto carey cateto cian coda cofia cuco dial diva edil épica épico erial
  fémur fleco fray fular gafe gira gofio gong grey hampa helio iglú ínsula iota jaca jefa jeque judo
  lacón lama lego leño loor luso magma malta mambo maño mate mella mica mirra mitra moca moco mofa
  mojo mona mote moza muda mulo neón nimbo nova ñame ñoño ñu oasis obús ojiva omega ónice ónix oral
  osario paca pagoda paje panza paria parra pela pelma pesa peto pica pilar pilón pisto pito pizca
  polca poni pudin puja pulla puya quid quina rabí rada ragú raja rajá rapé raudo reata recua relé
  romo rosco rublo ruego ruleta rulo rumba runa rupia sacro salaz samba sarao sari sarta saya sayo
  seso seto simio sisa soja sosa soto talco tango tenia tibia tilde tinto toca topo tupé unto urea
  vello venda viola yerba yuca zafra zulú zurra bol boa dije dodo ergo ídem islam júnior káiser
  macro mega mili mini nazi nobel ovni panda punk rock show tic

  alce ánade anca arca arce atril azor baba baca baya bayo beata beta bofe brama cafre calé capo cata
  cava ceca celo cese cisco coba coca cofa corso corza coso cuca dalia dosel drago etano faca facha
  fado fajo gabán gama giba gola grama grapa greca greda gres hato hoya ijar jara jeta laca lagar laso
  laya maca maja majo maza mico orza roda saca sida taba teca toba traca trena treta ucase urca vera
  yaca

  pota bolo nomo orto aro mara buen roya nato albo ano anal leva afro maní óseo acre lío boro ralo
  ende ñora pote orco bajón retal retro rubro letón focal toril astil terno pádel rápel lapón viral
  varal craso zarco estor careo anejo tarso avío basal foral orina apero pareo pelón pesto agro graso
  marta táper torvo resol lioso equis masón galón posta chato váter gel web estúpido recién enseguida
  bragas papa sabana bisnes bocata burdel cutre chalet chalé caribe gitano arete cacho chip chulo ejido
  nene orgía pupa clip impaciencia satisfacción hermanastro tripulación antibiótico diagnóstico
  tratamiento lavavajillas cortacésped invernadero perforadora laboratorio microscopio archipiélago
  desembocadura alojamiento lanzamiento

  destornillador ferrocarril herramienta pensamiento rascacielos restaurante sacacorchos universidad
  veterinario celebración crecimiento espectáculo experiencia oportunidad sufrimiento albaricoque
  hamburguesa mantequilla puercoespín rinoceronte saltamontes electricista farmacéutico comerciante
  dependiente interruptor desfiladero chubasquero impermeable calzoncillo castañuelas violonchelo
  bachillerato calculadora matemáticas emocionante ensimismado escurridizo extraordinario fundamental
  indiferente inteligente majestuoso maravilloso melancólico persistente polvoriento profesional
  provisional resbaladizo responsable sensacional sorprendente superficial tradicional transparente
`;

/** Malsonantes: válidas si alguien las escribe, pero el juego nunca las propone ni las enseña. */
export const VETADAS = `
  cabrón cabrona cabrones puta puto putas putos mierda mierdas coño coños polla pollas pedo pedos culo
  culos caca cacas teta tetas joder mear cagar cagada cagado marica maricón maricones verga vergas
  follar picha chocho meada meado mojón carajo pendejo pendeja cojón cojones gilipollas pene penes
  putón putada ramera hostia erección incesto
`;
