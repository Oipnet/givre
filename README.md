# Givre

Savoir à tout moment ce qu'il y a dans ses congélateurs : une application web installable, pensée pour ajouter ou sortir un produit en moins de 5 secondes.

Le travail à faire est décrit dans les [issues](https://github.com/Oipnet/givre/issues), un jalon par étape.

## Démarrer

Il faut seulement Docker.

```sh
docker compose up --build
```

Le premier démarrage installe les dépendances et prend quelques minutes.

- Application : <http://localhost:8080>
- Emails envoyés par l'appli, dont les liens de connexion : <http://localhost:8025>
- Documentation de l'API : <http://localhost:8081/api/docs>

Si un de ces ports est déjà pris, copier `.env.example` en `.env` et y changer les ports, puis relancer. Les liens des emails suivent le port de l'application.

La dictée, l'ajout par photo et les idées de repas ont besoin d'une clé de l'[API Claude](https://platform.claude.com/), à mettre dans `ANTHROPIC_API_KEY` : dans `.env`. Sans elle, tout le reste marche, et les produits se saisissent à la main.

Les commandes de contrôle et les conventions sont dans [CLAUDE.md](CLAUDE.md).

## Essayer l'appli installée

L'ouverture sans réseau n'existe que dans l'appli construite. L'application étant déjà démarrée, ces deux commandes en lancent une copie construite sur <http://localhost:8092>, avec les mêmes données :

```sh
docker build --target prod -t givre-front front
docker run --rm -p 127.0.0.1:8092:3000 --network givre_default -e NUXT_SYMFONY_URL=http://app:8080 givre-front
```

Utiliser Chrome ou Edge : Safari refuse la connexion sans HTTPS. Les liens des emails mènent au port habituel ; se connecter avec un mot de passe, ou remplacer le port dans le lien. Sur un téléphone, il faut une adresse en HTTPS.

## Essayer les notifications

Créer des clés, et les copier dans `back/.env.local`, ignoré par git :

```sh
docker compose exec app php bin/console app:vapid:generate
```

Lancer ensuite l'appli construite, comme ci-dessus, et activer les notifications dans « Notre foyer ». Le rappel part le lundi à 18 h, s'il y a un produit à finir. Pour l'avancer à la minute qui vient :

```sh
docker compose exec database psql -U app app -c "UPDATE reminder SET next_at = now() WHERE type = 'to_finish'"
```

## L'appli mobile

Une version réduite pour iPhone et Android, écrite avec Flutter, est dans [mobile/](mobile/README.md).

## Mettre en production

Givre tourne en Docker derrière Traefik, sans publier de port. Le mode d'emploi, avec les sauvegardes et les mises à jour, est dans [docs/mise-en-ligne.md](docs/mise-en-ligne.md).
