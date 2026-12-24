/** Setninger elever, lærere og kjemistudenter kan finne på å skrive, og hva skrivefeltet skal gjøre med dem. */
import { describe, expect, it } from 'vitest';
import type { Action } from '../src/lab/types.ts';
import { finnObjekt, iSetning } from '../src/ui/finn.ts';
import { lagForslag, startforslag, tolkMedForslag } from '../src/ui/forslag.ts';
import { flasker } from '../src/ui/kommandoplan.ts';
import { tolkKommando } from '../src/ui/kommandotolk.ts';
import { benk, kort } from './ui-fraser-hjelp.ts';

// Venstre side skrives på benken fra START: kobbersulfat i beger 1, en tom kolbe og et tomt beger.
// Høyre side er handlingene, i den rekkefølgen de utføres.
const FASIT = `
hell 20ml HCl i begeret => HCl 20mL 1M→beger1
hell 20 ml saltsyre oppi begeret => HCl 20mL 1M→beger1
ta 2 g natron => flaske: NaHCO3 2g
bland eddik og bakepulver => eddik 50mL→beger2 + bakepulver 2g→beger2 + rør beger2
bland eddik og natron i begeret => eddik 50mL→beger1 + NaHCO3 2g→beger1 + rør beger1
varm opp => fram varmeplate + beger1 i varmeplate1 + varmeplate1.varme=200
varm opp begeret => fram varmeplate + beger1 i varmeplate1 + varmeplate1.varme=200
kok vannet => fram varmeplate + beger1 i varmeplate1 + varmeplate1.varme=300
varm begeret til 60 grader => fram varmeplate + beger1 i varmeplate1 + varmeplate1.varme=190 + vent {"t":"temp","obj":"beger1","op":">","C":60} + varmeplate1.varme=65
kjøl ned begeret => fram glasskar + H2O 700mL 5°C→glasskar1 + H2O 300g 0°C→glasskar1 + beger1 i glasskar1
mål ph => fram phelektrode + phelektrode1 i beger1 + vent 8 + les-av phelektrode1
mål pH i begeret => fram phelektrode + phelektrode1 i beger1 + vent 8 + les-av phelektrode1
hva er ph => velg beger1: pH i CuSO₄ er 4,5.
mål temperaturen => fram termometer + termometer1 i beger1 + vent 8 + les-av termometer1
hvor varmt er det i begeret => velg beger1: Temperaturen i CuSO₄ er 20 °C.
vei begeret => fram vekt + beger1 i vekt1 + vent 3 + les-av vekt1
mål ledningsevne => fram konduktivitetsmaler + konduktivitetsmaler1 i beger1 + vent 8 + les-av konduktivitetsmaler1
3 dråper bromtymolblått => flaske: bromtymolblatt 3dr
tre dråper BTB i begeret => bromtymolblatt 3dr→beger1
0.5 mol/l lut 100 ml => flaske: NaOH 100mL 0.5M
løs 5 g koksalt i 200 mL vann => H2O 200mL→kolbe1 + NaCl 5g→kolbe1 + rør kolbe1
løs opp 5 g salt i 200 ml vann => H2O 200mL→kolbe1 + NaCl 5g→kolbe1 + rør kolbe1
kobbertråd i sølvnitrat => AgNO3 50mL 0.1M→beger2 + Cu 2g→beger2
koble batteriet til elektrodene => fram batteri + fram elektrode strimmel C + fram elektrode strimmel C + ledning batteri1.pluss–elektrode1.klemme + ledning batteri1.minus–elektrode2.klemme
koble batteriet til lyspæra => fram batteri + fram lyspaere + ledning batteri1.pluss–lyspaere1.pluss + ledning batteri1.minus–lyspaere1.minus
100 ml destillert vann => flaske: H2O 100mL
50 mL solbærsyltetøy => flaske: syltetoy 50mL
100 ml varmt vann => flaske: H2O 100mL 60°C
kaldt vann 100 ml => flaske: H2O 100mL 5°C
en teskje salt => flaske: NaCl 6g
2 ts sukker => flaske: sakkarose 8.7g
litt natron i begeret => NaHCO3 0.5g→beger1
natron => flaske: NaHCO3 2g
saltsyre => flaske: HCl 50mL 1M
HCl => flaske: HCl 50mL 1M
0,1M HCl => flaske: HCl 50mL 0.1M
25 mL NaOH(aq) 0,1M => flaske: NaOH 25mL 0.1M
natriumhydroksid 1M 50ml => flaske: NaOH 50mL 1M
10ml H2SO4 konsentrert => flaske: H2SO4 10mL 18M
kons. svovelsyre 5 ml => flaske: H2SO4 5mL 18M
5 ml iseddik => flaske: etansyre 5mL
etansyre 0,1 mol/L 25 ml => flaske: etansyre 25mL 0.1M
1 g NaHCO3 => flaske: NaHCO3 1g
natriumhydrogenkarbonat 3 g => flaske: NaHCO3 3g
kobber(II)sulfat 5 g => flaske: CuSO4_5H2O 5g
kobber 2 sulfat 5 g => flaske: CuSO4_5H2O 5g
2 g CuSO4·5H2O => flaske: CuSO4_5H2O 2g
2 g blåstein => flaske: CuSO4_5H2O 2g
hydrogenperoksid 30 % 10 ml => flaske: H2O2 10mL 30%
30% H2O2 10 ml => flaske: H2O2 10mL 30%
10 mL propan-2-ol => flaske: propan-2-ol 10mL
en magnesiumbit => flaske: Mg 0.0313g
3 cm magnesiumbånd => flaske: Mg 0.0313g
en spiker => fram elektrode spiker
2 sinkbiter => flaske: Zn 0.428g
jernspon 5 g => flaske: Fe 5g
stålull => flaske: Fe 2g
sodium hydroxide 1 M 50 ml => flaske: NaOH 50mL 1M
50 ml hydrochloric acid => flaske: HCl 50mL 1M
silver nitrate 0.1 M 10 ml => flaske: AgNO3 10mL 0.1M
baking soda 2 g => flaske: NaHCO3 2g
vinegar 50 ml => flaske: eddik 50mL
magnesium ribbon 3 cm => flaske: Mg 0.0313g
saltsyr 20 ml => flaske: HCl 20mL 1M
natriumklorit 5 g => flaske: NaCl 5g
kobbersulfatt 5 g => flaske: CuSO4_5H2O 5g
fenoftalein 3 dråper => flaske: fenolftalein 3dr
bromtymolblåt 3 dr => flaske: bromtymolblatt 3dr
magnesum 1 g => flaske: Mg 1g
sølvnitrat i saltvann => fysiologisk_saltvann 50mL→kolbe1 + AgNO3 50mL 0.1M→kolbe1
natrium i vann => H2O 100mL→kolbe1 + Na 0.1g→kolbe1
sink i saltsyre => HCl 50mL 1M→beger2 + Zn 2g→beger2
HCl + NaOH => HCl 50mL 1M→kolbe1 + NaOH 50mL 1M→kolbe1 + rør kolbe1
AgNO3 + NaCl => AgNO3 50mL 0.1M→kolbe1 + NaCl 50mL 0.1M→kolbe1 + rør kolbe1
NaCl og AgNO3 => flaske: NaCl 50mL 0.1M + AgNO3 50mL 0.1M
2 g natron i 50 ml eddik => eddik 50mL→beger2 + NaHCO3 2g→beger2
begerglass => fram begerglass
et beger => fram begerglass
stort beger => fram begerglass 1000
lite beger => fram begerglass 50
250ml beger => fram begerglass 250
beger 250 ml => fram begerglass 250
begerglas => fram begerglass
to begerglass => fram begerglass + fram begerglass
erlenmeyer => fram erlenmeyerkolbe
erlemeyerkolbe => fram erlenmeyerkolbe
e-kolbe => fram erlenmeyerkolbe
reagensrør => fram reagensror
reagensglass => fram reagensror
3 reagensrør => fram reagensror + fram reagensror + fram reagensror
bunsenbrenner => fram bunsenbrenner
bunsenbrener => fram bunsenbrenner
gassbrenner => fram bunsenbrenner
vekt => fram vekt
termometer => fram termometer
ph-meter => fram phmeter
ph meter => fram phmeter
ph måler => fram phmeter
byrette => fram byrette
pipette => fram pipette
fyrstikk => fram fyrstikk
strømforsyning => fram stromforsyning
batteri 9V => fram batteri 9
9 V batteri => fram batteri 9
100 ohm motstand => fram motstand 100
motstand 220 ohm => fram motstand 220
lyspære => fram lyspaere
rød lysdiode => fram led rød
kobberelektrode => fram elektrode strimmel Cu
sinkelektrode => fram elektrode strimmel Zn
to karbonelektroder => fram elektrode strimmel C + fram elektrode strimmel C
kobberplate => fram elektrode plate Cu
saltbro => fram saltbro
vannbad => fram glasskar + H2O 1000mL 60°C→glasskar1
isbad => fram glasskar + H2O 700mL 5°C→glasskar1 + H2O 300g 0°C→glasskar1
beaker => fram begerglass
test tube => fram reagensror
bunsen burner => fram bunsenbrenner
et beger med 100 ml vann => fram begerglass + H2O 100mL→beger3
beger med saltsyre => fram begerglass + HCl 50mL 1M→beger3
250 ml beger med 100 ml 0,1 M HCl => fram begerglass 250 + HCl 100mL 0.1M→beger3
reagensrør med 5 ml kobbersulfat => fram reagensror + CuSO4_5H2O 5mL 0.1M→ror1
ta fram et beger og hell i 100 ml vann => fram begerglass + H2O 100mL→beger3
ta fram 50 ml 1 M saltsyre => flaske: HCl 50mL 1M
hent natron => flaske: NaHCO3 2g
fyll begeret med vann => H2O 55mL→beger1
fyll byretta med 0,1 M NaOH => fram byrette + NaOH 50mL 0.1M→byrette1
fyll byretta => fram byrette + NaOH 50mL 0.1M→byrette1
fyll på 50 ml vann => H2O 50mL→beger1
fortynn med 50 ml vann => H2O 50mL→beger1 + rør beger1
fortynn begeret med vann => H2O 120mL→beger1 + rør beger1
tilsett vann => H2O 50mL→beger1
tilsett mer natron => NaHCO3 2g→beger1
tenn brenneren => fram bunsenbrenner + tenn brenner1
tenn på brenneren => fram bunsenbrenner + tenn brenner1
skru på brenneren => fram bunsenbrenner + tenn brenner1
rør => rør beger1
rør om => rør beger1
rør godt => rør beger1
rør i begeret => rør beger1
bland => rør beger1
filtrer => fram trakt + trakt1 i kolbe1 + filtrer beger1→trakt1
filtrer begeret => fram trakt + trakt1 i kolbe1 + filtrer beger1→trakt1
tøm begeret => tøm beger1
vask opp => tøm beger1
hell ut begeret => tøm beger1
hell i vasken => tøm beger1
fjern alt => styring nullstill
rydd => styring nullstill
rydd opp => styring nullstill
rydd benken => styring nullstill
start på nytt => styring nullstill
hell alt i kolben => hell beger1→kolbe1
hell begeret i kolben => hell beger1→kolbe1
hell halvparten av begeret i kolben => hell beger1→kolbe1 60mL
hell 10 ml fra beger 1 til kolben => hell beger1→kolbe1 10mL
flytt 10 ml fra begeret til kolben => hell beger1→kolbe1 10mL
overfør begeret til kolben => hell beger1→kolbe1
pipetter 10 ml fra begeret til kolben => pipetter beger1→kolbe1 10mL
sett begeret på trefoten => fram trefot + beger1 i trefot1
sett begeret på varmeplata => fram varmeplate + beger1 i varmeplate1
sett brenneren under begeret => fram bunsenbrenner + fram trefot + beger1 i trefot1.topp + brenner1 i trefot1.under
sett elektroder i begeret => fram elektrode strimmel C + fram elektrode strimmel C + elektrode1 i beger1 + elektrode2 i beger1
kobberelektrode i begeret => fram elektrode strimmel Cu + elektrode1 i beger1
to karbonstaver i begeret => fram elektrode C + fram elektrode C + elektrode1 i beger1 + elektrode2 i beger1
sett propp i kolben => fram gummipropp + gummipropp1 i kolbe1
legg magnesium i saltsyre => HCl 50mL 1M→beger2 + Mg 2g→beger2
slå på strømmen => fram stromforsyning + stromforsyning1.pa=true
skru på strømmen => fram stromforsyning + stromforsyning1.pa=true
slå på strømforsyningen => fram stromforsyning + stromforsyning1.pa=true
sett spenningen til 6 V => fram stromforsyning + stromforsyning1.U=6
skru opp varmen => fram varmeplate + varmeplate1.varme=70
sett varmeplata på 80 grader => fram varmeplate + varmeplate1.varme=80
koble pluss på batteriet til lyspæra => fram batteri + fram lyspaere + ledning batteri1.pluss–lyspaere1
koble multimeteret til batteriet => fram multimeter + fram batteri + ledning multimeter1.pluss–batteri1.pluss + ledning multimeter1.minus–batteri1.minus
mål spenningen => fram multimeter + multimeter1.modus=V
elektrolyse => åpne handbok elektrolyse-vann
elektrolyse av vann => åpne handbok elektrolyse-vann
flammetest => fram flammetrad + fram bunsenbrenner + test beger1 med flammetrad1 (væske) + tenn brenner1 + test brenner1 med flammetrad1 (flamme)
elefanttannkrem => åpne handbok elefanttannkrem
fotosyntese => åpne handbok fotosyntese-vannplante
sitronbatteri => åpne handbok sitronbatteri
periodesystem => åpne oppslag periode
løselighetstabell => åpne oppslag losing
vis graf => åpne journal graf
journal => åpne journal
håndbok => åpne handbok
hva skjer => velg beger1: Se under «Hva skjer?».
hva er i begeret => velg beger1: CuSO₄: 120 mL, 20 °C, pH 4,5.
se på begeret => velg beger1
pause => styring pause
stopp => styring pause
fortsett => styring start
fortere => styring fortere
saktere => styring saktere
hjelp => styring hjelp
hva kan jeg gjøre => styring hjelp
angre => styring angre
test gassen => fram fyrstikk + tenn fyrstikk1 + test beger1 med fyrstikk1 (munning)
lakmuspapir i begeret => fram lakmuspapir + test beger1 med lakmuspapir1 (væske)
dypp ph-papir i begeret => fram phpapir + test beger1 med phpapir1 (væske)
hold en brennende flis over begeret => fram treflis + tenn treflis1 + test beger1 med treflis1 (munning)
knallgassprøve => fram fyrstikk + tenn fyrstikk1 + test beger1 med fyrstikk1 (munning)
mørkt => styring mørkt
slå på lyset => styring lys
avkjøl => fram glasskar + H2O 700mL 5°C→glasskar1 + H2O 300g 0°C→glasskar1 + beger1 i glasskar1
damp inn => fram varmeplate + beger1 i varmeplate1 + varmeplate1.varme=300
kok bort vannet => fram varmeplate + beger1 i varmeplate1 + varmeplate1.varme=300
kvikksølv => flaske: Hg 50mL
bensin 10 ml => flaske: bensin 10mL
oksygen => flaske: O2 50mL
100 ml karbondioksid => flaske: CO2 100mL
hydrogengass => flaske: H2 50mL
10 g is => flaske: H2O 10g 0°C
isbiter => flaske: H2O 45g 0°C
melk => flaske: melk 50mL
cola => flaske: cola 50mL
rødkål => flaske: rodkal 5g
100 ml rødkålsaft => flaske: rodkalsaft 100mL
sitronsaft 10 ml => flaske: sitronsaft 10mL
oppvaskmiddel => flaske: oppvaskmiddel 50mL
gjær => flaske: gjaer 2g
sinkplate i kobbersulfat => fram elektrode plate Zn + elektrode1 i beger1
spiker i kobbersulfat => fram elektrode spiker + elektrode1 i beger1
jernspiker i kobbersulfat => fram elektrode spiker + elektrode1 i beger1
magnesiumbånd i saltsyre => HCl 50mL 1M→beger2 + Mg 0.0313g→beger2
kalkstein i eddik => eddik 50mL→beger2 + CaCO3 2g→beger2
mål absorbansen i begeret => fram spektrofotometer + fram kyvette + pipetter beger1→kyvette1 3mL + kyvette1 i spektrofotometer1
vannbad med 60 graders vann => fram glasskar + H2O 50mL 60°C→glasskar1
sett kolben i isbad => fram glasskar + H2O 700mL 5°C→glasskar1 + H2O 300g 0°C→glasskar1 + kolbe1 i glasskar1
eddik og natron => flaske: eddik 50mL + NaHCO3 2g
eddik + natron => eddik 50mL→beger2 + NaHCO3 2g→beger2 + rør beger2
natron i eddik => eddik 50mL→beger2 + NaHCO3 2g→beger2
natron med eddik => eddik 50mL→beger2 + NaHCO3 2g→beger2
hva skjer hvis jeg blander eddik og natron => eddik 50mL→beger2 + NaHCO3 2g→beger2 + rør beger2
hva skjer når jeg blander saltsyre og natriumhydroksid => HCl 50mL 1M→kolbe1 + NaOH 50mL 1M→kolbe1 + rør kolbe1
kan du blande saltsyre og lut? => HCl 50mL 1M→kolbe1 + NaOH 50mL 1M→kolbe1 + rør kolbe1
jeg vil ha 50 ml saltsyre => flaske: HCl 50mL 1M
gi meg en vekt => fram vekt
kan jeg få et beger => fram begerglass
jeg trenger 3 reagensrør og en brenner => fram reagensror + fram reagensror + fram reagensror + fram bunsenbrenner
20 dråper eddik i beger 2 => eddik 20dr→beger2
hell 5 dråper fenolftalein i kolben => fenolftalein 5dr→kolbe1
10ml NaOH i beger2 => NaOH 10mL 1M→beger2
10 ml 1M naoh i lille beger => NaOH 10mL 1M→beger2
hell 20 mL CuSO4 i kolben => hell beger1→kolbe1 20mL
hell over i kolben => hell beger1→kolbe1
0,1 molar saltsyre 50 ml => flaske: HCl 50mL 0.1M
50 ml saltsyre 0.1M => flaske: HCl 50mL 0.1M
saltsyre 0,1 M 50 ml i begeret => HCl 50mL 0.1M→beger1
50 milliliter saltsyre => flaske: HCl 50mL 1M
en desiliter vann => flaske: H2O 100mL
1 dl vann => flaske: H2O 100mL
2 dl eddik => flaske: eddik 200mL
0,5 l vann => flaske: H2O 500mL
halv liter vann => flaske: H2O 500mL
et glass vann => fram begerglass + H2O 200mL→beger3
en klype salt => flaske: NaCl 0.42g
en spiseskje sukker i begeret => sakkarose 13g→beger1
to spiseskjeer natron => flaske: NaHCO3 30g
smuldre en bit kritt i eddik => eddik 50mL→beger2 + CaCO3 2g→beger2
eggeskall i eddik => eddik 50mL→beger2 + CaCO3 2g→beger2
egg i eddik => eddik 50mL→beger2 + egg 60g→beger2
aluminiumsfolie i saltsyre => HCl 50mL 1M→beger2 + Al 2g→beger2
aluminiumsfolie i lut => NaOH 50mL 1M→beger2 + Al 2g→beger2
kobbermynt i salpetersyre => HNO3 50mL 1M→beger2 + Cu 2.24g→beger2
jernull i kobbersulfat => Fe 2g→beger1
sølvnitrat og natriumklorid => flaske: AgNO3 50mL 0.1M + NaCl 50mL 0.1M
blynitrat og kaliumjodid => flaske: Pb(NO3)2 50mL 0.1M + KI 50mL 0.1M
bariumklorid + natriumsulfat => BaCl2_2H2O 50mL 0.1M→kolbe1 + Na2SO4 50mL 0.1M→kolbe1 + rør kolbe1
fe2(so4)3 2 g => flaske: Fe2(SO4)3 2g
fecl3 0.1 m 20 ml => flaske: FeCl3 20mL 0.1M
kmno4 0,02 M 25 ml => flaske: KMnO4 25mL 0.02M
KMnO4 => flaske: KMnO4 50mL 0.1M
kaliumpermanganat => flaske: KMnO4 50mL 0.1M
jodvann => flaske: jodlosning 50mL
klorvann => flaske: Cl2 50mL 0.05M
bromvann 5 ml => flaske: Br2 5mL 0.1M
kalkvann => flaske: kalkvann 50mL
blås i kalkvann => kalkvann 50mL→kolbe1 + CO2 100mL→kolbe1
co2 i kalkvann => kalkvann 50mL→kolbe1 + CO2 50mL→kolbe1
ammoniumklorid i vann => H2O 100mL→kolbe1 + NH4Cl 2g→kolbe1
kalsiumklorid i vann => H2O 100mL→kolbe1 + CaCl2 2g→kolbe1
oppløs 10 g NaOH i 100 ml vann => H2O 100mL→kolbe1 + NaOH 10g→kolbe1 + rør kolbe1
løs opp 5,85 g NaCl til 100 mL => H2O 100mL→beger2 + NaCl 5.85g→beger2 + rør beger2
lag 100 ml 0,1 M NaCl => flaske: NaCl 100mL 0.1M
lag en 0,1 M løsning av NaCl => flaske: NaCl 50mL 0.1M
lag 250 mL 0,5 mol/L kobbersulfat => flaske: CuSO4_5H2O 250mL 0.5M
lag buffer => åpne handbok buffer
eddiksyre og natriumacetat => flaske: etansyre 50mL 1M + CH3COONa_3H2O 50mL 0.1M
10 mL 0.1 M eddiksyre og 10 mL 0.1 M natriumacetat i begeret => etansyre 10mL 0.1M→beger1 + CH3COONa_3H2O 10mL 0.1M→beger1
ethanol 50 ml => flaske: etanol 50mL
etanol => flaske: etanol 50mL
sprit => flaske: etanol 50mL 93.84%
rødsprit => flaske: rodsprit 50mL
tenn på etanol => fram inndampingsskal + etanol 5mL→inndampingsskal1 + tenn inndampingsskal1
hold spikeren i flammen => fram digel + Fe 2.5g→digel1 + tenn digel1
brenn magnesium => fram digel + Mg 2g→digel1 + tenn digel1
tenn magnesiumbånd => fram digel + Mg 0.0313g→digel1 + tenn digel1
brenn svovel => fram digel + S 2g→digel1 + tenn digel1
brenn stålull => fram digel + Fe 2g→digel1 + tenn digel1
sett fyr på magnesium => fram digel + Mg 2g→digel1 + tenn digel1
varm opp blåstein => fram reagensror + CuSO4_5H2O 2g→ror1 + fram bunsenbrenner + tenn brenner1 + test brenner1 med ror1 (flamme)
varm kobbersulfat => fram varmeplate + beger1 i varmeplate1 + varmeplate1.varme=200
flammetest litiumklorid => fram petriskal + LiCl 1g→petriskal1 + fram flammetrad + fram bunsenbrenner + test petriskal1 med flammetrad1 (væske) + tenn brenner1 + test brenner1 med flammetrad1 (flamme)
flammetest med natriumklorid => fram petriskal + NaCl 1g→petriskal1 + fram flammetrad + fram bunsenbrenner + test petriskal1 med flammetrad1 (væske) + tenn brenner1 + test brenner1 med flammetrad1 (flamme)
kast natrium i vann => H2O 100mL→kolbe1 + Na 0.1g→kolbe1
slipp natrium i vann => H2O 100mL→kolbe1 + Na 0.1g→kolbe1
kalium i vann => H2O 100mL→kolbe1 + K 0.1g→kolbe1
bland alt => rør beger1
rør med glasstav => rør beger1
rør med magnetrører => fram varmeplate + beger1 i varmeplate1 + varmeplate1.ror=400
slå på magnetrøreren => fram varmeplate + beger1 i varmeplate1 + varmeplate1.ror=400
sett røring på 300 => fram varmeplate + varmeplate1.ror=300
start stoppeklokka => fram stoppeklokke + stoppeklokke1.gar=true
ta tida => fram stoppeklokke + stoppeklokke1.gar=true
mål massen til kolben => fram vekt + kolbe1 i vekt1 + vent 3 + les-av vekt1
mål volumet i begeret => velg beger1: Det er 120 mL i CuSO₄.
hvor mye er det i begeret => velg beger1: Det er 120 mL i CuSO₄.
hvor mye veier begeret => velg beger1: Innholdet i CuSO₄ veier 127,5 g.
er løsningen sur => velg beger1: pH i CuSO₄ er 4,5.
er det surt => velg beger1: pH i CuSO₄ er 4,5.
er den basisk eller sur => velg beger1: pH i CuSO₄ er 4,5.
leder løsningen strøm => fram konduktivitetsmaler + konduktivitetsmaler1 i beger1 + vent 8 + les-av konduktivitetsmaler1
hvilken farge har fenolftalein => åpne oppslag indikator
molar masse NaCl => åpne kjemikalier NaCl
hva veier et mol vann => åpne kjemikalier H2O
regn ut konsentrasjonen => åpne oppslag regn
balanser H2 + O2 = H2O => åpne oppslag ligning
H2 + O2 => H2 50mL→kolbe1 + O2 50mL→kolbe1 + rør kolbe1
hvilke stoffer har dere => åpne kjemikalier
vis kjemikalier => åpne kjemikalier
vis utstyr => åpne utstyr
utstyr => åpne utstyr
kjemikalier => åpne kjemikalier
oppslag => åpne oppslag
spenningsrekka => åpne oppslag spenning
fjern begeret => fjern beger1
fjern beger 2 => fjern beger2
slett kolben => fjern kolbe1
ta bort alt => styring nullstill
ta ned kolben => løsne kolbe1
skyll begeret => tøm beger1
vask begeret => tøm beger1
hell bort alt => tøm beger1
tøm alt => tøm beger1
mal kritt => flaske: CaCO3 2g
knus kritt => flaske: CaCO3 2g
rør i kolben => rør kolbe1
rist kolben => rist kolbe1
tipp begeret => tipp beger1
hydrogenklorid => flaske: HCl 50mL
svovelsyre 2 M 20 ml i begeret => H2SO4 20mL 2M→beger1
h2so4 2m 20ml => flaske: H2SO4 20mL 2M
fortynnet svovelsyre => flaske: H2SO4 50mL 1M
konsentrert svovelsyre => flaske: H2SO4 50mL 18M
sterk syre => åpne handbok titrering-sterk-syre
svak syre => åpne handbok titrerkurve-svak-syre
universalindikator => flaske: universalindikator 3dr
btb => flaske: bromtymolblatt 3dr
rødkålsaft i eddik => eddik 50mL→beger2 + rodkalsaft 5mL→beger2
rødkål i vann => H2O 100mL→kolbe1 + rodkal 5g→kolbe1
metylorange 3 dråper i kolben => metyloransje 3dr→kolbe1
fenolftalein => flaske: fenolftalein 3dr
sett et termometer i begeret => fram termometer + termometer1 i beger1
termometer i begeret => fram termometer + termometer1 i beger1
stikk termometeret i kolben => fram termometer + termometer1 i kolbe1
ph-elektrode i begeret => fram phelektrode + phelektrode1 i beger1
kobberplate og sinkplate i begeret => fram elektrode plate Cu + elektrode1 i beger1 + fram elektrode plate Zn + elektrode2 i beger1
to spiker i kolben => fram elektrode spiker + fram elektrode spiker + elektrode1 i kolbe1 + elektrode2 i kolbe1
gummipropp i kolben => fram gummipropp + gummipropp1 i kolbe1
klemme => fram klemme
stativ => fram stativ
trefot => fram trefot
digel => fram digel
morter => fram morter
tang => fram digeltang
pinsett => fram pinsett
skje => fram spatel
filterpapir => fram trakt
trakt => fram trakt
målekolbe 100 ml => fram malekolbe 100
100 ml målesylinder => fram malesylinder 100
dråpeteller => fram drapeteller
petriskål => fram petriskal
rundkolbe 500 => fram rundkolbe 250
lampe => fram lyspaere
diode => fram diode
magnet => fram magnet
spole => fram spole
kompass => fram kompass
multimeter => fram multimeter
voltmeter => fram multimeter
amperemeter => fram multimeter
hansker => fram vernebriller
vernebriller => fram vernebriller
hanskar => fram vernebriller
start elektrolysen => fram stromforsyning + stromforsyning1.pa=true
elektrolyser vann => åpne handbok elektrolyse-vann
lag batteri => åpne handbok sitronbatteri
lag et sitronbatteri => åpne handbok sitronbatteri
lag hydrogen => åpne handbok pavisning-hydrogen
lag oksygen => åpne handbok oksygen-i-vann-winkler
lag såpe => åpne handbok sape
lag rust => åpne handbok korrosjon
rust => flaske: FeOOH 2g
daniellcelle => åpne handbok daniell-celle
titrering => åpne handbok titrering-sterk-syre
begeret => velg beger1
kolben => velg kolbe1
beger 3 => fram begerglass 50
`;
/** Ikke mulig, ikke entydig eller ikke en kjemisak. Svaret skal si hva man kan skrive i stedet. */
const VEILEDES = `
koble fra batteriet
slukk
slukk flammen
skru av brenneren
rist røret
titrer
titrer til pH 7
titrer til omslag
titrer til det blir rosa
åpne krana
lukk krana
sett saltbro mellom begrene
nøytraliser syra
hei
asdf
giftgass
10 ml
50
syre
base
gass
hell det blå i kolben
led gassen i kalkvann
vulkan
still klokka
stopp stoppeklokka
hva er pH i saltsyre
hell ut halvparten
lag på nytt
en gang til
zoom inn
snurr kolben
indikator
keramisk plate
ledning
krokodilleklemmer
amperemeter i kretsen
avtrekk
eksplosjon
regnbue
krystaller
hvordan titrerer jeg
hva kan jeg blande
hva gjør jeg nå
bgeret
sdlkfj 50 ml
50 ml xylofon
hell xylofon i begeret
sett xylofon på trefoten
varm opp xylofon
`;
const linjer = (s: string) => s.split('\n').filter(Boolean);

