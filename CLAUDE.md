# Givre

Inventaire de congélateur, multi-foyers. Règle d'or : ajouter ou sortir un produit prend moins de 5 secondes.
Les stories et leurs critères d'acceptation sont dans les issues GitHub, un jalon par étape.

## Architecture

```
navigateur ──> Traefik (HTTPS, en production) ──> serveur Nuxt (service front) ──> API Symfony (service app, port interne 8080) ──> PostgreSQL
```

- `back/` : PHP 8.5, Symfony 8, API Platform, Doctrine, FrankenPHP.
- `front/` : Nuxt 4 en SPA (`ssr: false`), TypeScript, Tailwind 4. Le serveur Nuxt tourne aussi en production : il sert la page et les routes de `server/`.
- `mobile/` : appli Flutter pour iPhone et Android, une version réduite du site. Voir « Appli mobile ».
- `compose.yaml` est commun ; `compose.override.yaml` s'ajoute en développement, `compose.prod.yaml` en production.
- **En production, seul `front` est joignable**, par le réseau de Traefik ; aucun service ne publie de port. L'API est sur `api`, la base sur `donnees`, deux réseaux sans accès à Internet. Un service qui appelle l'extérieur prend aussi `sortie`. Mode d'emploi du serveur : `docs/mise-en-ligne.md`.
- Le réseau de Traefik est partagé avec d'autres sites : `front` y joint l'API par `givre-api`, un nom qu'aucun autre projet n'utilise, et non par `app`.
- `compose.prod.yaml` ne construit rien : la CI publie sur `ghcr.io/oipnet/` les images qu'elle vient d'essayer, à chaque commit de `main`. `compose.build.yaml` les construit sur place.
- Le service `backup` enregistre la base chaque jour (`deploy/backup.sh`). Une donnée gardée hors de PostgreSQL ne serait pas sauvegardée.

## Commandes

Tout tourne dans Docker : `docker compose up --build`, puis <http://localhost:8080>. L'API et sa documentation sont sur <http://localhost:8081/api/docs>. Les emails envoyés arrivent dans Mailpit, sur <http://localhost:8025>.
Ces ports se changent dans `.env` à la racine (modèle : `.env.example`), jamais dans `compose.override.yaml`.
Au démarrage, `app` installe les dépendances Composer et passe les migrations ; `front` installe les dépendances pnpm.

| Contrôle | Commande |
| --- | --- |
| Tout le back | `docker compose exec app composer check` |
| PHPUnit | `docker compose exec app composer test` |
| Un seul test | `docker compose exec app vendor/bin/phpunit --filter NomDuTest` |
| PHPStan (niveau max) | `docker compose exec app composer phpstan` |
| PHP-CS-Fixer | `docker compose exec app composer cs` (corriger : `composer cs:fix`) |
| Tout le front | `docker compose exec front pnpm check` |
| Vitest | `docker compose exec front pnpm test` |
| ESLint | `docker compose exec front pnpm lint` (corriger : `pnpm lint:fix`) |
| Types | `docker compose exec front pnpm typecheck` |
| Playwright | `cd front && pnpm install && pnpm exec playwright install chromium && pnpm e2e` |

Playwright tourne sur la machine, pas dans un conteneur, et vise l'application déjà démarrée. `BASE_URL` change l'adresse visée, `CHROMIUM_PATH` le navigateur utilisé, `MAILPIT_URL` la boîte où lire les emails.

Migration après un changement d'entité : `docker compose exec app php bin/console doctrine:migrations:diff`, puis `doctrine:migrations:migrate`.

L'intégration continue (`.github/workflows/ci.yml`) lance ces contrôles à chaque pull request. Playwright y vise les images de production.

## Règles du front

