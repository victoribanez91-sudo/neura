/**
 * Verbos del diccionario de Anagramas. Lista redactada para Neura y publicada como CC0
 * (dominio público): no procede de ningún diccionario ajeno.
 *
 * - `VERBOS`: infinitivos que se conjugan por código (ver `conjugar` en `diccionario.ts`).
 *   Los tres primeros grupos son los tramos de frecuencia de las palabras objetivo
 *   (1 cotidianos, 2 comunes, 3 poco frecuentes); el cuarto solo sirve para dar por buenas
 *   sus formas. Tras el infinitivo va, si hace falta, el cambio de raíz: `:ie` (pensar →
 *   pienso), `:ue` (contar → cuento) o `:i` (pedir → pido).
 * - `IRREGULARES`: verbos con todas sus formas escritas a mano (sin tildes), con su tramo
 *   (0 = no sale como objetivo). La primera palabra es el infinitivo.
 * - `COMPUESTOS`: prefijos que forman verbos compuestos de un irregular (componer, obtener…);
 *   la cifra final es el tramo (0 o ninguna = no sale como objetivo).
 * - `SUELTAS`: formas irregulares de verbos que por lo demás se conjugan por código.
 */

export const VERBOS: readonly string[] = [
  // ── Tramo 1: cotidianos ──
  `hablar amar cantar bailar saltar andar caminar nadar jugar:ue mirar escuchar tocar probar:ue
  pensar:ie dibujar pintar estudiar enseñar trabajar comprar pagar cobrar cerrar:ie entrar bajar
  llegar llevar dejar tomar cocinar cortar lavar limpiar secar planchar despertar:ie levantar
  sentar:ie acostar:ue duchar bañar peinar llamar gritar llorar besar abrazar odiar ayudar buscar
  encontrar:ue ganar empezar:ie terminar acabar parar esperar viajar montar volar:ue tirar empujar
  arreglar usar necesitar recordar:ue olvidar explicar preguntar contestar contar:ue enviar mandar
  regalar prestar guardar sacar quitar cambiar girar llenar vaciar apagar cenar desayunar
  almorzar:ue merendar:ie descansar pasear charlar saludar invitar visitar celebrar soñar:ue
  cuidar calentar:ie enfriar mojar manchar ordenar colocar colgar:ue pegar atar soltar:ue lanzar
  patinar esquiar pescar cazar plantar regar:ie sembrar:ie borrar copiar firmar sumar restar pesar
  crear inventar imaginar desear gustar encantar importar pasar quedar faltar costar:ue durar
  tardar
  comer beber correr leer creer aprender vender coger barrer coser romper responder meter mover:ue
  deber conocer perder:ie entender:ie encender:ie volver:ue devolver:ue llover:ue doler:ue temer
  nacer crecer parecer toser comprender esconder morder:ue oler
  vivir escribir abrir subir recibir dormir:ue vestir:i pedir:i seguir:i reír:i sonreír:i sentir:ie
  mentir:ie repetir:i servir:i elegir:i unir partir repartir sufrir decidir compartir morir:ue
  medir:i conducir comenzar:ie`,

  // ── Tramo 2: comunes ──
  `aceptar acercar aclarar acompañar aconsejar acordar:ue acostumbrar actuar adelantar adivinar
  admirar adornar afeitar afirmar agarrar agitar agradar aguantar ahorrar alcanzar alejar alquilar
  alimentar amenazar animar anotar anunciar apartar aplicar apoyar apretar:ie aprobar:ue
  aprovechar apuntar arrancar arrastrar arriesgar asustar atacar aterrizar atrapar aumentar
  avanzar averiguar avisar bostezar brillar bromear calcular callar calmar cansar cargar casar
  castigar causar chocar citar clavar colaborar comentar comparar completar comunicar confesar:ie
  confiar conquistar conservar considerar consultar continuar contratar controlar conversar
  convocar criticar cruzar cultivar declarar dedicar demostrar:ue denunciar depositar derribar
  desarrollar descargar despegar destacar destrozar desviar detectar devorar dictar disfrutar
  disparar doblar dominar dudar educar ejecutar elaborar elevar eliminar emocionar empatar emplear
  enamorar encargar encerrar:ie enfadar engañar ensuciar enterrar:ie entregar entrenar equivocar
  escapar estirar estrenar evitar exagerar examinar expresar fabricar felicitar festejar fijar
  flotar formar fracasar frenar fumar funcionar fundar gastar gobernar:ie golpear grabar guiar
  habitar helar:ie heredar identificar ignorar iluminar imitar impresionar informar iniciar
  instalar intentar interesar interpretar inundar investigar jurar juntar juzgar ladrar lamentar
  liberar limitar lograr luchar madrugar manejar marcar marchar marear masticar matar mejorar
  mencionar mezclar molestar mostrar:ue multiplicar narrar navegar negar:ie nombrar notar obligar
  observar ocupar ocultar opinar organizar parpadear participar patear pelear perdonar perfumar
  pilotar pisar practicar preparar presentar pronunciar protestar publicar quemar rascar rasgar
  razonar reaccionar realizar rebajar rechazar reciclar reclamar recomendar:ie reforzar:ue
  regresar reinar relajar rellenar remar renovar:ue reparar repasar representar rescatar reservar
  resbalar respetar respirar resultar retirar retrasar revelar revisar rezar robar rodar:ue rodear
  rogar:ue roncar saborear salvar sanar seleccionar señalar separar significar silbar situar
  sobrar solicitar solucionar soplar soportar sospechar subrayar sudar superar suspirar tachar
  tapar temblar:ie tentar:ie tostar:ue tragar trasladar tratar trepar triunfar tropezar:ie tumbar
  valorar variar vigilar votar zarpar
  absorber acoger agradecer aparecer atender:ie atrever comprometer conceder convencer
  corresponder defender:ie depender desaparecer descender:ie desobedecer emprender encoger
  establecer estremecer extender:ie favorecer florecer merecer obedecer ofender ofrecer permanecer
  pertenecer poseer prender pretender proceder prometer proteger reconocer recoger recorrer
  resolver:ue socorrer someter sorprender suceder suspender tender:ie torcer:ue vencer verter:ie
  envolver:ue remover:ue ejercer mecer cocer:ue moler:ue soler:ue lamer tejer ceder
  aburrir acudir admitir añadir aplaudir asistir batir combatir competir:i conseguir:i consistir
  construir consumir convertir:ie corregir:i cubrir cumplir definir describir descubrir despedir:i
  destruir dirigir discutir distinguir distribuir dividir divertir:ie escupir exhibir exigir
  existir fingir freír:i fundir gemir:i hervir:ie huir hundir impedir:i imprimir incluir influir
  insistir interrumpir introducir invertir:ie lucir nutrir ocurrir omitir percibir permitir
  perseguir:i persistir preferir:ie presumir producir prohibir pulir reducir referir:ie rendir:i
  reñir:i resistir resumir reunir sacudir sugerir:ie sumergir surgir sustituir teñir:i transmitir
  traducir zurcir herir:ie advertir:ie
  abandonar ablandar acceder adquirir:ie bastar cometer determinar criar migrar`,

  // ── Tramo 3: poco frecuentes ──
  `abarcar abdicar abogar abonar abordar abreviar abrumar acatar acechar acentuar aclamar acotar
  acreditar acuñar adecuar adiestrar adular afianzar afrontar agasajar agobiar agraviar aguardar
  ahondar ahuyentar aislar ajustar alabar alardear albergar alegar alentar:ie aliviar alternar
  alumbrar amainar amparar ampliar anhelar aniquilar anular añorar apaciguar aplacar aplazar
  apreciar apremiar arbitrar argumentar arraigar arrebatar arrojar asediar asesorar asimilar
  atenuar atestiguar atinar augurar avalar aventajar avivar azotar balbucear blindar bordear
  brindar burlar calibrar canjear captar cautivar cavilar cifrar clausurar coartar codiciar colmar
  compaginar condensar condonar confinar conjugar conjurar consagrar conspirar constatar
  contemplar cotejar culminar custodiar decantar delatar delegar deliberar denotar depurar derogar
  derrocar desafiar desatar desbordar descartar descifrar desdeñar desempeñar designar deslumbrar
  despojar desterrar:ie destilar detallar deteriorar devastar difamar dilatar disipar divagar
  divulgar doblegar dotar edificar elogiar emanar embarcar emigrar empeñar enajenar encarnar
  encauzar enmendar:ie ensalzar entablar enumerar enunciar equiparar erradicar esbozar escatimar
  escoltar estipular evocar exaltar exhortar expirar explorar fomentar forjar formular fraguar
  fusionar galopar gestionar gravitar hallar hurgar idear impugnar incautar incitar indagar
  inculcar indultar infiltrar ingresar injertar innovar instaurar insultar integrar invocar
  irradiar labrar lastrar legar legislar lidiar litigar mancillar manifestar:ie mediar meditar
  mermar mitigar moldear murmurar nivelar nublar ofuscar orientar osar otorgar pactar paliar
  ponderar postular precisar predicar premiar presenciar preservar pregonar proclamar prodigar
  profanar promulgar propagar propiciar pulsar quebrantar rastrear ratificar rebasar recabar
  recalcar recaudar recitar recopilar recrear rectificar redactar refutar regatear reiterar
  relatar remediar remontar renegar:ie repudiar requisar resaltar resguardar restaurar retar
  revocar rozar rubricar saciar saldar sanear segar:ie sellar simular sofocar solapar sondear
  sopesar sortear subsanar sufragar suscitar sustentar tallar tantear tasar tildar titubear
  tolerar trazar tramitar transitar tributar truncar ultimar usurpar vagar validar vedar velar
  vetar vincular vislumbrar vulnerar zanjar
  abastecer acaecer acontecer aborrecer adolecer carecer compadecer conmover:ue disolver:ue
  enaltecer enmudecer enriquecer entorpecer envejecer esclarecer fortalecer languidecer padecer
  perecer prevalecer promover:ue rejuvenecer restablecer trascender:ie yacer absolver:ue converger
  emerger
  abolir aducir afligir aludir asumir atribuir cohibir coincidir concebir:i concluir concurrir
  confluir constituir contribuir debatir derretir:i diferir:ie difundir diluir dimitir
  discernir:ie discurrir disuadir eludir emitir erigir esgrimir evadir excluir eximir expandir
  extinguir infringir inhibir inferir:ie infundir inquirir:ie instruir irrumpir oprimir persuadir
  prescindir prescribir presidir proferir:ie proscribir recurrir regir:i remitir repercutir
  reprimir requerir:ie residir restringir revertir:ie subsistir sucumbir suplir suprimir
  transcurrir transgredir urdir abatir`,

  // ── Solo válidos: no salen como palabra objetivo ──
  `abanicar abarrotar abofetear abollar abotonar abrasar abrigar abrochar abultar abundar abusar
  acalorar acampar acariciar acarrear acelerar acertar:ie achicar aclimatar acomodar acoplar
  acortar acosar activar acumular acunar acusar adaptar adelgazar adjuntar administrar adoptar
  adorar afectar afilar afinar aflojar agachar agotar agrandar agravar agregar agrupar
  ahogar ahumar airear ajar alargar alarmar alborotar alegrar alinear alisar aliñar almacenar
  alojar alterar alzar amagar amansar amargar amarrar amasar amontonar amortiguar amueblar analizar
  anclar anidar anochecer:ie apalear aparcar apelar apenar apestar apilar aplanar aplastar apodar
  aportar apostar:ue aprisionar aproximar apuñalar apurar arañar arar archivar arder armar aromar
  arquear arrasar arrear arrestar arrimar arrodillar arropar arrugar arruinar asaltar asar asear
  asegurar asentar:ie asesinar asfaltar asignar asociar asolar asomar asombrar aspirar atajar
  atarear atascar ataviar atentar aterrar atesorar atizar atontar atormentar atornillar atravesar:ie
  atribular atropellar aturdir aullar autorizar avecinar avergonzar:ue averiar aviar ayunar azuzar
  babear balancear balar barajar barnizar basar batallar bautizar becar berrear
  bifurcar blanquear bloquear bogar boicotear bombardear bombear bordar botar boxear bramar brincar
  bromar broncear brotar bucear bufar bullir buzar cabalgar cabecear cacarear cachear caducar
  calar calcar calificar calzar camuflar cancelar cantear canturrear capar capear capitanear
  capturar caracterizar carcajear carraspear cascar catalogar catar cavar cebar cegar:ie cejar
  censar censurar centrar ceñir:i cepillar cercar cesar chapar chapotear chequear chiflar
  chillar chirriar chispear chistar chupar cicatrizar cimentar:ie circular civilizar clamar
  clarear clasificar claudicar clonar coagular cobijar codear cohabitar cojear colar:ue coleccionar
  colonizar colorear columpiar combinar comerciar compensar compilar complacer complicar comprobar:ue
  computar concentrar concertar:ie conciliar concretar condenar condicionar conectar confeccionar
  confirmar confiscar conformar confrontar confundir congelar congregar conllevar conmemorar
  consolar:ue consolidar constar consumar contagiar contaminar contentar contrastar convidar cooperar
  coordinar copar coquetear coronar corretear corroborar corromper cosechar cotizar cotorrear
  cristalizar crujir cuadrar cuajar cuestionar culpar cundir curar cursar curtir curvar danzar dañar
  datar decorar decretar deducir deformar degollar:ue degradar degustar deletrear delinquir
  demandar demoler:ue demorar deparar deplorar deportar deprimir derivar derramar derrapar
  derrochar derrotar derrumbar descalzar descolgar:ue desconfiar
  descontar:ue descorchar descoser descuidar desdoblar desechar desembarcar desembocar desenchufar
  desertar:ie desfilar desgarrar desgastar deshojar deslizar desmayar desmontar desnudar desolar:ue
  despachar despeinar despejar desperdiciar despistar desplazar desplegar:ie desplomar despreciar
  desprender destapar desteñir:i destinar destituir destronar desvelar desvestir:i detestar
  devaluar dialogar diezmar diferenciar dificultar digerir:ie dignar diluviar dimensionar
  diplomar discrepar disculpar diseñar disfrazar disgustar disimular disminuir dispensar
  dispersar disputar distanciar diversificar domar domesticar donar dorar dormitar dosificar
  dramatizar drenar duplicar echar eclipsar economizar editar efectuar ejemplificar ejercitar
  electrizar elucubrar embalar embarrar embellecer embestir:i embolsar emborrachar emboscar embotar
  embotellar embrujar embutir empacar empalmar empañar empapar empapelar emparejar
  empeorar empinar emplazar empolvar empotrar empuñar emular enarbolar encajar encallar encaminar
  encarar encarcelar encarecer encariñar encasillar encestar encharcar
  encolar encomendar:ie encorvar encrespar encuadrar encubrir endeudar enderezar endosar endulzar
  endurecer enfermar enfilar enflaquecer enfocar enfrentar enfundar enfurecer enganchar engordar
  engrasar engrosar enhebrar enjabonar enjaular enjuagar enjugar enlazar enlodar enloquecer enlutar
  enmarcar enmascarar enojar enorgullecer enraizar enredar enrolar enrollar enroscar ensamblar
  ensanchar ensartar ensayar ensillar ensombrecer ensordecer entallar enterar entibiar entonar
  entornar entrañar entrelazar entrevistar entristecer entrometer entumecer entusiasmar
  envainar envasar envenenar enviudar envidiar enyesar enzarzar equilibrar equipar erizar errar
  eructar escalar escaldar escampar escandalizar escarbar escasear escayolar escenificar esclavizar
  escocer:ue escoger escolarizar escrutar escudar escudriñar esculpir
  escurrir esforzar:ue esfumar esmerar espantar esparcir especificar especular espiar espirar
  espolvorear esposar esquilar esquivar estabilizar estacionar estafar estallar estampar estancar
  estimar estimular estorbar estornudar estrangular estrechar estrellar estropear estructurar
  estrujar evacuar evaluar evaporar evidenciar evolucionar exceder excitar exclamar excusar exhalar
  exiliar expedir:i experimentar explotar exportar expulsar exterminar extirpar extrañar extraviar
  facilitar facturar fallar fallecer falsear falsificar fantasear fascinar fastidiar fatigar fechar
  fecundar fermentar fertilizar fiar fichar figurar filmar filtrar finalizar financiar fisgar
  flamear flaquear flechar fletar flexionar flirtear florear fluir fluctuar forcejear forrar
  fortificar forzar:ue fotografiar fraccionar fracturar franquear frecuentar fregar:ie frotar
  fruncir frustrar fugar fulminar fumigar fusilar garabatear garantizar gatear generar
  germinar gesticular gimotear glorificar golear gorjear gotear gozar graduar granizar gratificar
  gravar graznar gruñir guarecer guarnecer guerrear guiñar guisar halagar hartar hechizar henchir:i
  hender:ie heder:ie hermanar herrar:ie hibernar hidratar hilar hilvanar hinchar hipnotizar
  hipotecar hojear holgar:ue homenajear honrar hornear horrorizar hospedar hostigar humear
  humedecer humillar hurtar husmear idealizar idolatrar igualar ilusionar ilustrar imantar impartir
  implantar implicar implorar importunar improvisar impulsar imputar inaugurar incendiar incidir
  inclinar incomodar incorporar incrementar incrustar incubar incumbir incurrir indemnizar indicar
  indignar inducir infectar inflamar inflar infligir ingeniar ingerir:ie inhalar injuriar inmigrar
  inmolar inmortalizar inmovilizar inquietar inscribir insertar insinuar inspeccionar inspirar
  instar instituir insuflar intercalar interceder interferir:ie internar interpelar interrogar
  intimar intimidar intoxicar intrigar intuir invadir invalidar inventariar invernar:ie involucrar
  inyectar ironizar irritar izar jabonar jadear jalar jalonar jubilar justificar laborar
  lacrar ladear lagrimear laminar lapidar largar lastimar latir laurear legalizar
  legitimar lesionar levitar liar librar licenciar licuar ligar lijar limar linchar liquidar lisiar
  listar llagar llamear llanear lloriquear lloviznar localizar lubricar lucrar lustrar
  macerar machacar madurar magullar malgastar malograr maltratar mamar manar mancar
  maniobrar manipular manosear maquillar maquinar maravillar marginar martillar martillear
  mascar masajear matizar matricular maullar mecanizar medicar memorizar mendigar menear menguar
  menospreciar mentar:ie merodear militar mimar minar minimizar mitificar moderar modernizar
  modificar modular mofar moldar momificar moralizar morar mortificar motivar movilizar
  mudar mugir multar mutilar nacionalizar naufragar negociar neutralizar nevar:ie noquear normalizar
  notificar numerar obcecar objetar obrar obsequiar obsesionar obstinar obstruir obviar ocasionar
  ofertar oficiar ojear olfatear ondear ondular operar optar orar orbitar
  ordeñar originar orillar ornamentar oscilar oscurecer ovacionar oxidar pacer pacificar palidecer
  palmear palpar palpitar papar parafrasear paralizar parir parodiar parlamentar pasmar
  pastar pastorear patalear patentar patrocinar patrullar pausar pavimentar pecar pedalear
  pelar pellizcar penalizar penar pender penetrar pensionar percatar perdurar perfeccionar
  perfilar perforar perjudicar permutar perpetrar perpetuar perseverar personificar perturbar
  pervertir:ie pestañear piar picar picotear pillar pinchar pitar planear planificar
  plasmar platicar plegar:ie poblar:ue podar polemizar pordiosear portar posar posibilitar postrar
  potenciar precipitar predominar preocupar prensar preñar presagiar presionar pretextar
  privar procesar procrear procurar profesar profundizar programar progresar prolongar
  promediar pronosticar proporcionar propulsar prorrogar proseguir:i prosperar protagonizar proveer
  provocar proyectar pudrir pugnar pujar pulverizar puntuar purgar purificar quebrar:ie quejar
  rabiar racionar radicar raer rajar ramificar rapar raptar rasar raspar rasurar rayar reanudar
  rebanar rebelar rebosar rebotar rebuscar recalar recalentar:ie recapacitar recargar recelar
  recetar recluir recobrar recolectar reconciliar reconfortar recortar recostar:ue
  recuperar redimir redoblar redondear reembolsar reemplazar reflejar reflexionar reformar
  refrescar refrigerar refugiar refunfuñar regañar regenerar registrar regular rehabilitar
  rehusar reincidir reintegrar relacionar relampaguear relegar relevar relinchar
  relucir remachar remangar rematar remedar remendar:ie remojar remolcar
  remunerar renacer renunciar repeler replicar reposar
  reprender reprobar:ue reprochar reproducir reptar repugnar requemar resecar reseñar resentir:ie
  resfriar resignar resollar:ue resonar:ue respaldar resplandecer restituir restregar:ie
  resucitar retocar retorcer:ue retornar retozar retractar retratar retroceder retumbar revalidar
  reventar:ie reverdecer revestir:i revivir revolcar:ue revolotear revolver:ue rifar rimar rivalizar
  rizar rociar roer rondar ronronear rotar rotular ruborizar rugir rumiar rumorear
  sabotear sacrificar salar salivar salpicar saltear sancionar sangrar santificar
  saquear saturar sazonar secundar sedar seducir segregar sentenciar sepultar serenar
  sermonear serrar:ie serpentear sesgar silenciar simbolizar simpatizar simplificar sincerar
  sincronizar sintetizar sisar sisear sitiar sobar sobornar sobrecoger sobrellevar sobrepasar
  sobresaltar sobrevivir sobrevolar:ue socavar sofisticar solear soldar:ue solidarizar sollozar
  sonar:ue sonrojar sonsacar sopar sorber sosegar:ie suavizar subastar sublevar
  subordinar subvencionar sujetar sumir suministrar supervisar suplantar suplicar
  surcar surtir suscribir susurrar suturar tajar taladrar talar tambalear
  tamizar tañer tapiar tapizar taponar tararear tartamudear tatuar teclear telefonear
  televisar templar tensar teorizar terciar tergiversar testar testificar timar tintar
  tintinear tiranizar tiritar titular tiznar topar toquetear torear tornar torpedear torturar
  totalizar trabar traficar traicionar trajinar tramar trampear tranquilizar transcribir transferir:ie
  transformar transigir transpirar transportar trasnochar traspasar trasplantar trastocar
  trastornar trenzar trillar trinar trinchar triplicar triturar trocar:ue tronar:ue tronchar trotar
  trucar tunear turbar turnar ubicar ufanar ulcerar ultrajar ungir unificar uniformar untar urbanizar
  urgir utilizar vacilar vacunar vadear vagabundear vallar vanagloriar vaporizar varar vaticinar
  vegetar vejar vendar venerar vengar ventilar veranear verificar versar vibrar viciar vindicar
  violar violentar virar visar visualizar vitorear vituperar vocear vociferar volcar:ue voltear
  vomitar vulgarizar zafar zambullir zapatear zarandear zigzaguear zozobrar zumbar zurrar
  croar levar ornar aguar dopar tejar cromar cremar batear carear corear alear adosar sondar molar
  orinar aunar lacar celar hincar loar radiar arrepentir:ie`,
];