describe('skrivefeltet forstår vanlige setninger', () => {
  const b = benk();
  it.each(linjer(FASIT).map((l) => l.split(' => ') as [string, string]))('«%s»', (tekst, svar) => { expect(kort(tolkKommando(tekst, b.k()))).toBe(svar); });
});

describe('det som ikke går, får et svar med noe man kan skrive i stedet', () => {
  const b = benk();
  it.each(linjer(VEILEDES))('«%s»', (tekst) => {
    const c = tolkKommando(tekst, b.k()); expect(c.slag).toBe('ukjent'); if (c.slag !== 'ukjent') return;
    // Det siste eksemplet i svaret må selv være noe feltet forstår
    const eks = [...c.feil.matchAll(/«([^«»]+)»/g)].map((m) => m[1]).filter((x) => x.toLowerCase() !== tekst.toLowerCase()); expect(eks.length, c.feil).toBeGreaterThan(0);
    if (!/først|Skriv «byrette»/.test(c.feil)) expect(tolkKommando(eks.at(-1)!, b.k()).slag === 'ukjent' ? tolkKommando(eks.at(-1)!, b.k()) : null, eks.at(-1)).toBeNull();
  });
});

/** Skriver setningene etter hverandre på samme benk og utfører dem, slik appen gjør. */
function skriv(...setninger: string[]) {
  const b = benk(), svar: string[] = [];
  for (const s of setninger) {
    const k = b.k(), c = tolkKommando(s, k); svar.push(c.slag === 'handling' ? c.tekst : kort(c)); expect(c.slag, `${s}: ${kort(c)}`).not.toBe('ukjent');
    const l: Action[] = c.slag === 'tilsett' && !c.handlinger.length ? flasker(c.flere ?? [c.tolkning], k) : c.handlinger;
    for (const a of l) { const r = b.T.lab.utfor(a); for (let i = 0; !r.ferdig && !r.avbrutt && i < 4000; i++) b.w.step(0.25); expect(r.avbrutt, `${s}: ${a.a}`).toBeFalsy(); expect(r.ferdig, `${s}: ${a.a} ble aldri ferdig`).toBe(true); const id = 'til' in a && typeof a.til === 'string' ? a.til : 'id' in a ? a.id : null; if (id && b.w.objects.get(id)?.mix) b.sist(id); }
  }
  return { ...b, svar, glass: (id: string) => b.w.analyse(id) };
}