1. **Les pages n'assemblent que des composants UX.** Dans `app/pages/`, seulement des composants `Ux*` de `app/components/ux/` : pas de balise HTML, pas de `class` ni de `style`, pas de bloc `<style>`. `<template>` est permis. La règle ESLint `givre/pages-ux` (`front/eslint/pages-ux.ts`) le vérifie. S'il manque un composant, le créer dans `components/ux/` et l'ajouter à la page de démonstration `/composants`, qui les montre tous.
2. **Tailwind pour la mise en forme, un minimum de CSS écrit à la main.** `app/assets/css/main.css` contient le thème, clair et sombre, la variante `moities:`, et rien d'autre tant que Tailwind suffit. Utiliser les couleurs du thème (`bg-fond`, `text-encre`, `bg-action`…), jamais une couleur en dur.
3. **Le navigateur n'appelle jamais Symfony.** Il appelle une route de `server/api/`, qui appelle Symfony avec `symfony()` (`server/utils/symfony.ts`), au nom de la personne connectée. `symfonyPublic()` ne sert qu'à l'inscription et à la connexion. L'adresse de Symfony est dans `runtimeConfig` (`NUXT_SYMFONY_URL`), hors de `public`. Le port de l'API n'est pas publié en production.
4. **La logique de synchronisation et le parseur de dictée ne dépendent pas de Vue.** Ils vont dans `app/lib/`, où ESLint refuse les imports de Vue et de Nuxt. Les tests sont dans `tests/`.

Le téléphone d'abord, puis le grand écran (à partir de `lg`, 1024 px). La mise en page large est dans les composants : la page choisit `disposition` sur `UxEcran` (`colonne`, `large` ou `moities`), range ses blocs dans `UxColonnes`, et n'utilise `UxSelonEcran` que si le contenu lui-même diffère. Sur l'accueil, `UxBarreAction` est posé deux fois : en bas pour le téléphone, dans l'en-tête pour l'ordinateur. La variante Tailwind `moities:` vise un écran en deux moitiés. `e2e/grand-ecran.spec.ts` est joué sur ordinateur, les autres parcours sur téléphone.

Une page exige une connexion, sauf si elle est dans la liste de `app/utils/public-pages.ts`. La page demandée sans session se rouvre après la connexion (`app/lib/return-address.ts`) : elle est gardée 30 minutes sur l'appareil, car le lien de l'email s'ouvre dans un autre onglet. Un formulaire utilise `useSubmission()`, qui range les erreurs de Symfony par champ. Un bouton qui range ou sort puis ferme son écran prend `once` : un double appui, courant avec des gants, compterait deux fois (`e2e/double-appui.spec.ts`).

Une page qui montre un foyer porte `middleware: 'household'` : sans foyer, l'assistant (`/bienvenue`) s'ouvre. `useHousehold()` donne le foyer courant, `useFreezers()` ses congélateurs.

L'ajout passe par la recherche de l'accueil (`/?q=…`), puis par `/ajouter?nom=…`. La recherche reste dans `pages/index.vue` : changer de page fermerait le clavier de l'iPhone. `app/lib/suggestions.ts` devine la catégorie et l'emplacement, `app/lib/draft.ts` décrit le produit en cours d'ajout. « 6 steaks » dans le champ range six unités : `readQuantity()` sépare le nombre du nom.
La même recherche répond à « est-ce qu'on en a ? » : `app/lib/search.ts` choisit les lignes, les filtres et la phrase de réponse. Un filtre qui cache le produit cherché ne doit jamais faire répondre « non ».

### Scan

- `/scanner` lit un code (`UxLecteur`), puis propose « Sortir » et « Ranger ». `UxLecteur` prend une liste de `formats`, `qr_code` compris, et ignore les codes que `accepte` refuse : un emballage porte souvent un QR code publicitaire à côté de son code-barres. `createCodeReader()` (`app/utils/code-reader.ts`) utilise `BarcodeDetector` s'il connaît ces formats, sinon ZXing, dont le fichier `.wasm` est servi par Givre et gardé par le service worker.
- La caméra en direct demande HTTPS, sauf sur `localhost`. Sans elle, `UxLecteur` propose de photographier le code.
- **La mémoire des produits scannés, ce sont les articles** : le dernier qui porte ce `barcode` donne nom, catégorie, poids et tiroir (`describeScan()`, `app/lib/scan.ts`), sur tous les téléphones du foyer et sans réseau. Il n'y a pas de table à part. Corriger le nom ou la catégorie d'un lot corrige donc aussi les autres lots du même code (`sameProduct()`).
- Un code est gardé à 8 ou 13 chiffres, clé vérifiée (`readBarcode()`).
- « Sortir » prend le lot congelé le plus tôt, tous tiroirs confondus, puis le suivant (`planExit()`), alors que « −1 » prend le plus urgent de sa ligne.
- Un code nouveau passe par `server/api/products/[code].get.ts`, qui interroge Open Food Facts (`server/utils/open-food-facts.ts`) : `GET https://world.openfoodfacts.org/api/v2/product/{code}.json?fields=…`. Champs lus : `status` (1 si le produit existe), `product_name_fr`, `product_name`, `categories_tags`, `product_quantity`, `product_quantity_unit`. Limite annoncée : 15 lectures par minute et par adresse IP, celle du serveur.

