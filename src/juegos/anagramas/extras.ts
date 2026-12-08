/**
 * Ampliación del diccionario de Anagramas: palabras y verbos que nunca salen como palabra
 * objetivo, pero que forman otra respuesta correcta con las letras de alguna que sí sale
 * (INGRATO con las de GRANITO, REFINAR con las de ENFRIAR…).
 *
 * Este archivo lo escribe `herramientas/ampliar-diccionario.js` a partir de listas de
 * vocabulario redactadas para Neura (CC0, como el resto del diccionario): de todas ellas se
 * queda solo con las entradas que añaden al menos una respuesta válida a alguna palabra
 * objetivo, para no cargar con vocabulario que el juego no puede llegar a necesitar.
 */

/** Sustantivos, adjetivos y palabras invariables (con su ortografía). */
export const OTRAS_EXTRA = `
acanto acierto adarme agrario ahíto alado aldeano alerce almidón alteración ambarino ameno
andrajo anticuerpo apagón aparejo aplomo aposento apretón arboleda argón arisco arista arriate
arsénico artefacto arzón ascensión asturiano atento atracón atrio avicultor balancín balcánico
baldío barbería bario barraca barroco batracio becerro beodo besito bicolor biela bienal bólido
bolillo boreal brasero bravío cabaret cabrero calcáreo calcio canicie cansino cántabro cantaor
cantero cañizo capilar capota carnet cárnico carpo caserío casquillo catarí cátodo causal caviar
cavilación cavilante cazabe cebador cegato celador censor centavo ceramista cerio cestero
cetrino chalán chamán cicerone cigoto cimero cineasta cirro citación cliché codera coerción
cojera comadre comino comunal condesa cónico contera copal copra coriáceo corintio córneo córner
coseno cotarro cotilla craneal cretino crío cuarzo cuneta curable curador curro decenal delación
denario dentera derivación dinástico dominación dominical dominicano editor electivo empacho
equino erecto errante errata escarpa eslora esperma espeto espinoso espuerta estonio estrado
estreno etilo farolero fauno freidora fresón gaitero garito gástrico gerente germano gestor
góndola gótico granado grasiento grupal guasón hepático hornada icono ígneo inconcluso inerte
infuso ingrato inorgánico insomne iracundo jordano lácteo lanar lancero largor larva latoso
laudable lelo lerdo letrado liceo linfa liquen lirismo llanero logo loto lúdico lumbar malecón
manubrio maraca mastín maternal matrona melaza mellado mentor mercadeo mesero metáfora mezcal
milano mirón mísero mocasín monada mondo montaraz montículo morapio morisco mozárabe narigudo
náutico nitrógeno níveo nopal novillo ocarina ocular omaní onagro oráculo orondo ostrero otero
pandero parasol paredón parisino parné partera pascual paseo patilla pediatra pelotera peplo
percal percusión perjuicio perlado perol pétreo pezón pichón piolet pipeta piraña pitorreo
plantón platea pleura polonés pomar porcino portón porvenir posma potrero pozal precinto predio
prefacio prefecto prelado presea pretil pretor prión puerco quinina rabona rapero rapto rasero
rastrero ratería ratio reactivo reactor rebozo recesión redoma reflector regalía regencia
relator remisión remoción repente represa repulsa retaco retama retardo retención reverso
rigodón rivera rodera romaní románico rompiente roncha roscón rotonda sacudidor saltarín
salterio salvia sarcoma saúco secador sedería sedero semita senador señero sexista sinecura
sinónimo solario sorgo suevo tabicón tabuco taiga tamo tanteo tapicero tarot tasador teína
tendal tendero tenencia termita terrado tesela tétrico tiradera tiraje tocador tocón tofe
toledano tomillar toreo tornero torreón tragón tranca trapero trasero trasgo trémolo trenca
tricot trienal triple trivio tromba tropo tuareg tuición turífero ulano unción untuoso urbanismo
uro vacilón valedor vándalo velador vengador verdeo verdor verraco verrón vinilo viperino virgo
vitela vitola vítreo vocero volatín voltio zalema zulo
`;