describe('dryppebrettet og maten', () => {
  const b = benk([{ a: 'ta-fram', type: 'dryppebrett', id: 'brett', at: [0, 0] }] as Action[]), k = (t: string) => kort(tolkKommando(t, b.k()));
  it.each([['2 dråper bromtymolblått i brønn 3', 'bromtymolblatt 2dr→brett_3'], ['3 dråper saltsyre i brønn 12', 'HCl 3dr 1M→brett_12'], ['peanøtt', 'fram mat peanott'], ['tenn på peanøtten', 'fram mat peanott + tenn mat1']])('«%s»', (t, ventet) => { expect(k(t)).toBe(ventet); });
  it('«i alle brønnene» gir én tilsetning i hver', () => { const c = tolkKommando('2 dråper fenolftalein i alle brønnene', b.k()); expect(c.handlinger).toHaveLength(12); expect(c.handlinger.map((a) => a.a === 'tilsett' && a.til)).toContain('brett_12'); });
  it('«i alle rørene» uten rør sier hva man kan gjøre', () => { expect(k('2 dråper BTB i alle rørene')).toMatch(/^ukjent: .*3 reagensrør/); });
  it('brønnene er ikke «glasset»', () => { expect(finnObjekt('glasset', b.k())).toBeNull(); expect(iSetning(b.w.objects.get('brett_4')!, b.k())).toBe('brønn 4'); });
});

