/** Chromium exposes ShadowRoot.getSelection; fall back for ordinary DOM. */
export function selectionForElement(element:HTMLElement):Selection|null {
 const root=element.getRootNode() as Node & {getSelection?:()=>Selection|null};
 return root.getSelection?.() ?? element.ownerDocument.defaultView?.getSelection() ?? null;
}