### Dictée

- `/dicter` sur téléphone, `/?dictee` dans le volet sur grand écran : `UxEcranDictee` écoute (`app/utils/speech.ts`), ou laisse écrire, fait analyser la phrase, puis montre ce qui entre et ce qui sort. Rien n'est enregistré avant « Tout ranger », qui écrit tout en une fois (`settle()` de `useItems()`) et s'annule en une fois.
- L'écoute demande HTTPS, sauf sur `localhost`, et souvent du réseau. Chaque panne mène au champ de texte, avec sa raison.
- `app/lib/dictation.ts` complète la réponse du serveur avec le stock : un nom déjà connu du foyer passe avant celui de Claude, et une sortie prend le lot le plus ancien de l'endroit dit, puis des autres. Un nom qui ne correspond à rien est montré, et ne sort rien.
- Sans réseau, la phrase va dans la table `sentences` de l'appareil et sur l'accueil (`UxPhraseEnAttente`). `readKept()` l'analyse après une synchronisation réussie ; la personne vérifie toujours avant de ranger.
- Aucun test n'appelle Claude : `answerDictation()` et `fakeSpeech()` (`e2e/helpers.ts`), `FakeClaude` côté Symfony.

### Ajout par photo

- `/photo` sur téléphone, à côté du scan (`UxModesCamera`), `/?photo` dans le volet sur grand écran, où l'on dépose une image : `UxEcranPhoto` photographie ses courses ou un tiroir, montre les produits reconnus, puis range tout en une fois, avec « Annuler ». Rien n'est enregistré avant ce bouton. Les règles sont dans `app/lib/photo.ts`.
- **Givre ne garde pas la photo.** L'appareil la réduit (`READING_SIDE`, assez grand pour lire les étiquettes), ce qui retire ses métadonnées, le serveur la passe à Claude sans l'enregistrer, et l'appareil l'oublie au rangement.
- Un produit que la photo ne permet pas de nommer est montré en premier, et n'est pas rangé sans nom. « Il y en a déjà 4 » évite de compter deux fois un tiroir photographié.
- `freezable` à `false` met un produit dans « Pas au congélateur », sauf si le foyer l'a déjà congelé (`goesToFreezer()`).
- Sans réseau, la photo va dans la table `photos` de l'appareil et sur l'accueil (`UxPhotoEnAttente`, puis `/photo?gardee=…` ou `/?photo=…`). `readKept()` de `usePhotos()` la lit après une synchronisation réussie, et attend cinq minutes après une panne ; la personne vérifie toujours avant de ranger.
- `useCamera()` ouvre la caméra pour le scan et pour la photo.
- Aucun test n'appelle Claude : `answerPhotos()` (`e2e/helpers.ts`), `FakeClaude` côté Symfony.

### Idées de repas