describe('glass med korte etiketter', () => {
  const b = benk([{ a: 'ta-fram', type: 'reagensror', id: 'x', at: [0, 0], etikett: '1' }, { a: 'ta-fram', type: 'reagensror', id: 'y', at: [0.1, 0], etikett: '2' }, { a: 'ta-fram', type: 'begerglass', id: 'z', at: [0.2, 0], etikett: 'HCl' }, { a: 'ta-fram', type: 'begerglass', id: 'v', at: [0.3, 0], etikett: 'Kaldt vann' }] as Action[]), o = (id: string) => b.w.objects.get(id)!;
  it('omtales med hva det er', () => { expect(['x', 'y', 'z', 'v'].map((id) => iSetning(o(id), b.k()))).toEqual(['rør 1', 'rør 2', 'beger HCl', 'Kaldt vann']); });
  it.each([['rør 1', 'x'], ['rør 2', 'y'], ['reagensrør 2', 'y'], ['beger HCl', 'z'], ['kaldt vann', 'v']])('«%s» finner riktig glass', (t, id) => { expect(finnObjekt(t, b.k())?.id).toBe(id); });
});

describe('flere setninger etter hverandre', () => {
  it('titrering skrevet fra bunnen av stopper ved omslaget', () => {
    const { glass, svar } = skriv('byrette', 'fyll byretta med 0,1 M NaOH', '20 mL 0,1 M HCl i kolben', '3 dråper fenolftalein i kolben', 'sett kolben under byretta', 'titrer til omslag');
    expect(svar.at(-1)).toBe('Titrer til fargen skifter i erlenmeyerkolben'); expect(glass('kolbe1').pH).toBeGreaterThan(8); expect(glass('kolbe1').vPolar).toBeGreaterThan(39.5); expect(glass('kolbe1').vPolar).toBeLessThan(42);
  }, 60000);
  it('daniellcelle med saltbro og multimeter gir rundt 1,1 V', () => {
    const { w } = skriv('50 mL 1 M ZnSO4 i beger 2', 'sinkelektrode i beger 2', 'kobberelektrode i beger 1', 'saltbro mellom beger 1 og beger 2', 'multimeter', 'koble multimeteret til elektrodene');
    for (let i = 0; i < 20; i++) w.step(0.1); const les = w.reading('multimeter1')!; expect(Math.abs(les.verdi!)).toBeGreaterThan(1); expect(Math.abs(les.verdi!)).toBeLessThan(1.2);
  }, 60000);
  it('krets: pluss og minus hver for seg får pæra til å lyse', () => {
    const { w } = skriv('batteri', 'lyspære', 'koble pluss på batteriet til lyspæra', 'koble minus til lyspæra'); for (let i = 0; i < 10; i++) w.step(0.1);
    expect(w.tubes.filter((t) => t.med === 'ledning')).toHaveLength(2); expect(Number(w.objects.get('lyspaere1')!.state.lys ?? w.objects.get('lyspaere1')!.state.I ?? 1)).toBeGreaterThan(0);
  });
  it('varmer til den temperaturen som er skrevet', () => { const { glass } = skriv('varm begeret til 60 grader', 'mål temperaturen'); expect(glass('beger1').T).toBeGreaterThan(55); expect(glass('beger1').T).toBeLessThan(75); }, 60000);
  it('«skru av varmen» og «kjøl ned» slår av plata glasset står på', () => {
    expect(skriv('varm opp begeret', 'skru av varmen').w.objects.get('varmeplate1')!.state.varme).toBe(0); expect(skriv('varm opp begeret', 'kjøl ned begeret').w.objects.get('varmeplate1')!.state.varme).toBe(0);
  });
  it('brenneren kan flyttes under begeret, slukkes og tennes igjen', () => { const { w } = skriv('tenn brenneren', 'sett brenneren under begeret', 'slukk brenneren', 'slå på brenneren', 'slukk'); expect(w.objects.get('brenner1')).toMatchObject({ parent: { id: 'trefot1', slot: 'under' }, state: { tent: false } }); expect(w.objects.get('beger1')!.parent).toMatchObject({ id: 'trefot1', slot: 'topp' }); });
  it('«begeret» som mål er et annet beger enn det man heller fra', () => { expect(skriv('0,1 M AgNO3 20 mL i beger 2', 'hell beger 2 i begeret').glass('beger1').vPolar).toBeGreaterThan(135); });
  it('det siste glasset gjelder når ingen er nevnt', () => { expect(skriv('2 g sink i 20 mL saltsyre', 'test gassen').svar.at(-1)).toMatch(/begerglasset/); });
  it('strømforsyningen kan kobles, stilles og slås av og på', () => { const { w } = skriv('strømforsyning', 'elektroder i begeret', 'koble strømforsyningen til elektrodene', 'sett spenningen til 6 V', 'slå på strømmen'); expect(w.objects.get('stromforsyning1')!.state).toMatchObject({ U: 6, pa: true }); expect(w.tubes).toHaveLength(2); });
});

