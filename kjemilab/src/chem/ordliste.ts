/**
 * Vanlige ord og navn på mennesker som ligner på navnet til et stoff eller en vare i laben, men betyr noe annet: «etter», «lærer», «kanin».
 * Oppslaget leser dem ikke som en skrivefeil, en bøyd form eller en formel. Ordene er plukket fra en frekvensliste over norsk der
 * oppslaget ellers ville ha gitt et stoff. Her står også stoffer laben ikke skal ha, og noen den ikke har, som kitin.
 * Står ordet i stofflista akkurat slik det er skrevet, gjelder stofflista.
 */
export const ORDLISTE: ReadonlySet<string> = new Set([
  ...`
aaron ac ala kr selena syrin alkoholiker am amfetamin ap ar argentina argos aron as asheton ashton at au ba balkong balkongen bann barnum batter be bekk belønning belønningen benedikt benedikte benken benkene benson benzofenon bestakk
bestikke bestikker bestukket bi binder bindes bitter blakk blanche blanke bleik blek bleke blende blikkene blikket blink blodsuger blokk blyg blåmerker blør bora borch bord bore borer boret borg bort brad brady bram
brand brandt brekk brenda bringe broch brodd broder brody bror brunfarge brutter brytes bråkmaker brøt bukk buret buster butcher butler byråd bytter bånn båre bære bør ca cafe cal cale call candice cannabis capri carl
caroline carraway carrie carson carsten carver cc cd cellegift chale chandler chanel channel chaplin chile chip chloe chopin chopper cipher cm co colin cooper cq crane cruz cs cullen cyanid dean def definer definerer
dekanen dekke dekkene dekker dekket delfin delphine demo dropp dråpe drøss dusj dynamitt dåp ecstasy eddie egge egger eggløsning einstein elever eller elver engler ennå enten enter er erter ester esther ethan ethans
ethel etter eu fakta fame fant faren farta fentanyl ferris fikser fiksert fikset fischer fisker flaks flate floke flott flotte flukt flyte flåte flåten flått flørte fløt fløtt fløyte fløyter formalitet formel fote friere
fruktsalat følte ga ganger gas gass gjess gjære glans golden graffiti gravely graven graver graves gravstein gravsteinen gravsteiner gresk gross grønne grønnsak grønnsaker gule gulla gård halvannen halvannet hamre hann
har hara hard hare haren harer harp hart harv hasj hatt have havne havregrøt he heisen heisene heksa heksene heksenes heksens hekser hektene helsen henning hepatitt heroin hf hi hmtd ho hockey hockney håndskrift
håndverker håndvåpen hær hørselen in ingefærøl ir irer iris iskrem iste især iz jacks jamen joda jody jordboer jorde jorder jordet jordnær jukse jøde jøden jødene jøder kabel kaka kala kald kalde kaldt kali kalke kall
kalt kalte kalv kamel kanal kane kanin kanon kapper kapring kapringen karantene karavanen kardinal kardinalen kari karl karsten kartene karvon ki kinn kino kinoen kitin kjekk kjekt kjær kjøttstykke kk klar klone klore
klorer kløne klør kløver knel knepp knips knopper knull knøl ko-ko kobler kokain koke koken koker kokes kokosnøtt kolonne komfort komponist kone konkret konkrete kontoen kopier kopler koppen kreml kroma kron krones
kronet kropper krus kråke kule kuler kulturell kurder kurve kutt kvakksalver kvart kvinne kvinnene kvitt kåre kølla la lader lager lageret lakei laken lakk langer laser laste later leader lecter leder leer leger leide
leie leier leir leiren leirene leirer leiter leker lekre leser leste lester leter letter leve leven levere leverer levert li liam lian lien lima limer limonade lina linc line linen ling linken linn lins lire liste loch
lock locke loke lokk lopez loppe losse lover lovte lsd luft lukt luktesans lunch lurt luther lynch lys lysene lyste lyver låner lånte låse låser låst låste låte låter lærd lære lærer lært løfte løpene løper løpet løse
løsne løst løver løyve magnet magnetisk magneto malin maltese mandela manet mangel mangler manuel marihuana markør match matche matcher maur mdma megan melanie meld melke melker mentor merkur meslinger messina messinger
metamfetamin meter metode miljø minimum mint miranda missing mo monstere monsteret monstre monstrene monte morfar morfin mormor morten mottar munnspill munter murer murph muttern mygg mynte myntet måling målingene
målinger måne mønster mønsteret mønstre napalm nation natt ne neger nellie nervegass netter nevøen ni nikke nitroglycerin nitroglyserin nivå no north norwegian notat notater note noter notte novichok nytter nøler of
olsen omgå orden os overens pa padre painter palasset papi pappa paradiset parasitt parasitter pare pbs pentagon pepsin pete peter plante platon plommer plukk po poet poten potetsalat pott potte pp prima prime primo
profilen proppen prøven prøvene puck punch pupper putter påsto påstå påstår påta påtatt ra raffinose ramme rb rdx re regan regne regner regnet reis renhet renne renner renset rica ricin rise risk rist robin rock rocke
rocker rommel rommene rommer rommet rompe ronnie rosen rosie ruiz ruste ruster rustet rusty ruth ruthie rålekker rødme røk rømmer rømte salami salat salen salig salme salol salte salter salto salver sander sands sandy
sant sarin sc schwartz se sein semtex sennepsgass sensorene seventh shot si sidestykke sikker sikle silje silvers since single sinke sinker sinn sjimpanse sjømann sjømannen skann skape skinne skinnene skinner skjelle
skjeller skjelv skole skolelærer skoler skoleåret skrin skru skrur skue skåler slag slagene slager slaget slags slang slike slukker smalt smelt smule smurt smører sniker snuse snusk snytt snålt snømann snømannen snøt
sokker sola soman sonder sort south spider spike spinal spinn spirit spiser spott sprut sprute spytte spytter spøker stagg stalin stall stand starck stark stavelse stavelser steen steik steine steinet sten stien
stiftelse stikk stink stinn stjal strakk strekk strike strikke strikket strål styre styrende styrer styres styret styrken styrkene styrten støt støvel sukralose sult svart svarte svein sviker sylvia synk syren sådan
sågar sånt søkt sølt sønder søt søta søte søten søtt ta tabun tanner tatp tb te tenner test teten the thea then theo there thomas thor thorn three ti tina tine tiner tinne titanic titans tjueårene tnt tolk tollen tomas
tomatsaus tomt toni tore tornerose torres torstein trane trang trans tree treer treg trek tren trene trer trev trey trinn trodd trond true trå tråd tynger tynn tynne tynnere tåre tømt tørre tørste ulla vakter vane vanen
vanne vanner varmes varmtvann vasse vedd vend verd vind vindens vine vinglass vink vinn vinsj vinsjen vokse voksen vokser vokset vokst vott vred våte vått walcott walter walther wanna waters watt weather weinstein wien
win wyatt zander zoil zyklon åndedrett ånden ølen øst østen
`.trim().split(/\s+/),
  'cola boks', 'titan ic',
  // Ord fra kjemitimen som ikke er stoffer: «felling» er ikke Fehling, og elektroner er ikke elektroder
  ...`
analyse atom atomer atomet basisk binding bindinger bunnfall destillasjon elektrolytt elektrolytter elektron elektroner elektronet elektronene elektronpar energi felling fellinger fellingen fellingsreaksjon filtrering formler forbindelse forbindelser forbrenning
fordamping forsuring gassutvikling hydrolyse inndamping ioner isotop isotoper katalysator katalysatorer katode anode kation kationer anion anioner konsentrasjon korrosjon krystallisering ladning likevekt likevekter løselighet mol molar molekyl molekyler molekylet
nøytral nøytron nøytroner nøytralisering nøytralisasjon oksidasjon oksidasjonstall oppløsning orbital orbitaler partikkel partikler periodesystem periodesystemet polar proton protoner reaksjon reaksjoner reaktant reaktanter redoks reduksjon smeltepunkt kokepunkt sublimering
surhet syre-base titrering tetthet utfelling valens valenselektron valenselektroner viskositet volum
`.trim().split(/\s+/),
]);

