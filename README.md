# Sense fons

Web en català per eliminar automàticament el fons d’una imatge. HTML, CSS i JavaScript modern (mòduls ES), sense frameworks, backend, claus d’API ni eines de compilació.

## Posada en marxa

Descomprimeix `sense-fons.zip`. Obre la carpeta amb VS Code i executa **Open with Live Server** sobre `index.html`.

Si tens Python instal·lat, també pots obrir un terminal dins de la carpeta i executar:

```sh
python -m http.server 8000
```

A Windows també pots fer servir `py -m http.server 8000`; a Linux, `python3 -m http.server 8000`. Visita **http://localhost:8000**.

Per publicar-la, copia tots els fitxers i la carpeta `vendor` al teu allotjament estàtic HTTPS (Apache, GitHub Pages, etc.). No cal Node.js, npm ni PHP. Cal servir `.js` i `.mjs` amb un tipus MIME JavaScript correcte, habitualment `text/javascript`.

**No obris `index.html` amb doble clic (`file://`)**: els mòduls ES i el Worker necessiten un servidor HTTP/HTTPS. En un mòbil, fes servir un allotjament HTTPS accessible des del dispositiu.

## Ús

1. Fes clic a **Tria una imatge** o arrossega-la al requadre Original.
2. Prem **Treu el fons**. La primera vegada es descarreguen el model i el motor. Un popup explica cada fase i mostra el progrés de cada recurs; desapareix automàticament quan tots els recursos estan preparats, abans de retallar la imatge. Pots cancel·lar-lo amb el botó o amb Esc. Si el motor ja està carregat en aquesta sessió, no torna a aparèixer.
3. Compara les dues vistes. Si cal, prem **Retoca les vores** per esborrar o restaurar fragments amb el pinzell. Els botons de transparència, blanc i negre només canvien el fons de vista prèvia.
4. Prem **Descarrega PNG**.

`foto.jpg` es desa com `foto_sense_fons.png`. `foto.vacances.webp` es desa com `foto.vacances_sense_fons.png`. La sortida sempre és PNG, perquè conserva transparència. El navegador pot afegir un número si ja existeix una descàrrega amb el mateix nom.

El botó **Canvia la imatge** permet començar amb un altre fitxer. **Cancel·la** atura i destrueix el Worker de càlcul; després pots repetir el procés. No es descarrega automàticament cap resultat abans de prémer el botó.

## Ajuda dels controls a la web

Sota la taula de treball hi ha l’apartat desplegable **Ajuda dels controls: ratolí, dits i teclat**, disponible fins i tot abans de carregar una imatge. Els enllaços **Ajuda: ratolí, dits i teclat** de l’editor i **Ajuda dels controls** del peu obren aquest mateix apartat.

Explica el clic i l’arrossegament per pintar, el moviment amb un dit o amb dos dits, espai + arrossegar, el botó central, el rectangle de retall i com desplaçar la pàgina en mòbil. També inclou el zoom amb els botons +/−, desfer i refer, les dreceres de teclat i com enfocar la vista sense fer cap traç. El gest de dos dits mou la imatge; el zoom de l’editor no es controla amb pinça ni amb la rodeta.

## Pinzell de retoc manual

Després de treure el fons, prem **Retoca les vores**. El pinzell funciona amb ratolí, llapis i dit, directament sobre el resultat.

- **Esborra**: redueix l’opacitat fins a fer transparents les restes de fons.
- **Restaura**: recupera els píxels de la imatge original, respectant la transparència que ja tenia. També recupera el fons si hi passes el pinzell.
- **Mida**: diàmetre de 2 a 300 píxels de la imatge; el cercle indica la mida sobre la vista ampliada amb ratolí.
- **Suavitat**: 0% per a una vora dura i fins a 100% per a una vora difuminada. Repassar una zona reforça l’efecte.
- **Zoom**: d’1× a 8× respecte a la vista enquadrada. **Mou la imatge** és sempre visible i permet arrossegar la imatge ampliada, independentment del pinzell. També pots mantenir espai mentre arrossegues, fer servir el botó central del ratolí o arrossegar amb dos dits en una pantalla tàctil. Les tecles de direcció mouen la vista quan té el focus. Amb zoom i el pinzell desactivat, arrossegar també mou la imatge. Hi ha marge addicional per situar les vores dins de la vista. **Enquadra** retorna a la vista completa.
- **Desfés / Refés**: un pas per traç. Es conserven entre 2 i 10 passos segons les dimensions per limitar la memòria. Amb la vista enfocada també pots fer Ctrl+Z i Ctrl+Maj+Z (Cmd al Mac).
- **Retall inicial**: torna al resultat automàtic de la IA; aquesta acció també es pot desfer.
- **Acaba el pinzell**: desactiva el pinzell i conserva tots els canvis. Per desplaçar la pàgina amb el dit, torna a 1× i desactiva també «Mou la imatge» o llisca fora de la imatge.