describe('forslagslista har det mest sannsynlige øverst', () => {
  const b = benk(), forst = (t: string) => lagForslag(t, b.k())[0]?.tekst;
  it.each([
    ['15 mL 0,1 M s', '15 mL 0,1 M saltsyre'], ['15 mL 0,1 M ', '15 mL 0,1 M saltsyre'], ['15 mL 0,1 M sv', '15 mL 0,1 M svovelsyre'], ['15 mL 0,1 M na', '15 mL 0,1 M natriumhydroksid'], ['50 mL ', '50 mL vann'], ['50 mL v', '50 mL vann'], ['50 mL ed', '50 mL eddik'], ['5 g ', '5 g salt'], ['5 g s', '5 g salt'], ['5 g na', '5 g natron'], ['5 g ma', '5 g magnesium'],
    ['3 dråper ', '3 dråper fenolftalein'], ['3 dråper b', '3 dråper bromtymolblått'], ['3 cm ', '3 cm magnesiumbånd'], ['s', '50 mL 1 M saltsyre'], ['salt', '2 g salt'], ['salts', '50 mL 1 M saltsyre'], ['natr', '50 mL 1 M natriumhydroksid'], ['natro', '2 g natron'], ['kobb', '50 mL 0,1 M kobbersulfat'], ['fen', '3 dråper fenolftalein'], ['fenoftal', '3 dråper fenolftaleinløsning'], ['mag', '1 stk magnesiumbånd'], ['HCl', '50 mL 1 M saltsyre'],
    ['b', 'begerglass'], ['be', 'begerglass'], ['begr', 'begerglass'], ['bu', 'bunsenbrenner'], ['by', 'byrette'], ['er', 'erlenmeyerkolbe'], ['re', 'reagensrør'], ['term', 'termometer'], ['ta fram ', 'ta fram begerglass'], ['ta fram b', 'ta fram begerglass'],
    ['varm', 'varm opp CuSO₄'], ['mål', 'mål pH i CuSO₄'], ['mål t', 'mål temperaturen i CuSO₄'], ['hell ', 'hell CuSO₄ i erlenmeyerkolben'], ['kobl', 'koble batteriet til lyspæra'], ['tenn', 'tenn brenneren'], ['bland ', 'bland eddik og natron'], ['bland eddik og n', 'bland eddik og natron'], ['rydd', 'rydd benken'],
    ['50 mL 0,1 M saltsyre', '50 mL 0,1 M saltsyre i CuSO₄'], ['50 mL 0,1 M saltsyre i k', '50 mL 0,1 M saltsyre i erlenmeyerkolben'], ['løs 5 g salt i ', 'løs 5 g salt i 100 mL vann'], ['hell begeret i ', 'hell begeret i erlenmeyerkolben'], ['sett begeret på ', 'sett begeret på varmeplata'], ['50', '50 mL vann'],
  ])('«%s» gir «%s»', (skrevet, ventet) => { expect(forst(skrevet)).toBe(ventet); });
  it.each([['20 mL 1 M natriumhydrok', 'NaOH'], ['15 mL 0,1 M saltsy', 'HCl'], ['20 mL 1 M natron', 'NaHCO3'], ['2 g natriumklorit', 'NaCl']])('«%s» utføres slik det øverste forslaget sier', (t, stoff) => {
    const k = b.k(), c = tolkMedForslag(t, k, lagForslag(t, k)); expect(c.slag).toBe('tilsett'); if (c.slag === 'tilsett') expect(c.tolkning.reagens?.sub).toBe(stoff);
  });
  it.each(['20 mL 1 M nat', '20 mL 1 M natriumhydr', '15 mL 0,1 M s', '5 g tri', '2 g kob'])('«%s» er ikke skrevet ferdig, og tilsetter ingenting', (t) => {
    const k = b.k(), l = lagForslag(t, k), c = tolkMedForslag(t, k, l); expect(c.slag === 'tilsett' ? c.tolkning.reagens : undefined).toBeUndefined(); expect(c.handlinger).toHaveLength(0); expect(l.length).toBeGreaterThan(0);
  });
  it('et tomt felt foreslår det som passer til glasset, som hele setninger', () => {
    const k = b.k(), l = startforslag(k, [], ['20 mL 1 M natronlut i begeret']); expect(l[0]).toMatchObject({ tekst: '20 mL 1 M natronlut i begeret', kjor: true }); expect(l.length).toBeLessThanOrEqual(6); for (const f of l) expect(tolkKommando(f.tekst, k).slag, f.tekst).not.toBe('ukjent');
  });
  it('alle forslag kan brukes som de står', () => {
    const feil: string[] = [];
    for (const t of ['s', 'n', 'k', 'b', 'm', 'mål ', 'varm ', 'hell ', 'sett ', 'ta fram ', '5 g ', '50 mL ', '15 mL 0,1 M ', '3 dråper ', '3 cm ', 'bland ', 'løs 5 g salt i ', 'fjern ', 'tenn ', '1', '12', '50', 'forsøk ', 'elek', 'kob', 'tit', 'r', 'f', 'v', 'p', 'h']) for (const f of lagForslag(t, b.k())) { const c = tolkKommando(f.tekst, b.k()); if (c.slag === 'ukjent' && !/^(?:sett|hell|bland|tilsett) \S+$/.test(f.tekst)) feil.push(`${t} → ${f.tekst}: ${c.feil}`); }
    expect(feil).toEqual([]);
  });
});
