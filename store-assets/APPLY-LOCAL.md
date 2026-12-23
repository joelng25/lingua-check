# Aplicar la sèrie local a main, després de revisar-la

No s'han executat aquestes ordres. La branca feat/local-engine ja conté els canvis;
aquest bloc és per aplicar el format-patch a main quan el propietari ho decideixi.
Cal Bun al PATH. El patch inclou també els quatre commits d'auditoria perquè el
main local encara no els incorpora. Si el pull ja els porta, revisar l'historial
i l'abast del patch abans de git am; no duplicar commits ni forçar conflictes.

El bloc s'atura davant de qualsevol error, inclòs un conflicte de git am, i no fa
reset automàtic. El push només té lloc si passen les comprovacions prèvies.
Publicar una versió de Web Store i la política corresponent continua sent un pas
separat del propietari.

```powershell
cd C:\Users\joeln\Documents\GitHub\lingua-check
if (git status --porcelain) { throw 'Conserva els canvis locals abans de continuar' }
git switch main
if ($LASTEXITCODE -ne 0) { throw 'No s’ha canviat de branca' }
git pull --ff-only origin main
if ($LASTEXITCODE -ne 0) { throw 'Pull fallit' }
git am --3way "C:\Users\joeln\Documents\GitHub\lingua-check\release\lingua-check-local.patch"
if ($LASTEXITCODE -ne 0) { throw 'Revisa la història i els conflictes de git am abans de continuar' }
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Instal·lació fallida' }
npm.cmd run test
if ($LASTEXITCODE -ne 0) { throw 'Tests fallits' }
npm.cmd run typecheck
if ($LASTEXITCODE -ne 0) { throw 'Typecheck fallit' }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build fallit' }
git push origin main
```
