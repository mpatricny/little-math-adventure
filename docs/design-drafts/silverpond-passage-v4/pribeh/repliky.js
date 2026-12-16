import {underground,below} from './podzemni.js';
// Schválené hlasy Zyx a Pythia. Zbylé role jsou pracovní obsazení ukázky.
// Jméno scény a název okamžiku zůstávají stejné v knize, ve scéně i ve zvuku.
export const roles={
 l:['Runová liška','Laura','FGY2WhTYpPnrIDTdsKH5'],
 z:['Zyx','Will','bIHbv24MWmeRgasZH58o'], y:['Pythia','Lily','pFZP5JQG7iQjIQuC4Bku'],
 b:['Rytíř','Liam','TX3LPaxmHKxFdv7VOQHJ'],
 h:['Rytířka','Jessica','cgSgspJ2msm6clMCkdW9'], p:['Předák','George','JBFqnCBsd6RMkjVDRZzb'],
 f:['Převozník','Bill','pqHfZKP75CvOlQylNhV4'], k:['Kovářka','Sarah','EXAVITQu4vr4xnSDxMaL'],
 v:['Brum, správce výtahu','Brian','nPczCjzI2devNBz1zQrb'],r:['Zbrojířka','Alice','Xb7hH8MSUJpSbSDYk0k2'],
 m:['Mistr cechu','Charlie','IKne3meq5aSn9XLyUdCD'],j:['Hostinský','Eric','cjVigY5qzO86Huf0OWal'],
 a:['Hlas předků','Daniel','onwK4e9ZLuTAKqWW03F9']
};
// Jedna položka je jeden nepřerušovaný mluvený záběr.
export const lines={
 ...underground,...below,
 S00:[
  ['start','z','Krystal z jezera už svítí. Vidíš to prázdné místo? Bez třetího krystalu moje loď nevzlétne.'],
  ['start','z','Poslední signál přišel z hor za jezerem.'],
  ['ferry','f','Dřív jsem od trpaslíků vozil plnou loď nářadí. Teď se vracím s prázdnou.'],
  ['sail','h','Zjistíme, co se v Kamenohradu stalo.']
 ],
 L00:[['start','f','Tenhle vítr se pořád točí. Které číslo nás pustí dál?'],['finish','h','Už vidím molo. Kde jsou všechny bedny?']],
 R01:[['start','f','Tady jsme vykládali vozy. Teď na kolejích sedí jenom ten krab.'],['clear','h','Liško, cos to našla? Pečeť s broukem! A otisky kol vedou do lesa.']],
 T01:[['door','h','Tři znaky ve vratech. A pod mechem jsou stejné čáry jako na pečeti.']],
 F03:[['start','h','Koleje mizí pod kamením. Tudy to zatím nepůjde.'],['fire','h','V popelu je mosazný žeton. A od ohně vede světlo ke schodům!'],['fire','h','Ten žeton si schováme. Třeba se nám ještě bude hodit.','souteska-zeton-v3'],['sign','h','Směrovka ukazuje rovnou k zavalené štole.','souteska-smerovka-v3'],['scratch','h','Co to hrabeš, liško? Vždyť budeš celá špinavá!','lisci-popel-v4']],
 T02:[['start','h','U brány nás přes skály neuvidí. Vytáhneme obě vlajky!'],['answer','h','Podívej! Nahoře nám mávají.'],['map','h','Mapa celé hory! Podívej, dole je ulomená.','t01.2'],['map','z','Ten záblesk znám. Stejně se mi hlásí ztracený krystal.','t01.3']],
 F01:[
  ['start','h','Hledáme krystal ze Zyxovy lodi. Můžeme do města?'],
  ['break','p','Stůjte! Lávka za vraty visí na jediném řetězu. Druhý praskl.'],
  ['past','p','Dřív jsme vozili nářadí do všech měst. Pak přestaly chodit objednávky.'],
  ['past','p','A nakonec nám vlastní kamenný strážce rozbil stroj, který zvedá lávku.'],
  ['offer','h','Co potřebujete na opravu?'],
  ['give','p','Šest kusů železné rudy. Tady máš krumpáč. Odboč u ohně. Za starým mostem je žíla.']
 ],
 'T02-dolu':[['start','h','Naše vlajky jsou pořád nahoře. Odtud už cestu k ohni poznám.']],
 'F03-zpet':[['turn','h','Tady jsme se zastavily cestou nahoru. Teď už ty kameny odklidíme!']],
 'F03-zaval':[['finish','h','Už je volno! Tudy projdeme k mostu.','souteska-tunel-v3']],
 T03:[['start','h','Někdo vytrhl podpěry. Do téhle prohlubně by se vešla celá kamenná pěst!'],['bridge','h','Zkusíme podle plánu dostavět všechny tři podpěry.'],['finish','h','Most drží! Za ním už by měla být žíla.','lavka-drzi-v3']],
 F02:[['start','h','Ten brouk naráží pořád do té samé skály. Pomůžeme mu.'],['mine','h','Už se uklidnil. Pod rohem má stejnou značku jako ta pečeť z mola.'],['finish','h','Šest kusů! A za žílou je cesta přímo k bráně.'],['stamp','h','Pečeť se uvolnila! Vezmeme ji ke kovářce.','pecet-z-rohu-v4']],
 'F01-ruda':[['start','p','Čtyři kusy na nový řetěz. Dva zbudou pro kovářku.'],['open','p','Zabralo to! Lávka drží. Vítejte v Kamenohradu!'],['lift','p','Do hlubin vede jediný výtah. Nahoře do koše lezli brouci. Svou vahou nás vytahovali. Teď se všichni rozutekli. Bez nich se nesvezete.','predak-kos']],
 K00:[
  ["start","h","Liško, podívej na tu kabinu. Visí nakřivo. Jak se teď dostaneme dolů pro Zyxův krystal?","dvojice-terasa"],
  ["rada","y","Slyšíš to ticho? Tady bývalo slyšet kolo výtahu, vodu a kladiva.","k00.1"],
  ["rada","y","Zyxův krystal je hluboko v hoře. Cestu k němu znají jen trpaslíci. Ale podívej, jejich město pustne. Ani výtah nejezdí. Zkus jim pomoct. Třeba pak pomůžou i oni nám. Začni u kovářky. Já zatím pomůžu Zyxovi s lodí.","rada-o-lodi-v3"],
  ["bat","y","Bílá čárka na čele? Tak to je mládě jeskynního netopýra. Možná vás dovede k hnízdu. Krystaly na hledací rituál už mám. Až najdete jeho maminku, zavolejte mě.","netopyr-rada-v4"]
 ]
};
const revised=new Set(['t01.1','k05.1','k00-sachta.1','p00.2','p01.3','p00-naklad.1','k00-spojky.1','k05-spojky.1','p01-zpet.1','k01-spojky.1','p00-spojky.1']);
function clipKey(id,i){
 const k=id.toLowerCase()+'.'+(i+1);
 if(k==='p03-obhlidka.2')return 'p01.4';
 if(id==='P04')return i?k+'-nova':'p04.brzda';
 if(k==='t03.2')return 't03.2-v2';
 if(['k05-spojky.1','p00-spojky.1'].includes(k))return k+'-v4';
 return k+(revised.has(k)?'-v2':'');
}
export function speechAt(id){
 return (lines[id]||[]).map(([cue,who,text,track],i)=>({id:track||clipKey(id,i),cue,who,text,speaker:roles[who][0]}));
}

// The stage cue remains stable across voices so that cuts, captions and the
// guard against duplicate lines still refer to the same event in the story.
const boyInflections = {
 'otisk-navrat':['prokopaly','prokopali'],
 'p01-zpet.1-v2':['vytěžily','vytěžili'],
 'doly-pas':['stáhla','stáhl'],
 'doly-slitina':['ukázaly','ukázali'],
 'f03-zpet.1':['zastavily','zastavili']
};
// Czech plural past tense for a mixed travelling pair uses the masculine form.
export const sharedPast = take => take.who==='h' && take.id!=='doly-pas' && Object.hasOwn(boyInflections,take.id);
export function spokenTake(take,boy){
 if(!boy||take.who!=='h')return take;
 const change=boyInflections[take.id];
 return {...take,who:'b',speaker:roles.b[0],soundId:'kluk-'+take.id,
  text:change?take.text.replace(...change):take.text};
}