/** Verbos irregulares: [tramo, formas sin tildes]. La primera forma es el infinitivo. */
export const IRREGULARES: ReadonlyArray<readonly [number, string]> = [
  [
    0,
    `ser soy eres es somos sois son era eras eramos erais eran fui fuiste fue fuimos fuisteis fueron
    sere seras sera seremos sereis seran seria serias seriamos seriais serian sea seas seamos seais
    sean fuera fueras fueramos fuerais fueran fuese fueses fuesemos fueseis fuesen sed siendo sido`,
  ],
  [
    1,
    `estar estoy estas esta estamos estais estan estaba estabas estabamos estabais estaban estuve
    estuviste estuvo estuvimos estuvisteis estuvieron estare estaras estara estaremos estareis
    estaran estaria estarias estariamos estariais estarian este estes estemos esteis esten
    estuviera estuvieras estuvieramos estuvierais estuvieran estuviese estuvieses estuviesemos
    estuvieseis estuviesen estad estando estado estada estados estadas`,
  ],
  [
    0,
    `ir voy vas va vamos vais van iba ibas ibamos ibais iban ire iras ira iremos ireis iran iria
    irias iriamos iriais irian vaya vayas vayamos vayais vayan ve id yendo ido ida idos idas`,
  ],
  [
    1,
    `haber he has ha hay hemos habeis han habia habias habiamos habiais habian hube hubiste hubo
    hubimos hubisteis hubieron habre habras habra habremos habreis habran habria habrias habriamos
    habriais habrian haya hayas hayamos hayais hayan hubiera hubieras hubieramos hubierais hubieran
    hubiese hubieses hubiesemos hubieseis hubiesen habed habiendo habido`,
  ],
  [
    1,
    `tener tengo tienes tiene tenemos teneis tienen tenia tenias teniamos teniais tenian tuve tuviste
    tuvo tuvimos tuvisteis tuvieron tendre tendras tendra tendremos tendreis tendran tendria
    tendrias tendriamos tendriais tendrian tenga tengas tengamos tengais tengan tuviera tuvieras
    tuvieramos tuvierais tuvieran tuviese tuvieses tuviesemos tuvieseis tuviesen ten tened teniendo
    tenido tenida tenidos tenidas`,
  ],
  [
    1,
    `hacer hago haces hace hacemos haceis hacen hacia hacias haciamos haciais hacian hice hiciste
    hizo hicimos hicisteis hicieron hare haras hara haremos hareis haran haria harias hariamos
    hariais harian haga hagas hagamos hagais hagan hiciera hicieras hicieramos hicierais hicieran
    hiciese hicieses hiciesemos hicieseis hiciesen haz haced haciendo hecho hecha hechos hechas`,
  ],
  [
    1,
    `poder puedo puedes puede podemos podeis pueden podia podias podiamos podiais podian pude pudiste
    pudo pudimos pudisteis pudieron podre podras podra podremos podreis podran podria podrias
    podriamos podriais podrian pueda puedas podamos podais puedan pudiera pudieras pudieramos
    pudierais pudieran pudiese pudieses pudiesemos pudieseis pudiesen poded pudiendo podido`,
  ],
  [
    1,
    `decir digo dices dice decimos decis dicen decia decias deciamos deciais decian dije dijiste dijo
    dijimos dijisteis dijeron dire diras dira diremos direis diran diria dirias diriamos diriais
    dirian diga digas digamos digais digan dijera dijeras dijeramos dijerais dijeran dijese dijeses
    dijesemos dijeseis dijesen di decid diciendo dicho dicha dichos dichas`,
  ],
  [
    0,
    `ver veo ves ve vemos veis ven veia veias veiamos veiais veian vi viste vio vimos visteis vieron
    vere veras vera veremos vereis veran veria verias veriamos veriais verian vea veas veamos veais
    vean viera vieras vieramos vierais vieran viese vieses viesemos vieseis viesen ved viendo visto
    vista vistos vistas`,
  ],
  [
    0,
    `dar doy das da damos dais dan daba dabas dabamos dabais daban di diste dio dimos disteis dieron
    dare daras dara daremos dareis daran daria darias dariamos dariais darian de des demos deis den
    diera dieras dieramos dierais dieran diese dieses diesemos dieseis diesen dad dando dado dada
    dados dadas`,
  ],
  [
    1,
    `saber se sabes sabe sabemos sabeis saben sabia sabias sabiamos sabiais sabian supe supiste supo
    supimos supisteis supieron sabre sabras sabra sabremos sabreis sabran sabria sabrias sabriamos
    sabriais sabrian sepa sepas sepamos sepais sepan supiera supieras supieramos supierais supieran
    supiese supieses supiesemos supieseis supiesen sabed sabiendo sabido sabida sabidos sabidas`,
  ],
  [
    1,
    `querer quiero quieres quiere queremos quereis quieren queria querias queriamos queriais querian
    quise quisiste quiso quisimos quisisteis quisieron querre querras querra querremos querreis
    querran querria querrias querriamos querriais querrian quiera quieras queramos querais quieran
    quisiera quisieras quisieramos quisierais quisieran quisiese quisieses quisiesemos quisieseis
    quisiesen quered queriendo querido querida queridos queridas`,
  ],
  [
    1,
    `venir vengo vienes viene venimos venis vienen venia venias veniamos veniais venian vine viniste
    vino vinimos vinisteis vinieron vendre vendras vendra vendremos vendreis vendran vendria
    vendrias vendriamos vendriais vendrian venga vengas vengamos vengais vengan viniera vinieras
    vinieramos vinierais vinieran viniese vinieses viniesemos vinieseis viniesen ven venid viniendo
    venido venida venidos venidas`,
  ],
  [
    1,
    `poner pongo pones pone ponemos poneis ponen ponia ponias poniamos poniais ponian puse pusiste
    puso pusimos pusisteis pusieron pondre pondras pondra pondremos pondreis pondran pondria
    pondrias pondriamos pondriais pondrian ponga pongas pongamos pongais pongan pusiera pusieras
    pusieramos pusierais pusieran pusiese pusieses pusiesemos pusieseis pusiesen pon poned poniendo
    puesto puesta puestos puestas`,
  ],
  [
    1,
    `salir salgo sales sale salimos salis salen salia salias saliamos saliais salian sali saliste
    salio salisteis salieron saldre saldras saldra saldremos saldreis saldran saldria saldrias
    saldriamos saldriais saldrian salga salgas salgamos salgais salgan saliera salieras salieramos
    salierais salieran saliese salieses saliesemos salieseis saliesen sal salid saliendo salido
    salida salidos salidas`,
  ],
  [
    1,
    `traer traigo traes trae traemos traeis traen traia traias traiamos traiais traian traje trajiste
    trajo trajimos trajisteis trajeron traere traeras traera traeremos traereis traeran traeria
    traerias traeriamos traeriais traerian traiga traigas traigamos traigais traigan trajera
    trajeras trajeramos trajerais trajeran trajese trajeses trajesemos trajeseis trajesen traed
    trayendo traido traida traidos traidas`,
  ],
  [
    1,
    `caer caigo caes cae caemos caeis caen caia caias caiamos caiais caian cai caiste cayo caimos
    caisteis cayeron caere caeras caera caeremos caereis caeran caeria caerias caeriamos caeriais
    caerian caiga caigas caigamos caigais caigan cayera cayeras cayeramos cayerais cayeran cayese
    cayeses cayesemos cayeseis cayesen caed cayendo caido caida caidos caidas`,
  ],
  [
    0,
    `oir oigo oyes oye oimos ois oyen oia oias oiamos oiais oian oi oiste oyo oisteis oyeron oire
    oiras oira oiremos oireis oiran oiria oirias oiriamos oiriais oirian oiga oigas oigamos oigais
    oigan oyera oyeras oyeramos oyerais oyeran oyese oyeses oyesemos oyeseis oyesen oid oyendo oido
    oida oidos oidas`,
  ],
  [
    2,
    `caber quepo cabes cabe cabemos cabeis caben cabia cabias cabiamos cabiais cabian cupe cupiste
    cupo cupimos cupisteis cupieron cabre cabras cabra cabremos cabreis cabran cabria cabrias
    cabriamos cabriais cabrian quepa quepas quepamos quepais quepan cupiera cupieras cupieramos
    cupierais cupieran cupiese cupieses cupiesemos cupieseis cupiesen cabed cabiendo cabido`,
  ],
  [
    2,
    `valer valgo vales vale valemos valeis valen valia valias valiamos valiais valian vali valiste
    valio valimos valisteis valieron valdre valdras valdra valdremos valdreis valdran valdria
    valdrias valdriamos valdriais valdrian valga valgas valgamos valgais valgan valiera valieras
    valieramos valierais valieran valiese valieses valiesemos valieseis valiesen valed valiendo
    valido valida validos validas`,
  ],
];