La descàrrega exporta el contingut actual del llenç, amb els retocs i sense el fons de vista prèvia. El nom continua sent `nom_sense_fons.png`. Carregar una altra imatge o tornar a prémer **Treu el fons** substitueix el resultat i el seu historial. Els retocs es mantenen només durant la sessió.

## Retallar la imatge

1. Prem **Retalla**, al costat de les eines de pinzell i moviment. La vista s’enquadra perquè puguis veure tota la imatge actual.
2. Arrossega un rectangle sobre la imatge amb el ratolí o el dit. També pots introduir **Esquerra**, **Dalt**, **Amplada** i **Alçada** en píxels, respecte a la imatge actual. Pots dibuixar un altre rectangle per substituir la selecció.
3. Prem **Aplica el retall**. El resultat i les dimensions del PNG s’actualitzen. **Cancel·la el retall** o Esc descarten la selecció pendent.
4. Continua retocant amb el pinzell o descarrega. El PNG conté només la zona retallada, amb transparència i tots els retocs.

El retall s’afegeix a l’historial de **Desfés / Refés**. Tornar al **Retall inicial** recupera tant les dimensions com la transparència inicials del resultat de la IA; també es pot desfer. Els píxels exclosos es mantenen internament durant la sessió per poder recuperar-los. El pinzell només modifica la zona del retall actual.

La mida de la descàrrega es mostra sota les eines. El nom continua sent `nom_sense_fons.png`. Si hi ha una selecció de retall pendent, cal aplicar-la o cancel·lar-la abans de descarregar. El zoom i el desplaçament només afecten la vista; no canvien la resolució ni la zona exportada.

## Prestacions i límits

- Tema fosc per defecte i tema clar. La preferència queda a `localStorage`; si l’emmagatzematge està bloquejat, el canvi encara funciona durant la sessió.
- Disseny adaptable a ordinador, tauleta i mòbil; botons accessibles amb teclat, estats anunciats i focus visible.
- Entrada JPG/JPEG, PNG, WebP i AVIF, segons la compatibilitat del navegador, fins a 30 MiB per fitxer. Una imatge cada vegada. No s’admeten SVG, HEIC ni animacions.
- Sortida amb la mateixa proporció i dimensions de treball. Per evitar un consum excessiu de memòria, el costat més llarg es limita a **2.560 px**. Les dimensions de sortida es mostren abans de processar. Si cal canviar aquest límit, edita `MAX_SIDE` a `app.js`.
- Es rebutgen imatges de més de 60 megapíxels després de descodificar-les. La descodificació inicial també pot consumir molta memòria: en mòbils convé partir de fitxers petits.
- La imatge es normalitza a PNG abans del processament, respectant l’orientació que aplica el navegador. No es conserven les metadades EXIF.
- El retall respecta l’alfa que ja tenia l’original. No augmenta la resolució de la imatge.
- La IA pot equivocar-se amb cabells, transparències, diversos subjectes, ombres o fons complexos. Pots corregir el resultat amb el pinzell de retoc manual.
- Límit de 5 minuts per operació, amb cancel·lació i missatge d’error. No hi ha un percentatge global fictici: durant la descàrrega es mostra el progrés de cada recurs, i durant la inferència un indicador indeterminat.

## Privacitat i Internet

Aquesta explicació també es mostra a la pàgina, sota «Alguns consells per a un bon resultat».

Les fotografies i els resultats es processen localment amb un Web Worker; el codi de l’aplicació no els envia a cap servidor. No hi ha analítica ni comptes d’usuari. Les imatges no es desen a `localStorage`.

**Autònoma no vol dir completament fora de línia.** Els fitxers de la interfície i les biblioteques JavaScript s’inclouen al ZIP, però el model d’IA i els fitxers WebAssembly es descarreguen de `staticimgly.com` quan prems Treu el fons. El model petit ocupa aproximadament 44,3 MB, i el motor uns 11,8 MB addicionals. El proveïdor rep les peticions normals de descàrrega d’aquests recursos, no la fotografia.

