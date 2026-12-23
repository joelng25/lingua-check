# Validació manual pendent

Aquest protocol cobreix les proves que no es poden donar per superades amb
fixtures, arbres accessibles o esdeveniments sintètics. Usa un perfil de prova,
comptes de prova i textos sintètics; no utilitzis correus o documents personals.
Els serveis poden autosalvar/sincronitzar el seu contingut independentment de
LinguaCheck. La garantia local descriu l'extensió, no tota la xarxa del lloc.

## Editors autenticats

Comprova Gmail, un editor d'issues de GitHub i un document de Google Docs amb
el build `dist/` carregat. No enviïs missatges ni publiquis issues per provar.

1. Selecciona l'idioma de correcció i el mode fix. Escriu text correcte,
   `La finestra estan obertes` i `This are good` en els idiomes corresponents.
2. Corregeix una paraula al principi, al mig i al final d'un text de diversos
   paràgrafs. Verifica tot el text i el format abans/després.
3. Enganxa text pla i text amb format amb el porta-retalls real. Corregeix-ne
   una paraula, desfés i refés. Cal conservar paràgrafs, selecció i historial.
4. Canvia ràpidament el text, l'idioma i el camp mentre es carrega una proposta.
   Cap resposta antiga ha d'aparèixer sobre una altra paraula o camp.
5. Activa multilingüe i comprova `hello gràcies` i `I can can food` en un camp
   amb base catalana. Torna a fix i confirma que s'aplica només l'idioma triat.
6. Pausa el camp, continua escrivint, canvia de camp i reprèn el primer. Prova
   també l'expiració als 15 minuts; no ha de robar el focus d'un altre editor.
7. Marca un camp o host de Shadow DOM amb `data-private`: no s'ha de comprovar
   ni permetre l'aplicació d'una correcció pendent.

**Google Docs és només de revisió.** Cal comprovar disponibilitat i ordre de
les anotacions i alineació visual. No ha d'oferir substitució automàtica ni
alterar activació, menús o historial de Docs.

## IME del sistema

Amb un IME real disponible, inicia una composició, canvia candidats i confirma
o cancel·la. Durant la composició no hi ha d'haver subratllats nous ni aplicació
de suggeriments; després de confirmar s'ha de reprendre la comprovació.
Prova també els salts de camp i Ctrl+. durant la composició. Un
`CompositionEvent` sintètic no acredita aquesta prova.

## Lector de pantalla

Amb NVDA o un altre lector real, recorre editor, subratllats, diàleg i pausa
amb teclat. Verifica que es llegeixen la paraula, el motiu, la confiança i els
botons, que Tab permet arribar a totes les accions i que Escape retorna el
focus. Les fletxes de selecció de propostes des de l'editor no substitueixen
Tab entre botons del diàleg. Comprova els anuncis polite sense repeticions
excessives i que la interfície i els avisos segueixen ca/es/en.

## Registre

Per a cada prova, anota navegador/versió, lector o IME, idioma, tipus de camp,
passos, resultat i incidència reproduïble. No incorporis dades de comptes ni
contingut personal als logs. Una prova bloquejada per login o per l'eina s'ha
de registrar com a bloquejada, mai com a superada.

En aquesta execució, les tres entrades reals han demanat iniciar sessió. El
control natiu de Windows ha fallat a `@oai/sky list_apps`, també amb reintent i
reinicialització: `Computer Use native pipe is unavailable ... (os error 2)`.
Per tant, aquest protocol continua pendent d'execució manual.