- `/repas` sur téléphone (`?idee=…` pour une recette), `/?repas` dans le volet sur grand écran : `UxEcranRepas` attend, montre trois idées, puis une recette et ce qu'elle sort du stock, en une fois et avec « Annuler ». Rien ne sort avant ce bouton.
- **L'appareil envoie son stock** (`mealRequest()`, `app/lib/meals.ts`) : des sorties peuvent encore être dans sa file. Un produit y est cumulé sur tous les tiroirs, et retrouvé ensuite par son nom.
- Les dernières idées sont dans la table `meals` de l'appareil. Celles du jour se remontrent sans nouvel appel, qui est payant ; sans réseau, les plus anciennes restent lisibles. Une idée dont un produit n'est plus en stock disparaît.
- `quantity` à 0 veut dire « sac ou boîte entamés, qui restent au congélateur ». `perPerson` permet de changer le nombre de personnes sans redemander.
- Aucun test n'appelle Claude : `answerMeals()` (`e2e/helpers.ts`), à poser avant d'ouvrir l'appli, comme toute route simulée : une fois le service worker en place, Playwright peut ne plus voir les demandes.

### Liste de courses

- `/courses` sur téléphone (`?ranger` pour ranger le panier), `/?courses` dans le volet sur grand écran : `UxEcranCourses`, avec `useShopping()`. Les règles sont dans `app/lib/shopping.ts`.
- **Une ligne (`ShoppingLine`) par nom de produit**, réunie au stock par `shoppingKey()`, le nom au singulier et sans accents. Des lignes enregistrées portent cette clé : ne pas changer son calcul. Le serveur la compare sans la calculer.
- **Ce qui manque se calcule sur l'appareil** : minimum (« Garder au moins », sur la fiche) moins le stock de tous les congélateurs. `quantity` à `null` veut dire « ce qui manque » ; un nombre est un choix de la personne, et fige aussi ce qu'on a pris dans le panier.
- Retirer un produit sous son minimum écrit `dismissedAt` : il revient au mouvement suivant.
- **Ranger un produit, par n'importe quel écran, le retire de la liste** (`settle()` de `useItems()`), et « Annuler » l'y remet. S'il en manque encore, il y reste.
- Une ligne n'est jamais supprimée. Le changement `shopping.update` passe par la file ; pour chaque champ, le dernier modifié gagne. `SyncResponse.shopping` porte toujours toutes les lignes.
- Au rangement, un produit que le foyer a déjà congelé retourne à sa place ; les autres sont « Pas au congélateur » : Givre ne connaît ni le frigo ni les placards.

### Hors ligne

L'appli lit et écrit d'abord sur l'appareil, dans IndexedDB (Dexie, `app/lib/local.ts`) ; le serveur suit.

- `LocalStore` garde à part la copie des données du serveur et la file des changements. L'écran montre la file rejouée sur la copie (`app/lib/replay.ts`) : il n'y a rien à défaire après un échec ou un refus.
- **Un article, un stock, la liste de courses ou un format d'étiquettes ne se modifie qu'en ajoutant un changement à la file**, avec `settle()`, `move()`, `update()` et `note()` de `useItems()`. Ils n'attendent pas le serveur. Congélateurs, membres et photos se modifient en ligne seulement ; `useFreezers()` et `useProduct()` envoient d'abord la file.
- **La liste des articles ne se lit que par la synchronisation** (`useSync()`, moteur dans `app/lib/sync.ts`). Une autre lecture contiendrait des changements encore dans la file, qui seraient comptés deux fois.
- `load()` rend la main tout de suite si l'appareil a déjà une copie. `sync()` attend le serveur et échoue sans réseau. Un envoi raté est repris seul, au retour du réseau ou après un délai.
- Le compte vient de l'appareil : une session refusée (401) renvoie à la connexion sans effacer la file. Se déconnecter efface tout, comme se connecter avec un autre compte.
- Un changement refusé quitte la file et devient un avis sur l'accueil.
- Changer les tables de `Database` demande une nouvelle `version()` de Dexie : des téléphones ont l'ancienne, avec des changements à envoyer.

`useUndo()` propose « Annuler » sur l'accueil après une action, et `useExit()` sort une unité (« −1 »).

Chaque ajout crée un article, qui garde ses dates : c'est un lot. Les écrans ne montrent pas les lots mais des lignes (`StockLine`, `app/lib/stock.ts`), une par produit et par emplacement, avec le total. « −1 » sort du lot le plus urgent (`lots[0]`).