El navegador pot reutilitzar recursos de la memòria cau; no es garanteix funcionament sense connexió. El Worker reutilitza el model entre imatges mentre no es cancel·li ni es tanqui la pàgina.

## Fitxers

| Fitxer | Funció |
| --- | --- |
| `index.html` | Estructura, controls i ajuda |
| `styles.css` | Temes, disseny i adaptació de pantalla |
| `theme.js` | Restaura el tema abans de pintar la pàgina |
| `app.js` | Selecció, validació, vista prèvia, estat i descàrrega |
| `editor.js` | Interacció del pinzell, vista, historial i exportació del retoc |
| `brush-core.js` | Operacions compartides sobre la transparència |
| `worker.js` | Inferència en segon pla i composició de la transparència |
| `icon.svg` | Icona local |
| `vendor/` | Biblioteques amb versions fixades i llicències |
| `README.md` | Aquest document |

La lògica comuna d’estat, controls, URLs, errors i selecció de fitxer es reutilitza. Els esdeveniments de càrrega per clic i arrossegament criden la mateixa funció. No hi ha dues implementacions separades de l’editor per a mòbil i ordinador.

## Motor i dependències

- **@imgly/background-removal 1.7.0**, model `small` / `isnet_quint8`, execució CPU amb WebAssembly. [Projecte i font original](https://github.com/imgly/background-removal-js).
- **onnxruntime-web 1.21.0**, distribució ESM `ort.wasm.min.mjs`. [Projecte original](https://github.com/microsoft/onnxruntime).
- No s’utilitzen CDN de fonts, CSS ni frameworks.

`vendor/background-removal.mjs` prové de la distribució oficial 1.7.0. Única adaptació: els dos especificadors d’importació dinàmica d’ONNX s’han canviat per `./ort.wasm.min.mjs`, per resoldre la dependència local sense bundler ni import maps. Aquesta distribució de l’aplicació només utilitza CPU; no activis `device: 'gpu'` sense incorporar la distribució ONNX corresponent. La biblioteca inclou `lodash-es`, `ndarray` i `zod` en el seu fitxer distribuït; es conserven els avisos i `ThirdPartyLicenses.json`.

Requereix un navegador recent amb mòduls ES, Workers de mòdul, WebAssembly, `createImageBitmap` i `OffscreenCanvas`. La interfície comprova aquestes capacitats abans d’iniciar la inferència. No necessita WebGPU ni cap GPU determinada. Sense aïllament d’origen, ONNX pot reduir el nombre de fils; la web no exigeix capçaleres COOP/COEP.

### Allotjar també el model

Per reduir la dependència del CDN, descarrega el paquet oficial de recursos de la mateixa versió:

https://staticimgly.com/@imgly/background-removal-data/1.7.0/package.tgz

Extreu `package/dist/` en una carpeta pública, per exemple `models/`, i afegeix a la configuració de `removeBackground` dins de `worker.js`:

```js
publicPath: new URL('./models/', import.meta.url).href,
```

Conserva `resources.json` i els fragments referenciats. El paquet complet inclou altres models i pot ser força gran. Cal continuar servint l’aplicació per HTTP/HTTPS. Aquesta configuració no incorpora per si sola una PWA o una memòria cau fora de línia.

## Resolució de problemes

- **La pàgina es veu però els botons no funcionen:** comprova que no l’has oberta amb `file://` i que `app.js` i `.mjs` se serveixen amb el MIME correcte.
- **La primera descàrrega falla:** comprova la connexió i que el navegador o la xarxa permetin `staticimgly.com`.
- **El procés és lent:** mantén la pestanya oberta. Prova una imatge més petita i tanca altres pestanyes que consumeixin memòria.
- **Format no llegible:** converteix l’original a PNG o JPEG.
- **Veus quadrets al resultat:** representen transparència; no s’incorporen al PNG.

## Llicència i codi font

El codi d’aquesta aplicació es distribueix sota **AGPL-3.0**, en coherència amb el motor d’IMG.LY. El text de la llicència és a `vendor/IMG-LY-LICENSE.md`; ONNX conserva la seva llicència MIT a `vendor/ONNX-LICENSE.txt`. Els altres avisos són a `vendor/ThirdPartyLicenses.json` i als fitxers de les biblioteques.

L’enllaç **Codi font** de la web descarrega el mateix projecte. Si publiques una versió modificada, actualitza també `sense-fons.zip` perquè contingui el codi d’aquella versió (sense incloure el ZIP dins de si mateix). Els fitxers HTML, CSS i JS de l’aplicació són la font editable i no requereixen compilació.
