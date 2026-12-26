# Givre sur iPhone et Android

Une version réduite de Givre, écrite avec Flutter : se connecter, voir le stock par tiroir, ajouter, sortir et scanner. L'application web reste la version complète.

| Étape | Contenu | État |
| --- | --- | --- |
| 1 | Socle et connexion | fait |
| 2 | Voir le stock par tiroir | fait |
| 3 | Sortir un produit, et annuler | fait |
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

**D'où vient ce que montre l'accueil ?** `StockRepository` demande les congélateurs et les articles en même temps. Le serveur envoie des lots, un par ajout ; `Stock` les regroupe en lignes, « 5 Steaks hachés », comme sur le site. Ce regroupement et le calcul des échéances sont du Dart pur, dans `domain/` : ils se testent sans écran ni serveur, avec les mêmes exemples que le site.

**Quand le stock est-il relu ?** À l'ouverture, au retour de l'appli au premier plan, et en tirant l'écran vers le bas. Si le serveur ne répond pas, le stock déjà lu reste affiché, avec un message. Rien n'est gardé une fois l'appli fermée.

**Que se passe-t-il quand on touche « −1 » ?** `StockRepository` ajoute un mouvement à sa file et l'écran change aussitôt : il montre le stock du serveur, plus la file. Le mouvement part ensuite. « Annuler » n'efface rien, il ajoute le mouvement contraire.

**Et si la réponse se perd ?** L'appli ne sait pas si le serveur a compté la sortie. Elle garde le mouvement et le renvoie avec le même identifiant, que le serveur reconnaît : il ne le compte qu'une fois. Le renvoi se fait avec « Réessayer », à la sortie suivante, en tirant l'écran, ou au retour de l'appli au premier plan. La file est en mémoire : une appli fermée avant l'envoi perd la sortie, et le message le dit.

**Pourquoi un seul échange à la fois ?** Une lecture faite pendant un envoi pourrait contenir la sortie ou non, et l'écran la compterait deux fois ou pas du tout. L'écran n'attend jamais cette file : seul le réseau passe en ordre.

**Et si la session prend fin ?** `GivreApi` prévient `SessionRepository` au premier refus, quel que soit l'écran, et l'écran de connexion s'ouvre.

## Contrôles

```sh
dart format lib test integration_test
flutter analyze
flutter test
flutter test integration_test   # sur un simulateur ou un téléphone, pour le trousseau
```
