/**
 * Vanlige ord og navn på mennesker som ligner på navnet til et stoff eller en vare i laben, men betyr noe annet: «etter», «lærer», «kanin».
 * Oppslaget leser dem ikke som en skrivefeil, en bøyd form eller en formel. Ordene er plukket fra en frekvensliste over norsk der
 * oppslaget ellers ville ha gitt et stoff. Her står også stoffer laben ikke skal ha, og noen den ikke har, som kitin.
 * Står ordet i stofflista akkurat slik det er skrevet, gjelder stofflista.
 */
export const ORDLISTE: ReadonlySet<string> = new Set([
  ...`
ac ala alkoholiker am amfetamin ap ar argentina argos aron as ashton at au ba balkong balkongen bann barnum batter be bekk belønning belønningen benken benson benzofenon bestakk bestikke bestukket bi binder bindes bitter
blakk blanche blanke bleik blek bleke blende blikkene blikket blink blodsuger blokk blyg blør blåmerker borch bord bore borer boret borg bort brad brady bram brand brandt brekk brenda bringe broch brodd broder brody bror
brunfarge brytes brøt bråkmaker bukk buret buster butler byråd bytter bære bør bånn båre ca cafe cal call cannabis capri carl carrie carson carsten carver cc cd cellegift chandler chanel chile chip chloe chopin cm co
colin cooper crane cruz cs cullen cyanid dean def definer definerer dekke dekkene dekker dekket delfin demo dropp drøss dråpe dusj dynamitt dåp ecstasy eddie egge eggløsning einstein elever eller elver engler ennå enten
enter er erter ester esther ethan ethel etter eu fakta fame fant faren farta fentanyl ferris fikser fikset fischer fisker flaks flate floke flott flotte flukt flyte flørte fløt fløtt fløyte fløyter flåte flåten flått
formalitet formel fote friere følte ga ganger gas gass gjess gjære glans golden graven graver graves gravstein gresk gross grønne grønnsaker gule gård halvannen halvannet hamre hann har hard hare harer harp hart harv
hasj hatt have havne havregrøt he heisen heksa heksene hekser helsen henning hepatitt heroin hf hi hmtd ho hockey hær håndskrift håndverker håndvåpen in ingefærøl ir irer iris især jacks jamen joda jody jorde jordet
jordnær jukse jøde jøden jødene jøder kabel kaka kald kalde kaldt kali kalke kall kalt kalte kalv kamel kanal kane kanin kanon kapper karantene kari karl karsten karvon ki kinn kino kinoen kitin kjekk kjekt kjær
kjøttstykke klar klone klore klorer kløne klør kløver knel knepp knips knull knøl ko-ko kobler kokain koke koker kokes kokosnøtt kolonne komfort komponist kone konkret konkrete kontoen kopier kopler koppen kreml kroma
kron kronet kropper krus kråke kule kuler kulturell kurve kutt kvakksalver kvart kvinne kvitt kølla kåre la lader lager lageret lakei laken lakk langer laser laste later lecter leder leer leger leide leie leier leir
leiren leirer leiter leker lekre leser leste lester leter letter leve leven levere leverer levert li liam lian lien lima limer limonade lina linc line linen ling linn lins lire liste locke loke lokk lopez loppe losse
lover lovte lsd luft lukt luktesans lunch lurt luther lynch lys lysene lyste lyver lærd lære lærer lært løfte løpene løper løpet løse løsne løst løver løyve låner lånte låse låser låst låste låte låter magnet magnetisk
malin mandela manet mangel mangler manuel marihuana markør match matche matcher maur mdma megan melanie meld melke mentor merkur meslinger metamfetamin meter metode miljø minimum mint miranda mo monsteret monstre
monstrene monte morfar morfin mormor morten mottar munnspill munter murer murph muttern mygg mynte mønster mønsteret mønstre måling målingene målinger måne napalm nation natt ne neger nellie nervegass netter nevøen ni
nikke nitroglycerin nitroglyserin nivå no north norwegian notat notater note noter novichok nytter nøler of olsen omgå orden os overens pa padre papi pappa paradiset pare pbs pentagon pepsin pete peter plante platon
plukk po poet poten potetsalat pott potte pp prima prime primo prøven prøvene puck punch pupper putter påsto påstå påstår påta påtatt ra raffinose ramme rb rdx re regan regne regner regnet reis renhet renne renner renset
rica ricin rise risk rist robin rock rocke rocker rommel rommene rommer rommet rompe ronnie rosen rosie ruiz ruste rustet rusty ruth ruthie rødme røk rømmer rømte salami salat salen salig salme salol salte salto salver
sander sands sandy sant sarin sc se sein semtex sennepsgass sensorene shot si sidestykke sikker sikle silje single sinke sinker sinn sjimpanse sjømann skann skape skinne skinner skole skolelærer skoler skrin skru skrur
skue skåler slag slager slaget slags slang slike slukker smalt smelt smule smurt smøre smører sniker snuse snusk snytt snømann snøt snålt sokker sola soman sonder sort south spider spike spinal spinn spirit spiser spott
sprut sprute spytte spytter spøker stagg stalin stall stand stark steen steik steine steinet sten stien stiftelse stikk stink stinn stjal strakk strekk strike strikke strål styre styrer styres styret styrken styrkene
støt støvel sukralose sult svart svarte svein sviker sylvia synk syren søkt sølt sønder søt søta søte søten søtt sådan sågar sånt ta tabun tatp tb te test teten the thea theo there thomas thor thorn three ti tina tine
tiner tinne titanic tjueårene tnt tolk tollen tomas tomatsaus tomt toni tore tornerose torres trang trans treer treg trek tren trene trer trev trey trinn trodd trond true trå tråd tynn tømt tørre tørste tåre ulla vakter
vane vanen vanne varmes varmtvann vasse vedd vend verd vind vink vinn vokse voksen vokser vokst vott vred våte vått walter walther watt wien wyatt zyklon ølen øst østen åndedrett ånden aaron
`.trim().split(/\s+/),
  'cola boks', 'titan ic',
]);