`app/lib/sync.ts` échange avec le serveur : `createSynchronizer(store, send)` envoie la file par `server/api/households/[id]/sync.post.ts` et enregistre la réponse. Un envoi qui échoue se refait tel quel, sans rien compter deux fois.

La fiche (`/produits/{id}`) montre une ligne à partir de l'identifiant d'un de ses lots, avec `useProduct()`. `/historique?produit={id}` montre les mouvements de tous ses lots, et `/historique` ceux du foyer (`useHistory()`, `app/lib/history.ts`).

Sur grand écran, l'accueil ouvre la fiche (`/?produit=…`) et le rangement (`/?nom=…`) dans un `UxVolet`, à côté du stock. `UxEcranProduit` et `UxEcranRangement` servent donc à la fois au volet et aux pages du téléphone : `UxEcran` et `UxEntete` s'adaptent au volet qui les contient.

### Semaine

- `/verification` demande si cinq produits sont toujours là, `/resume` montre la semaine. Les notifications ouvrent ces adresses : ne pas les changer.
- `CheckContent` et `SummaryContent` (`back/src/Notification/`) annoncent ces pages. `CheckContent` reprend le nombre et la durée de `check.ts` : les changer ensemble.
- `app/lib/check.ts` choisit les produits : ceux que personne n'a touchés ni vérifiés depuis le plus longtemps. Les cinq valent pour tout le foyer, sur six jours glissants. `useCheck()` pose les questions.
- Une réponse écrit `checkedAt` sur chaque lot de la ligne, avec une correction si le compte est faux (`check()` de `useItems()`). « Revenir au précédent » défait les deux par des changements inverses.
- `movedAt` est l'heure du dernier mouvement, calculée par `StockReader`. Comme `checkedAt`, il peut manquer sur un appareil qui garde d'anciens articles.
- Le résumé (`app/lib/week.ts`) se calcule sur l'appareil, à partir de ses mouvements. Une correction en moins compte comme une sortie ; un ajout ou une sortie annulés ne comptent pas.

Une page charge ses données par un composable (`app/composables/`). Les types échangés entre `server/` et `app/` sont dans `shared/types/`.

### Étiquettes

- `app/lib/label-formats.ts` calcule la place des étiquettes et vérifie les réglages, `app/lib/labels.ts` met en page une étiquette, `app/lib/pdf.ts` écrit le PDF. Tout est en millimètres, et rien ne demande de réseau.
- **On imprime un PDF, pas la page** : c'est le seul moyen d'avoir des dimensions justes partout. Sur téléphone, il part par le menu de partage ; sur ordinateur, il s'ouvre dans un onglet. `drawLabel()` dessine l'aperçu et l'impression : les deux ne peuvent pas différer.
- Le QR code porte `labelAddress()` : l'origine, `/E/`, puis l'identifiant de l'article en 26 caractères, tout en majuscules. Des étiquettes collées restent des mois au congélateur : cette forme doit toujours pouvoir se lire. `readLabelAddress()` ignore le domaine.
- Un QR code scanné, dans Givre ou par l'appareil photo (`pages/e/[code].vue`), ouvre `/produits/{id}?etiquette`. « Sortir 1 » compte alors dans le lot étiqueté, que la personne tient en main, et non dans le plus urgent.
- L'étiquette d'un autre foyer et celle d'un article qui n'existe pas donnent la même réponse. La fiche ne la montre qu'après une synchronisation : l'article peut venir d'un autre téléphone.
- Les réglages (`/etiquettes`) appartiennent au foyer. Ils passent par la file, avec le changement `labelFormat.update` ; le serveur ne garde que ceux que le foyer a changés, les valeurs par défaut sont dans `DEFAULT_FORMATS`. Leurs bornes sont aussi dans `SheetFormat` et `ThermalFormat` : changer les deux.

## Application installée

