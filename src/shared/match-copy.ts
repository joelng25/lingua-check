import type {GrammarMatch} from './types';
import {t} from './i18n';
export function matchMessage(match:Pick<GrammarMatch,'rule'|'message'>):string {
 const spelling=match.message.match(/^Revisa la ortografía de: (.*)$/s);
 return spelling?t('Revisa la ortografía de: {word}',{word:spelling[1]}):t(match.message);
}
export function matchExplanation(evidence:GrammarMatch['evidence']):string {
 if(!evidence) return '';
 if(evidence.kind==='person') return t('La forma verbal debe concordar con «{subject}».',{subject:evidence.subject});
 const number=t(evidence.plural?'«{subject}» es plural.':'«{subject}» es singular.',{subject:evidence.subject});
 return number+(evidence.gender==='f'?' '+t('El nombre es femenino.'):evidence.gender==='m'?' '+t('El nombre es masculino.'):'');
}