/** Verbos compuestos de un irregular: prefijo y, detrás, su tramo (0 o nada = no sale como objetivo). */
export const COMPUESTOS: Readonly<Record<string, string>> = {
  poner: 'com2 su2 pro2 ex2 dis2 im2 o3 re3 ante3 pos3 super3 inter3 presu3 sobre3 yuxta0 trans0 contra0 descom0 predis0 indis0 recom3',
  tener: 'ob2 man2 con2 de2 sos2 re2 entre2 abs3 a0',
  venir: 'con2 pre2 inter2 pro3 de3 sobre3 a0 contra0 re0',
  hacer: 'des2 re2 satisf*2 contra0',
  traer: 'a2 dis2 con2 ex2 sus3 abs3 re3 de0',
  decir: 'pre2 ben3 mal3 des3 contra0',
  ver: 'pre2 entre3 re0',
  salir: 'sobre2',
  caer: 're2 de2',
  valer: 'equi3 pre0',
  oir: 'des0 entre0',
};

/** Formas irregulares sueltas de verbos que, por lo demás, se conjugan por código. */
export const SUELTAS = `
  anduve anduviste anduvo anduvimos anduvisteis anduvieron anduviera anduvieras anduvieramos
  anduvierais anduvieran anduviese anduvieses anduviesemos anduvieseis anduviesen
  huelo hueles huele huelen huela huelas huelan
  yerro yerras yerra yerran yerre yerres yerren
  bendecido bendecida bendecidos bendecidas maldecido maldecida maldecidos maldecidas bendice maldice
  predice contradice desdice prediciendo
  asgo asga asgas asgan yazco yazca yazgo yazga plazco plazca roigo roiga
  irgo irgue yergo yergue yergues yerguen irguio irguieron irguiendo
  podrido podrida podridos podridas pudre pudren pudro pudra asir
  dame dime dile dilo dale dalo dala dalos dalas dales danos hazlo hazme hazte ponte ponlo ponme
  tenlo tenme vete venme
`;