- `@vite-pwa/nuxt` (bloc `pwa` de `nuxt.config.ts`) écrit le manifeste et le service worker. **Le service worker ne garde que l'appli** : page, scripts, styles, police, icônes, lecteur de codes. Il ne touche jamais à `/api/` : les données hors ligne vont dans IndexedDB.
- Une nouvelle version ne s'applique jamais seule : `useAppUpdate()` l'annonce sur l'accueil, où rien n'est en cours de saisie, et recharge quand la personne touche « Mettre à jour ». Un téléphone peut donc garder un ancien front plusieurs jours : une route de `server/` doit continuer à le servir.
- Le service worker n'existe pas avec `nuxt dev`, et demande HTTPS, sauf sur `localhost`. Pour l'essayer, voir « Essayer l'appli installée » dans le README.
- Sur iPhone, l'appli installée ne partage pas les cookies de Safari, où s'ouvrent les liens des emails. `/connexion/lien` propose donc d'y copier le lien, à coller dans l'appli (`UxLienEnvoye`). `isIphoneApp()` et `isIphoneBrowser()` (`app/utils/device.ts`) font la différence.
- Le service worker s'écrit dans `front/service-worker/sw.ts`.
- Les PNG `givre-…` de `public/icones/` sont des rendus de `givre.svg`, et les `raccourci-…` des icônes de `UxIcone`, en blanc sur le bleu de l'appli : les refaire si le dessin change.
- `shortcuts` du manifeste donne les raccourcis d'un appui long sur l'icône. Android montre les trois premiers, l'iPhone aucun.

## Notifications

