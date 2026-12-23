const composing=new WeakSet<HTMLElement>();
export const isFieldComposing=(element:HTMLElement):boolean=>composing.has(element);
export function setFieldComposing(element:HTMLElement,active:boolean):void {
 if(active) composing.add(element); else composing.delete(element);
}
