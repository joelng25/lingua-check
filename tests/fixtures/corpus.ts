export interface CorpusCase {id:string;lang:'ca'|'es'|'en';text:string;rule?:string;correction?:string;mode?:'fixed'|'multilingual';kind:'agreement'|'prose'|'spelling'|'mixed'}
// Original authored evaluation sentences, separate from runtime lexicon data.
// Controlled examples are synthetic; this is not a representative human corpus.
// Keep new failure reproductions here instead of changing expected labels to pass.
const agreement:Record<'ca'|'es'|'en',string[]>={
 ca:[
  'La finestra està oberta|Les finestres estan obertes|La finestra estan obertes|La finestra està oberta',
  'La cadira és nova|Les cadires són noves|Les cadires és nova|Les cadires són noves',
  'El dia és llarg|Els dies són llargs|El dia són llargs|El dia és llarg',
  'El problema és difícil|Els problemes són difícils|Els problemes és difícil|Els problemes són difícils',
  'La mà està neta|Les mans estan netes|La mà està nets|La mà està neta',
  'La notícia és important|Les notícies són importants|Les notícies és important|Les notícies són importants',
  'La resposta és correcta|Les respostes són correctes|La resposta són correctes|La resposta és correcta',
  'El projecte està complet|Els projectes estan complets|Els projectes està completa|Els projectes estan complets',
  'La decisió és difícil|Les decisions són difícils|La decisió són difícils|La decisió és difícil',
  'La ciutat és gran|Les ciutats són grans|Les ciutats és gran|Les ciutats són grans',
  'El telèfon és car|Els telèfons són cars|El telèfon són cares|El telèfon és car',
  'La professora està cansada|Les professores estan cansades|Les professores està cansat|Les professores estan cansades',
  'El pare està content|Els pares estan contents|Els pares està contenta|Els pares estan contents',
  'La germana és alta|Les germanes són altes|La germana són alts|La germana és alta',
  'El jardí és petit|Els jardins són petits|Els jardins és petita|Els jardins són petits',
  'La botiga està tancada|Les botigues estan tancades|La botiga estan tancats|La botiga està tancada',
  'La jaqueta és blava|Les jaquetes són blaves|Les jaquetes és blau|Les jaquetes són blaves',
  'El paper és blanc|Els papers són blancs|Els papers és blanca|Els papers són blancs',
  'El mapa és antic|Els mapes són antics|El mapa són antigues|El mapa és antic',
  'La família està preparada|Les famílies estan preparades|Les famílies està preparat|Les famílies estan preparades',
  'La cançó és bonica|Les cançons són boniques|La cançó són bonics|La cançó és bonica',
  'El text és clar|Els textos són clars|Els textos és clara|Els textos són clars',
  'La pel·lícula és interessant|Les pel·lícules són interessants|La pel·lícula són interessants|La pel·lícula és interessant',
  'La motxilla està buida|Les motxilles estan buides|Les motxilles està buit|Les motxilles estan buides',
  'El braç està brut|Els braços estan bruts|El braç estan brutes|El braç està brut',
  'La idea és útil|Les idees són útils|Les idees és útil|Les idees són útils',
  'La pregunta és fàcil|Les preguntes són fàcils|La pregunta són fàcils|La pregunta és fàcil',
  'Aquesta escola és moderna|Aquestes escoles són modernes|Aquestes escoles és modern|Aquestes escoles són modernes',
  'Aquell edifici és alt|Aquells edificis són alts|Aquell edifici són altes|Aquell edifici és alt',
  'La periodista és responsable|Les periodistes són responsables|Les periodistes és responsable|Les periodistes són responsables',
 ],
 es:[
  'La ventana está abierta|Las ventanas están abiertas|La ventana están abiertos|La ventana está abierta',
  'La silla es nueva|Las sillas son nuevas|Las sillas es nuevo|Las sillas son nuevas',
  'El día es largo|Los días son largos|El día son largas|El día es largo',
  'El problema es difícil|Los problemas son difíciles|Los problemas es difícil|Los problemas son difíciles',
  'La mano está limpia|Las manos están limpias|La mano están limpios|La mano está limpia',
  'La noticia es importante|Las noticias son importantes|Las noticias es importante|Las noticias son importantes',
  'La respuesta es correcta|Las respuestas son correctas|La respuesta son correctos|La respuesta es correcta',
  'El proyecto está completo|Los proyectos están completos|Los proyectos está completa|Los proyectos están completos',
  'La decisión es difícil|Las decisiones son difíciles|La decisión son difíciles|La decisión es difícil',
  'La ciudad es grande|Las ciudades son grandes|Las ciudades es grande|Las ciudades son grandes',
  'El teléfono es caro|Los teléfonos son caros|El teléfono son caras|El teléfono es caro',
  'La profesora está cansada|Las profesoras están cansadas|Las profesoras está cansado|Las profesoras están cansadas',
  'El padre está contento|Los padres están contentos|Los padres está contenta|Los padres están contentos',
  'La hermana es alta|Las hermanas son altas|La hermana son altos|La hermana es alta',
  'El jardín es pequeño|Los jardines son pequeños|Los jardines es pequeña|Los jardines son pequeños',
  'La tienda está cerrada|Las tiendas están cerradas|La tienda están cerrados|La tienda está cerrada',
  'La chaqueta es azul|Las chaquetas son azules|Las chaquetas es azul|Las chaquetas son azules',
  'El papel es blanco|Los papeles son blancos|Los papeles es blanca|Los papeles son blancos',
  'El mapa es antiguo|Los mapas son antiguos|El mapa son antiguas|El mapa es antiguo',
  'La familia está preparada|Las familias están preparadas|Las familias está preparado|Las familias están preparadas',
  'La canción es bonita|Las canciones son bonitas|La canción son bonitos|La canción es bonita',
  'El texto es claro|Los textos son claros|Los textos es clara|Los textos son claros',
  'La película es interesante|Las películas son interesantes|La película son interesantes|La película es interesante',
  'La mochila está vacía|Las mochilas están vacías|Las mochilas está vacío|Las mochilas están vacías',
  'El brazo está sucio|Los brazos están sucios|El brazo están sucias|El brazo está sucio',
  'La idea es útil|Las ideas son útiles|Las ideas es útil|Las ideas son útiles',
  'La pregunta es fácil|Las preguntas son fáciles|La pregunta son fáciles|La pregunta es fácil',
  'Esta escuela es moderna|Estas escuelas son modernas|Estas escuelas es moderno|Estas escuelas son modernas',
  'Aquel edificio es alto|Aquellos edificios son altos|Aquel edificio son altas|Aquel edificio es alto',
  'La periodista es responsable|Las periodistas son responsables|Las periodistas es responsable|Las periodistas son responsables',
 ],
 en:[
  'This child is good|These children are good|These children is good|These children are good',
  'That woman has books|Those women have books|Those women has books|Those women have books',
  'This man was tired|These men were tired|These men was tired|These men were tired',
  'This person is ready|These people are ready|These people is ready|These people are ready',
  'This mouse is small|These mice are small|These mice is small|These mice are small',
  'That tooth is white|Those teeth are white|Those teeth is white|Those teeth are white',
  'This foot is clean|These feet are clean|These feet is clean|These feet are clean',
  'This family has a car|These families have a car|These families has a car|These families have a car',
  'That city is large|Those cities are large|Those cities is large|Those cities are large',
  'This window is open|These windows are open|These windows is open|These windows are open',
  'This school is new|These schools are new|These schools is new|These schools are new',
  'That question is easy|Those questions are easy|Those questions is easy|Those questions are easy',
  'This answer is correct|These answers are correct|These answers is correct|These answers are correct',
  'This project is complete|These projects are complete|These projects is complete|These projects are complete',
  'That document is ready|Those documents are ready|Those documents is ready|Those documents are ready',
  'This message is clear|These messages are clear|These messages is clear|These messages are clear',
  'That train is slow|Those trains are slow|Those trains is slow|Those trains are slow',
  'This bus is red|These buses are red|These buses is red|These buses are red',
  'This plane is blue|These planes are blue|These planes is blue|These planes are blue',
  'That tree is tall|Those trees are tall|Those trees is tall|Those trees are tall',
  'This garden is green|These gardens are green|These gardens is green|These gardens are green',
  'This system is useful|These systems are useful|These systems is useful|These systems are useful',
  'That service is good|Those services are good|Those services is good|Those services are good',
  'This problem is difficult|These problems are difficult|These problems is difficult|These problems are difficult',
  'This film is interesting|These films are interesting|These films is interesting|These films are interesting',
  'This song is good|These songs are good|These songs is good|These songs are good',
  'That meeting is important|Those meetings are important|Those meetings is important|Those meetings are important',
  'This bag is empty|These bags are empty|These bags is empty|These bags are empty',
  'This shirt is black|These shirts are black|These shirts is black|These shirts are black',
  'That flower is yellow|Those flowers are yellow|Those flowers is yellow|Those flowers are yellow',
 ],
};
export const CORPUS:CorpusCase[]=[];
CORPUS.push({id:'ca-mixed-can',lang:'ca',text:'I can can food',mode:'multilingual',kind:'mixed'});
for(const text of ['Els alumnes són bons.','Les alumnes són bones.',"L'alumna és bonica.","L'alumne està cansat.","L'artista és bonica."]) CORPUS.push({id:`ca-ambiguity-${CORPUS.length}`,lang:'ca',text,kind:'agreement'});
CORPUS.push({id:'ca-elided-error',lang:'ca',text:"L'alumna són bonics",correction:"L'alumna és bonica",rule:'LOCAL_CA_AGREEMENT',kind:'agreement'});
for(const lang of ['ca','es','en'] as const) agreement[lang].forEach((row,index)=>{
 const [singular,plural,error,correction]=row.split('|');
 CORPUS.push({id:`${lang}-singular-${index}`,lang,text:singular,kind:'agreement'}, {id:`${lang}-plural-${index}`,lang,text:plural,kind:'agreement'}, {id:`${lang}-error-${index}`,lang,text:error,correction,rule:`LOCAL_${lang.toUpperCase()}_AGREEMENT`,kind:'agreement'});
});
const negatives:Record<'ca'|'es'|'en',string[]>={
 ca:['La casa i el cotxe són bonics.','El color de la casa és bonic.','La mà és petita.','El problema és difícil.','El dia és llarg.','La universitat és gran.','La història és interessant.','Crec que que vinguis és important.','Soc estudiant.','La periodista és responsable.','El periodista és responsable.','El nom del programa és correcte.','La casa, són boniques les flors.','La idea de les nenes és bona.','La Rosa és una amiga.'],
 es:['La casa y el coche son bonitos.','El color de la casa es bonito.','La mano es pequeña.','El problema es difícil.','El día es largo.','La casa son cuatro paredes.','Dijo que que vinieras era importante.','La periodista es responsable.','El periodista es responsable.','El nombre del programa es correcto.','La casa, son bonitas las flores.','La idea de las niñas es buena.','La Rosa es una amiga.','Soy estudiante.','De El Salvador.'],
 en:['I can can food.','They had had lunch.','I know that that works.','This book and that house are good.','The color of these books is good.','If I were ready, I would go.','I wish I were there.','She is a teacher.','They have books.','We are ready.','He was ready.','You were there.','The children are happy.','The feet are clean.','The name of these children is correct.'],
};
for(const lang of ['ca','es','en'] as const) negatives[lang].forEach((text,index)=>CORPUS.push({id:`${lang}-context-${index}`,lang,text,kind:'prose'}));
for(const lang of ['ca','es','en'] as const) for(const [index,text] of [
 '`La casa són boniques`', '```\nThis are zqxcode\n```','https://example.test/helo?q=boniques','person+helo@example.test',`[${lang==='en'?'hello':'hola'}](https://example.test/zqxcode)`,
].entries()) CORPUS.push({id:`${lang}-protected-${index}`,lang,text,kind:'prose'});
for(const [lang,text,correction] of [['ca','Jo són aquí','Jo sóc aquí'],['ca','Tu és aquí','Tu ets aquí'],['ca','Nosaltres té llibres','Nosaltres tenim llibres'],['es','Yo son de aquí','Yo soy de aquí'],['es','Tú es de aquí','Tú eres de aquí'],['es','Nosotros tiene libros','Nosotros tenemos libros'],['en','I is ready','I am ready'],['en','She have books','She has books'],['en','They was ready','They were ready']] as const) CORPUS.push({id:`verb-${lang}-${CORPUS.length}`,lang,text,correction,rule:`LOCAL_${lang.toUpperCase()}_AGREEMENT`,kind:'agreement'});
for(const [lang,text,correction] of [['ca','gracies','gràcies'],['ca','informacio','informació'],['ca','catala','català'],['es','hoal','hola'],['es','dias','días'],['es','tambien','también'],['en','teh','the'],['en','helo','hello']] as const) CORPUS.push({id:`spelling-${lang}-${CORPUS.length}`,lang,text,correction,rule:'LOCAL_SPELLING',kind:'spelling'});
for(const [lang,text] of [['ca','hello gràcies'],['es','hola world'],['ca','aquest llibre hello world'],['en','This book és bonic'],['es','Hoy hello gracias'],['en','Hola casa']] as const) CORPUS.push({id:`mixed-${lang}-${CORPUS.length}`,lang,text,mode:'multilingual',kind:'mixed'});
