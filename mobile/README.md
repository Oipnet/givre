# Givre sur iPhone et Android

Une version réduite de Givre, écrite avec Flutter : se connecter, voir le stock par tiroir, ajouter, sortir et scanner. L'application web reste la version complète.

| Étape | Contenu | État |
| --- | --- | --- |
| 1 | Socle et connexion | fait |
| 2 | Voir le stock par tiroir | à faire |
| 3 | Sortir un produit, et annuler | à faire |
| 4 | Ajouter un produit | à faire |
| 5 | Scanner un code-barres | à faire |
| 6 | Icône, écran d'ouverture et publication | à faire |

## Lancer l'appli

Il faut [Flutter](https://docs.flutter.dev/install) 3.50, avec Xcode pour l'iPhone ou Android Studio pour Android. `flutter doctor` dit ce qui manque. Givre doit déjà tourner (`docker compose up`, à la racine).

```sh
cd mobile
flutter run --dart-define=GIVRE_URL=http://localhost:8080
```

`GIVRE_URL` est l'adresse du site, avec le port choisi dans `.env` :

- simulateur d'iPhone : `http://localhost:8080` ;
- émulateur Android : `http://10.0.2.2:8080`, car `localhost` y désigne l'émulateur lui-même ;
- vrai téléphone, sur le même Wi-Fi : l'adresse de l'ordinateur, par exemple `http://192.168.1.20:8080`.

Le lien de connexion arrive dans Mailpit, sur <http://localhost:8025> : le copier, puis le coller dans l'appli. Sur un simulateur, un compte avec mot de passe est plus rapide.

## Comment c'est construit

```
écran (ui/…_screen.dart)      affiche, et transmet les gestes
  │ écoute
view model (…_view_model)     état de l'écran : étape, envoi en cours, erreurs
  │ appelle
repository (data/)            source de vérité, partagée entre les écrans
  │ appelle
GivreApi (data/)              HTTP, cookies, erreurs
  │
serveur Nuxt du site          mêmes routes /api/… que le navigateur
```

C'est l'[architecture conseillée par Flutter](https://docs.flutter.dev/app-architecture/guide), sans bibliothèque de gestion d'état : `ChangeNotifier` et `ListenableBuilder` sont fournis avec Flutter. Chaque classe reçoit ses dépendances par son constructeur, tout est assemblé dans `main.dart`.

**Pourquoi passer par le serveur Nuxt ?** En production, l'API Symfony n'est pas joignable de l'extérieur. L'appli utilise donc les routes du site, sans rien exposer de plus et sans changer le serveur.

**Pourquoi des cookies dans une appli ?** C'est ainsi que ce serveur garde une session, et il renouvelle seul le jeton de 15 minutes. `GivreApi` fait ce que ferait un navigateur : garder les cookies reçus et les renvoyer. Ils sont chiffrés par le téléphone (trousseau de l'iPhone, Keystore d'Android). L'en-tête `Origin` est là parce que le serveur refuse une modification qui ne vient pas de Givre.

**Pourquoi `sealed class Session` ?** L'écran affiché découle de la session : en cours de lecture, déconnecté, connecté, ou pas encore vérifiée faute de réseau. Avec une classe scellée, un `switch` qui oublie un cas ne compile pas. Le même procédé sépare « pas de réponse » de « refusé » : une panne ne déconnecte personne.

## Contrôles

```sh
dart format lib test integration_test
flutter analyze
flutter test
flutter test integration_test   # sur un simulateur ou un téléphone, pour le trousseau
```
