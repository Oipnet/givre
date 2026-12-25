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

La dictée, l'ajout par photo et les idées de repas ont besoin d'une clé de l'[API Claude](https://platform.claude.com/), à mettre dans `ANTHROPIC_API_KEY` : dans `.env` en développement, dans `.env.prod` en production. Sans elle, tout le reste marche, et les produits se saisissent à la main.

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

## Mettre en production

Sur un serveur avec Docker, dont le nom de domaine pointe vers lui et dont les ports 80 et 443 sont libres :

```sh
cp .env.prod.example .env.prod   # puis remplir les valeurs
docker compose --env-file .env.prod -f compose.yaml -f compose.prod.yaml up -d --build --wait
```

Il faut un service d'envoi d'emails (SMTP) : l'inscription et les liens de connexion en dépendent.

Caddy obtient et renouvelle le certificat HTTPS. Les migrations passent au démarrage de `app`.

Si un autre serveur web occupe déjà les ports 80 et 443, il faut adapter `ports` dans `compose.prod.yaml` et mettre `SERVER_NAME=:80`, pour laisser ce serveur gérer le HTTPS.

Le mot de passe de PostgreSQL n'est lu qu'à la création de la base : le changer ensuite dans `.env.prod` ne suffit pas.

### Envoyer des notifications

Une fois `.env.prod` rempli, créer les clés, les copier dans `.env.prod`, puis relancer la commande de démarrage :

```sh
docker compose --env-file .env.prod -f compose.yaml -f compose.prod.yaml run --rm --no-deps app php bin/console app:vapid:generate
```

Garder ces clés : si elles changent, un appareil ne reçoit plus rien avant la prochaine ouverture de l'appli.
