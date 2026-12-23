# Release review required

The existing LISTING.md, PUBLISH.md and REJECTION_FIX.md contain historical copy.
Do not treat them as verified current store configuration. See ../AUDIT.md.

Current manifest: 1.3.4; no release version bump was authorized. The current manifest name
and description differ from LISTING.md; choose the final wording before release.
`tabs` is used to read the current tab URL for the per-site control; it is not required
just to set a badge. `storage` persists preferences, statistics and session panel data;
`sidePanel` displays suggestions. There is no `scripting` permission and no explicit
Google Docs host permission. API HTTPS access is required; optional origins are only
HTTP localhost and 127.0.0.1. Remote custom HTTPS hosts are not declared optional.

Suggested factual privacy wording for the listing (owner review, not published):

ES: El texto de los campos compatibles se env?a autom?ticamente a LanguageTool o al
servidor configurado para obtener correcciones. Puede contener informaci?n personal o
comunicaciones privadas. Puedes desactivar la revisi?n globalmente o por sitio.
Las preferencias pueden sincronizarse con tu cuenta de Chrome. Los campos protegidos
se excluyen mediante filtros, que no garantizan detectar toda informaci?n confidencial.

EN: Text from supported fields is sent automatically to LanguageTool or your configured
server for corrections. It may contain personal information or private communications.
You can disable checking globally or per site. Preferences may sync with your Chrome
account. Field filters cannot identify all confidential information.

CA: El text dels camps compatibles s'envia autom?ticament a LanguageTool o al servidor
configurat per obtenir correccions. Pot contenir informaci? personal o comunicacions
privades. Pots desactivar la revisi? globalment o per lloc. Les prefer?ncies es poden
sincronitzar amb el compte de Chrome. Els filtres no detecten tota la informaci? confidencial.

Review dashboard data categories based on actual text transmission; the blanket
"PII: No" in LISTING.md is not supportable. Review private communications and other
sensitive categories. Never promise that a field filter removes sensitive prose.
Update docs/index.html after deciding policy wording: sync is not purely local;
statistics are local; panel previews/snippets use session storage; cache lives in the
worker. Automatic context detection actually uses Chrome locally, so the existing
claim that extra context is sent to LanguageTool is inaccurate. The worker sends only
`text`, language and check parameters to LanguageTool. LanguageTool sees request IP.
Do not assert retention promises on behalf of the third-party provider.

Use docs/index.html as the policy source (store/privacy-policy.html is a redirect).
Select a new version, resolve the public API automated-use restriction, and test the ZIP
in Chrome before publication. No dashboard fields or live privacy pages were changed.