- Chaque membre a un rappel de chaque type (`Reminder`, `ReminderType`), créé avec lui. `nextAt` est l'heure du prochain envoi, calculée dans le fuseau de la personne (`User::getTimeZone()`), et vide si le rappel est désactivé.
- Le service `reminders` de `compose.yaml` lance `app:reminders:send` chaque minute. L'envoi suivant est prévu avant d'envoyer : une panne fait perdre un rappel, jamais le répéter.
- **Le texte d'un type est une classe qui implémente `ReminderContent`**, trouvée par Symfony. `compose()` rend `null` s'il n'y a rien à dire, et rien n'est envoyé. Un type sans classe n'est ni envoyé ni proposé dans les réglages.
- `ReminderExtension` ne montre à chacun que ses propres rappels. Un réglage passe par `PlanReminderProcessor`, qui recalcule `nextAt`.
- « À finir » suit la même règle que le filtre de l'accueil : `SOON_DAYS` existe dans `app/lib/stock.ts` et dans `ToFinishContent`.
- `PushSender` écrit aux seuls services d'envoi des navigateurs, listés dans `NewPushSubscription`, et supprime un abonnement expiré (404 ou 410).
- `useNotifications()` abonne l'appareil au toucher d'un bouton de « Notre foyer », jamais à l'ouverture, puis renvoie l'abonnement et le fuseau à chaque ouverture.
- Sans clés VAPID (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`), l'appli marche sans notifications. Les tests créent les leurs.

## Appli mobile

- `mobile/README.md` dit comment la lancer, comment elle est construite et où en sont les étapes. Contrôles, dans `mobile/` : `dart format`, `flutter analyze`, `flutter test`. La CI (`.github/workflows/mobile.yml`) construit pour Android et essaie sur un simulateur d'iPhone.
- **Elle appelle les routes de `server/`, comme le site, jamais Symfony**, avec les mêmes cookies de session. Un ancien téléphone garde une ancienne appli : ne pas changer le sens d'une de ces routes.
- Elle lit le stock en ligne (`GET …/items` et `…/freezers`), sans copie sur l'appareil. **Un stock ne se modifie que par `StockRepository.move()`** (`POST /movements`) : la file, en mémoire, ne fait qu'un échange à la fois et renvoie un mouvement avec le même identifiant. `lib/domain/stock.dart`, `deadline.dart` et `text.dart` reprennent les règles de `front/app/lib/stock.ts` et `text.ts` : les changer ensemble.
- Un écran écoute son view model, qui appelle un repository, qui appelle `GivreApi`. Un écran n'appelle jamais `GivreApi`.
- Les règles Tailwind et `Ux*` ne valent que pour le site. Ici, les composants sont dans `lib/ui/widgets/`, et les couleurs, sous leurs noms du site, dans `GivreColors`.
- Ce code doit rester facile à relire et à expliquer : une étape par pull request, peu de dépendances, et rien qui ne serve pas encore.

## Règles du back

- Tout est fermé par défaut : une route publique se déclare dans `access_control` (`config/packages/security.yaml`).
- **Toute donnée d'un foyer est une entité qui implémente `HouseholdOwned`.** `HouseholdExtension` limite alors chaque lecture, modification et suppression aux foyers de la personne connectée ; le reste répond 404. Ce filtre ne couvre pas une requête Doctrine écrite à la main dans un provider ou un processor : la limiter soi-même.
- `HouseholdIsolationTest` parcourt toutes les opérations de l'API et échoue tant qu'une nouvelle ressource n'a pas d'exemple dans `createHouseholdData()`, ou une création de corps dans `creations()`.
- Les ressources de l'API sont dans `src/ApiResource/` ou `src/Entity/`, leurs providers et processors dans `src/State/`.
- Une création sous un parent (`POST /households/{householdId}/freezers`) prend `ParentProvider` comme provider : un parent d'un autre foyer répond 404. Son corps est une classe `New…` de `src/ApiResource/`.
- Un congélateur a toujours au moins un emplacement, et un article se range dans un emplacement. `Positioned` gère l'ordre : `PATCH {"position": n}`. Retirer un emplacement ou un congélateur où il reste des articles répond 409 tant que `?moveTo=` ne dit pas où les mettre (`ItemRelocator`).
- **Le stock est la somme des mouvements**, dont la quantité est signée (sortie : -1). Il n'est enregistré nulle part et ne se modifie qu'avec `POST /movements`. `StockReader` le calcule pour une liste d'articles en une requête.
- Une sortie qui dépasse le stock est acceptée, car elle a pu avoir lieu hors ligne. L'article montre alors `quantity` à 0, et `balance` garde la somme exacte, négative. Une correction vaut « quantité comptée - `balance` ».
- Un article et un mouvement sont créés avec un UUID v7 choisi par le client. `ReplayableCreation` rend la donnée déjà créée quand la même demande revient, et 409 si l'identifiant sert à autre chose. L'utiliser pour toute création que le client peut renvoyer.
- **Synchronisation** : `POST /households/{householdId}/sync` reçoit la file d'un appareil (`ChangeApplier`, une transaction par changement) et rend ce qui a changé depuis `since`. Les types et leurs règles sont dans `front/shared/types/sync.ts`. Un téléphone peut garder une ancienne version de l'appli : ajouter un champ est permis, en retirer un ou changer son sens ne l'est pas.
- Un changement incorrect est rendu dans `refused`, jamais par une erreur HTTP : elle bloquerait la file de l'appareil. Une date enregistrée porte donc `#[PlausibleDate]` (1900 à 2200) : au-delà, PostgreSQL la refuse ou Doctrine ne sait plus la relire. De même, `toJson()` (`server/utils/symfony.ts`) répare un emoji coupé en deux, que PHP ne sait pas lire.
- Un article ne change pas de foyer, même pour une personne membre des deux.
- **Dictée** : `POST /households/{householdId}/dictations` transforme une phrase en produits, sans rien enregistrer. `SentenceReader` (`src/Dictation/`) interroge Claude par `ClaudeClient` (`src/Claude/`) avec un schéma JSON, puis vérifie chaque champ. Il n'envoie que la phrase et les congélateurs avec leurs emplacements : ni nom, ni email. Sans `ANTHROPIC_API_KEY`, la réponse est 503 et l'appli propose la saisie à la main. Limite : 60 phrases par heure et par personne.
- **Lecture d'une photo** : `POST /households/{householdId}/photo-readings`, sur le même modèle (`PhotoReader`, `src/Vision/`). Claude ne reçoit que la photo, qui n'est jamais enregistrée. Sans produit reconnu, la réponse est 422. Limite : 30 photos par heure et par personne.
- **Idées de repas** : `POST /households/{householdId}/meal-ideas`, sur le même modèle (`MealFinder`, `src/Meal/`). Claude ne reçoit que les produits, leurs quantités et leurs jours restants, le nombre de personnes et l'envie. « Sans viande » retire la viande et la volaille de la liste avant l'appel. Une idée incomplète est écartée. Limite : 30 demandes par heure et par personne.
- `max_execution_time` (`docker/php.ini`) compte aussi l'attente du réseau avec FrankenPHP : il doit dépasser le plus long délai donné à Claude.
- `RevisionListener` numérote tout changement d'un article ou d'un mouvement enregistré par Doctrine. Une écriture en SQL ou en DQL lui échappe : appeler alors `RevisionLog::record()`, sinon les autres appareils ne la voient pas.
- Le dernier modifié gagne, champ par champ : chaque setter de `Item` appelle `markEdited()`.
- La photo d'un article est une image JPEG, dans sa propre table (`Photo`). L'API la donne en base64, dans du JSON ; `server/` la convertit. Le navigateur la réduit avant l'envoi, ce qui retire aussi ses métadonnées (`app/utils/photo.ts`). `photoId` change avec elle.
- La date limite est calculée dans `front/app/lib/` ; l'API l'enregistre, avec `bestBeforeManual` si elle a été saisie à la main.
- L'API parle JSON ; les erreurs suivent `application/problem+json`, et leur `detail` peut être montré à l'utilisateur : l'écrire en français.
- Les tests de l'API étendent `App\Tests\ApiTestCase` et utilisent `createApiClient()`. Chaque test est annulé en base par une transaction.
- `back/AGENTS.md` vient de la recette Symfony. Il reste utile pour les conventions de Symfony 8.2, sauf les commandes `symfony …`, remplacées ici par `docker compose exec app`, et la langue, fixée ci-dessous.
- `config/reference.php` et `config/schema.json` sont générés : ne pas les modifier à la main.

## Comptes et sessions

- Symfony donne un JWT de 15 minutes et un jeton de renouvellement de 180 jours, prolongé à chaque usage et révoqué à la déconnexion. Le serveur Nuxt les garde dans des cookies `httpOnly` et renouvelle le JWT tout seul.
- Le jeton de renouvellement ne change pas à chaque usage : une réponse perdue déconnecterait l'appareil.
- L'inscription et la demande de lien répondent toujours pareil, et un email part dans tous les cas : seul cet email dit si un compte existe. Garder cette règle dans tout nouveau message d'erreur.
- **En production, l'inscription se fait sur invitation** (`REGISTRATION_OPEN`, `RegistrationPolicy`) ; elle est libre en développement et aux tests. Le refus arrive avant de chercher le compte, pour ne pas dire s'il existe. `app:account:create` crée le premier compte.
- Une invitation dure 7 jours et sert une fois. Son jeton n'est rendu qu'à la création ; il reste après le « # » des adresses et suit la personne jusque dans l'email de connexion (`app/lib/invitation.ts`, `MagicLinkManager`).
- Une action réservée au propriétaire du foyer porte `security: is_granted("HOUSEHOLD_OWNER", object)` (`HouseholdOwnerVoter`).
- `server/middleware/same-origin.ts` refuse une modification demandée par un autre site.

## Langue et noms

- Interface, commentaires, documentation et noms des tests en français.
- Identifiants du code en anglais, sauf les couleurs du thème et les composants `Ux*`, qui suivent les noms des maquettes.
- Vocabulaire du domaine : foyer `Household`, membre `Member`, invitation `Invitation`, congélateur `Freezer`, emplacement (tiroir ou étagère) `Compartment`, article `Item`, mouvement `Movement`.

## Dépendances

- TypeScript reste en 6.0 : `typescript-eslint`, utilisé par `@nuxt/eslint`, n'accepte pas encore TypeScript 7.
- pnpm refuse les paquets publiés depuis moins d'un jour. Attendre plutôt que contourner ce contrôle.

## Sécurité

Le dépôt est public : aucun secret, aucune donnée personnelle. Les secrets de production sont dans le `.env` du serveur, ignoré par git (modèle : `.env.prod.example`). Les valeurs de `back/.env*` et de `compose.override.yaml` ne servent qu'en développement et aux tests.