/** Infinitivos que se conjugan por código (con `:ie`, `:ue` o `:i` si cambian la raíz). */
export const VERBOS_EXTRA = `
abastar abobar abominar abortar abrogar abroncar acerar acidular aclocar acodar acolchar
acolitar acometer acopiar acorazar acordonar acrecentar:ie acrecer adamar adentrar adherir:ie
adicionar adjurar adobar adormecer afanar afear aferrar aflorar aforar agarrotar agenciar
agitanar agolpar agonizar agraciar agredir agriar agrietar aguzar ahilar ahitar airar albardar
albear alborear alertar alforzar aliar alicatar aligar aligerar alijar alindar alistar allegar
almenar alocar altercar alucinar alunar amadrinar amanecer amelar amenguar amerar amerizar
aminorar amolar:ue amoldar amorcar amotinar amurar ancorar andamiar anegar angustiar anisar
anonadar ansiar anticuar apalabrar apandar apear aperlar apiñar apocar apoderar aposentar
apresar aprontar arbolar arbolecer arcaizar arenar arengar argentar argüir armonizar arpar
arponear arrebolar arreciar arrecir arremeter arrendar:ie arriar arribar arrinconar arrizar
arrobar arrocinar arrollar arromanzar arrumar arrumbar artesonar articular ascender:ie
asentir:ie aserrar:ie asilar asir asnear asordar asosegar:ie aspar astillar atañer atarugar
atesar atestar atiesar atildar atiplar atisbar atoar atollar atorar atracar atrampar atrancar
atronar:ue atropar atufar atusar aupar avenar aventar:ie avinagrar avispar avistar azucarar
baldar balear bancar bandear barbear barloar barrear barritar batanar birlar bisar biselar
blandir bobear bocear bochar bolear borrajear botear bracear brear bregar brizar brumar
brutalizar cablear cabrear cacear cachar calcinar caldear calumniar camelar camorrear canear
capotear carbonar cardar carenar cariar carmenar carnear carretear cartear castrar catear cecear
cementar cerciorar cerner:ie cernir:ie certificar chafar chancar chochear chutar cincelar
circundar clamorear cloquear cocear colear colegiar colegir:i colimar colorar coludir comadrear
comedir:i comisar comparecer compeler concitar condecorar conferir:ie confitar congeniar
conminar contender:ie copear cornear corroer costear crepitar cribar crispar cuartear cuñar
currar deificar delirar demarcar denigrar dentar:ie departir depilar depredar desacertar:ie
desairar desalar desarmar desarrugar desbocar descarnar descentrar descornar:ue descorrer
descotar desdorar desliar desmelar desmotar desnatar despeñar despezar destellar destetar
desusar desvirar detonar devanar dimanar dinamizar diputar disecar disentir:ie disociar disonar
distar distender:ie dragar driblar drogar dubitar embriagar empalar emparentar encerar enervar
engarzar engreír:i enlatar enmohecer enrejar entintar entoldar entrampar entreabrir escamar
escandir escindir escorar esmaltar esnifar espaciar espetar espiritar esponjar estacar estatuir
estibar estilar estofar estriar estucar eternizar fabular filar folgar:ue fondear forestar
formatear fornicar frasear fruir gafar gallear gandulear gestar gibar gloriar gormar gradar
gramar granar grapar gratinar grillar grisar guindar horadar horrar hozar imperar impostar
incoar incordiar increpar inculpar incumplir inervar inmutar inocular insolar intrincar
investir:i irrogar jalear jamar jaranear jaspear jorobar lacerar lancear laxar lazar libar
libertar licitar liderar lotear machar maderar madrear malcriar malear malparir manguear manir
mantear mantecar mapear maridar marinar marrar matear medicinar medrar melar:ie mellar mercar
mesar mesurar miar miniar minorar misionar mocar modelar mondar monear montear mordicar moretear
morrear motear motejar murar mutar necear negrear nominar normar noticiar novar noviar obliterar
obstar obturar ocluir ofrendar ojalar olear oliscar opositar optimar orear orlar ortigar
ostentar otear ovalar ovillar ovular paginar papear pardear parear parlotear partear pautar
pechar pedantear pencar perchar peritar permear perorar petar petardear picanear pilotear
pintear pinzar piratear piular pivotar placar placear plagiar plantear plañir platear pleitear
plisar plomar pontear portear posicionar postdatar postear precaver preceder preconizar prendar
presentir:ie primar propasar pulsear punir puntear quintar rabear ralear ralentizar rallar
ramonear ratear readaptar rearmar rebatir recatar reclinar recocer:ue recolar:ue reconducir
recontar:ue recrecer recriar recuadrar recudir recusar redargüir redecorar reeditar refinar
reflotar refluir refocilar refregar:ie refrenar regentar regimentar:ie reglar rehilar reinsertar
relanzar religar remandar remarcar remecer remedir:i remesar remeter remozar remudar renegociar
rentar repatriar repicar repintar repisar replegar:ie reportar repostar reputar rescindir
resinar resituar resobar resoplar restallar resurgir resurtir retallar retardar retentar:ie
retomar retoñar retrepar retrucar revejecer revender rezagar rezumar rielar roblar rolar
romanear romanizar ronzar rular rutilar santiguar seccionar semejar seriar sincopar sobajar
sobarcar solazar soterrar:ie supurar tabicar tabular talonear tarar tarascar tascar tersar tesar
testear timbrar tipear tironear tirotear tonificar tontear topetar tornear torrar tramontar
trancar transar trapacear trasegar:ie traslapar traspalar trastear trepanar trepidar tricotar
trincar tripular trizar trocear trompear trompicar tronzar trovar trufar tundir tupir tutear
uncir ventear visionar vosear zapar zapear
`;