/**
 * Ledd i sammensatte ord som ikke er stoffer: «bil» i «bilvoks» og «soldat» i «tinnsoldat». Står et slikt ledd der stoffnavnet skiller seg,
 * er ordet rett skrevet og betyr noe annet enn naboen: «brønnvann» er ikke bromvann.
 */
export const LEDD: readonly string[] = `
aften apotek avløp bad bade bakke balkong ball barn basseng beger bekk berg bil bille bjørk blad blikk blomst blomster bok bolig bord bot brann brev bris bro brød brønn buss bygg by bær båt
dag dam dame dekk dessert do dukke dusj dyr dør eik elv elve fabrikk farge fat fest fisk fjell fjøs flamme flaske flo flom flue fly fot frakk frukt fugl fuge furu fyr føtter får gate gjær glass golv gran gras gress grunn grønn gryte gulv gutt
hage hals hand hav hest hjem hjort hode hoved hud hund hus hval hylle hytte hår hånd høne høst innsjø is jakt jente jord jul kaffe kanin kart katt kikert kikkert kiste kjele kjøkken kjøle kjøtt klinikk klokke klær kne kniv kokk konge kopp korg krone kropp krus kull kunst kylling kåpe
lager lake lampe land lapp leire leker leppe lese liter lue luft lukt lus lys lær løv løve mage mais mann mark mat maur meieri midt mos motor munn munk mur mus mygg myr møbel møll måne nese natt nese nål næring ovn palme panne park penn pensel peis pil pinne pipe plen plante pleie polar pop post potte prest pute pære pål
ramme regn reise ren reke ring ris ro robot rogn rom rose rot rug rust ryggsekk rør sag sal sel seng sengetøy ski skinn skip skjorte skjul sko skog skole skrape skum sky slakter slott smelte smør snø sol soldat sommer sopp spade speil spill spray springvann stein stjerne stol strand stue støvel sump sverd svinn sykkel såpe sår
tak tann tare tavle tegne telt tett tjern tog topp torsk tre trapp tråd tun tur tønne tørke tøy ull ur vask vaske vei vegg vinter vindu vår våpen øre øye ånde
`.trim().split(/\s+/);
