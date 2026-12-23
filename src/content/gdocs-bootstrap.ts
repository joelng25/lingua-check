/** MAIN world, document_start. Only requests accessible canvas annotations.
 * No commands, simulated keys, activation patching or editor-setting changes.
 * This documented integration marker may stop working when Docs changes.
 */
const DOCS_WHITELIST_ID = "oldceeleldhonbafppcapldpdifcinji";
const win = window as Window & {_docs_annotate_canvas_by_ext?: string};
win._docs_annotate_canvas_by_ext = DOCS_WHITELIST_ID;
