export type UiLanguage='ca'|'es'|'en';
let preference:'system'|UiLanguage='system';
export const UI_COPY:Record<string,[string,string]>={
 'Opciones de LinguaCheck':['Opcions de LinguaCheck','LinguaCheck options'],
 'LinguaCheck — Opciones':['LinguaCheck — Opcions','LinguaCheck — Options'],
 'LinguaCheck — Errores':['LinguaCheck — Avisos','LinguaCheck — Suggestions'],
 'Tema':['Tema','Theme'],'Sistema':['Sistema','System'],'Claro':['Clar','Light'],'Oscuro':['Fosc','Dark'],
 'Idioma':['Idioma de correcció','Checking language'],'Idioma de la interfaz':['Idioma de la interfície','Interface language'],
 'Modo de revisión':['Mode de revisió','Checking mode'],'Idioma fijo':['Idioma fix','Fixed language'],'Texto multilingüe':['Text multilingüe','Multilingual text'],
 'Detectar automáticamente':['Detecta automàticament','Detect automatically'],
 'Detectar automáticamente (recomendado)':['Detecta automàticament (recomanat)','Detect automatically (recommended)'],
 'También puedes forzar un idioma si la detección automática falla.':['Pots triar un idioma si la detecció automàtica falla.','Choose a language if automatic detection fails.'],
 'Fijo: solo el idioma elegido. Multilingüe: reconoce cambios con contexto.':['Fix: només l’idioma triat. Multilingüe: reconeix canvis amb context.','Fixed: chosen language only. Multilingual: recognizes changes with context.'],
 'Retardo antes de revisar (ms)':['Temps abans de revisar (ms)','Delay before checking (ms)'],
 'Diccionario personal':['Diccionari personal','Personal dictionary'],'Una palabra por línea':['Una paraula per línia','One word per line'],
 'Exportar diccionario':['Exporta el diccionari','Export dictionary'],'Importar diccionario':['Importa el diccionari','Import dictionary'],
 'Palabras ignoradas por sitio':['Paraules ignorades per lloc','Words ignored per site'],
 'Estadísticas':['Estadístiques','Statistics'],'Cargando…':['S’està carregant…','Loading…'],
 'Reiniciar estadísticas':['Reinicia les estadístiques','Reset statistics'],'Reglas ignoradas':['Regles ignorades','Ignored rules'],
 'Las reglas que ignores desde el tooltip aparecerán aquí.':['Aquí apareixeran les regles que ignoris des dels suggeriments.','Rules ignored from suggestions appear here.'],
 'Guardar':['Desa','Save'],'Guardado':['Desat','Saved'],'Privacidad':['Privacitat','Privacy'],
 'Atajos:':['Dreceres:','Shortcuts:'],'aplicar ·':['aplica ·','apply ·'],'sugerencias ·':['suggeriments ·','suggestions ·'],'cerrar':['tanca','close'],
 'No hay reglas ignoradas.':['No hi ha regles ignorades.','No ignored rules.'],'Eliminar':['Elimina','Remove'],'Borrar':['Esborra','Clear'],
 'Aún no hay datos por categoría.':['Encara no hi ha dades per categoria.','No category data yet.'],
 'Ortografía local y reglas básicas':['Ortografia local i regles bàsiques','Local spelling and basic rules'],
 'Estado':['Estat','Status'],'Activo':['Actiu','Enabled'],'Desactivado':['Desactivat','Disabled'],
 'Activar':['Activa','Enable'],'Desactivar':['Desactiva','Disable'],
 'Activar en este sitio':['Activa en aquest lloc','Enable on this site'],'Desactivar en este sitio':['Desactiva en aquest lloc','Disable on this site'],
 'Ver panel de errores':['Obre el panell d’avisos','Open suggestions panel'],'Abrir opciones':['Obre les opcions','Open options'],
 'Atajos: Ctrl+. · ←→ sugerencias · Enter · Esc':['Dreceres: Ctrl+. · ←→ suggeriments · Enter · Esc','Shortcuts: Ctrl+. · ←→ suggestions · Enter · Esc'],
 'Corrección local: la extensión no envía el texto a servidores.':['Correcció local: l’extensió no envia el text a servidors.','Local checking: the extension does not send text to servers.'],
 'Corrección local: la extensión no envía el texto a servidores. No hay modo remoto.':['Correcció local: l’extensió no envia el text a servidors. No hi ha mode remot.','Local checking: the extension does not send text to servers. There is no remote mode.'],
 'Errores detectados':['Avisos detectats','Suggestions found'],'Escribe en un campo de texto para ver sugerencias.':['Escriu en un camp de text per veure suggeriments.','Type in a text field to see suggestions.'],
 'No hay errores en el campo activo.':['No hi ha avisos al camp actiu.','No suggestions in the active field.'],
 'Ver en texto':['Mostra al text','Show in text'],'Sin sugerencia':['Sense suggeriment','No suggestion'],'Buscar sugerencia':['Cerca un suggeriment','Find a suggestion'],
 'Sugerencias de LinguaCheck':['Suggeriments de LinguaCheck','LinguaCheck suggestions'],
 'Añadir al diccionario':['Afegeix al diccionari','Add to dictionary'],'Ignorar palabra en este sitio':['Ignora la paraula en aquest lloc','Ignore word on this site'],
 'Ignorar':['Ignora','Ignore'],'Ignorar regla':['Ignora la regla','Ignore rule'],
 '← → elegir · Enter aplicar · Esc cerrar':['← → tria · Enter aplica · Esc tanca','← → choose · Enter apply · Esc close'],
 'Google Docs: revisión sin sustitución automática. Edita el documento manualmente.':['Google Docs: revisió sense substitució automàtica. Edita el document manualment.','Google Docs: review without automatic replacement. Edit the document manually.'],
 'Alta confianza':['Confiança alta','High confidence'],'Revisar contexto':['Revisa el context','Review context'],
 'Pausar este campo 15 minutos':['Pausa aquest camp 15 minuts','Pause this field for 15 minutes'],
 'Reanudar campo':['Reprèn el camp','Resume field'],
 'Campo pausado. Se reanudará automáticamente.':['Camp pausat. Es reprendrà automàticament.','Field paused. Checking will resume automatically.'],
 'Ortografía':['Ortografia','Spelling'],'Mayúsculas y minúsculas':['Majúscules i minúscules','Capitalization'],
 'Puntuación':['Puntuació','Punctuation'],'Tipografía':['Tipografia','Typography'],'Gramática':['Gramàtica','Grammar'],
 'Palabras confusas':['Paraules confuses','Confused words'],'Uso innecesario':['Ús innecessari','Redundancy'],
 'Estilo':['Estil','Style'],'Repetición':['Repetició','Repetition'],'Semántica':['Semàntica','Semantics'],
 'Colocaciones':['Col·locacions','Collocations'],'Claridad':['Claredat','Clarity'],'Composición':['Composició','Compounding'],'Otros':['Altres','Other'],
 'Revisa la concordancia de género o número.':['Revisa la concordança de gènere o nombre.','Check gender or number agreement.'],
 'Posible palabra repetida.':['Possible paraula repetida.','Possible repeated word.'],
 'Posible espacio duplicado.':['Possible espai duplicat.','Possible duplicate space.'],
 'Revisa la mayúscula después de un signo final.':['Revisa la majúscula després d’un signe final.','Check capitalization after sentence punctuation.'],
 'Revisa la contracción de preposición y artículo.':['Revisa la contracció de preposició i article.','Check the preposition and article contraction.'],
 'Revisa el apóstrofo ante este nombre.':['Revisa l’apòstrof davant d’aquest nom.','Check the apostrophe before this noun.'],
 'Revisa el signo de apertura.':['Revisa el signe d’obertura.','Check the opening punctuation mark.'],
 'Revisa la ortografía de: {word}':['Revisa l’ortografia de: {word}','Check the spelling of: {word}'],
 'Aplicar: {word}':['Aplica: {word}','Apply: {word}'],
 'LinguaCheck: {count} sugerencias. Usa Tab para revisarlas.':['LinguaCheck: {count} suggeriments. Fes servir Tab per revisar-los.','LinguaCheck: {count} suggestions. Use Tab to review them.'],
 '{week} correcciones esta semana · {total} en total':['{week} correccions aquesta setmana · {total} en total','{week} corrections this week · {total} total'],
 '{host} — sin errores en el campo activo':['{host} — sense avisos al camp actiu','{host} — no suggestions in the active field'],
 '{host} — {count} avisos':['{host} — {count} avisos','{host} — {count} suggestions'],
 '«{subject}» es singular.':['«{subject}» és singular.','“{subject}” is singular.'],
 '«{subject}» es plural.':['«{subject}» és plural.','“{subject}” is plural.'],
 'La forma verbal debe concordar con «{subject}».':['La forma verbal ha de concordar amb «{subject}».','The verb form must agree with “{subject}”.'],
 'El nombre es femenino.':['El nom és femení.','The noun is feminine.'],'El nombre es masculino.':['El nom és masculí.','The noun is masculine.'],
};
export function uiLanguage():UiLanguage {
 if(preference!=='system') return preference;
 const locale=typeof chrome!=='undefined'?chrome.i18n?.getUILanguage?.():'es';
 const base=(locale??'es').split(/[-_]/)[0];return base==='ca'||base==='en'?base:'es';
}
export function setUiLanguage(language:'system'|UiLanguage):void {preference=language;}
export function t(source:string,values:Record<string,string|number>={}):string {
 const language=uiLanguage();const copy=language==='es'?source:(UI_COPY[source]?.[language==='ca'?0:1]??source);
 return copy.replace(/\{(\w+)\}/g,(token,key)=>Object.hasOwn(values,key)?String(values[key]):token);
}
const originals=new WeakMap<Node,string>();
const attributeOriginals=new WeakMap<Element,Map<string,string>>();
const titles=new WeakMap<Document,string>();
export function translateDocument(root:Document=document):void {
 const title=titles.get(root)??root.title;titles.set(root,title);
 root.documentElement.lang=uiLanguage();root.title=t(title);
 const walker=root.createTreeWalker(root.body,NodeFilter.SHOW_TEXT);
 let node:Node|null;while((node=walker.nextNode())) {
  if(node.parentElement?.closest('script,style,textarea')) continue;
  const source=originals.get(node)??node.textContent??'';originals.set(node,source);
  const trimmed=source.trim();if(trimmed) node.textContent=source.replace(trimmed,t(trimmed));
 }
 for(const element of root.querySelectorAll<HTMLElement>('[placeholder]')) {
  const attributes=attributeOriginals.get(element)??new Map<string,string>();attributeOriginals.set(element,attributes);
  const source=attributes.get('placeholder')??element.getAttribute('placeholder')??'';attributes.set('placeholder',source);element.setAttribute('placeholder',t(source));
 }
}
