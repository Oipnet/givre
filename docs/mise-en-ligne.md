# Mettre Givre en ligne

Givre se branche sur un Traefik, qui peut servir d'autres sites du même serveur.

```
Internet ──> Traefik ──(traefik)──> front ──(api)──> app ──(donnees)──> database
```

- Givre ne publie aucun port. Traefik ne joint que `front`, le serveur Nuxt.
- L'API et la base sont sur des réseaux internes, que les autres sites du serveur ne voient pas.
- `app` et `reminders` ont en plus un réseau de sortie, `sortie`, pour les emails, les notifications et Claude.

## Ce qu'il faut

- Un serveur avec Docker et Docker Compose 2.24 ou plus. GitHub construit les images, et le serveur les télécharge. Elles sont faites pour un processeur x86-64 (`uname -m` répond `x86_64`). Sur un autre, ajouter `:compose.build.yaml` à la fin de `COMPOSE_FILE`, et remplacer `docker compose pull` par `docker compose build` : le serveur construit alors les images, avec environ 2 Go de mémoire libre.
- Un nom de domaine dont l'enregistrement `A` (et `AAAA` s'il existe) mène au serveur. Il est écrit dans les QR codes des étiquettes et dans les liens des emails : le choisir pour longtemps.
- Un service d'envoi d'emails (SMTP). Sans lui, personne ne peut s'inscrire. Ajouter au domaine les enregistrements SPF et DKIM qu'il demande, sinon les emails arrivent dans les indésirables.

## 1. Traefik

Regarder s'il tourne déjà, et ce qui occupe les ports 80 et 443 :

```sh
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}'
sudo ss -ltnp '( sport = :80 or sport = :443 )'
```

**Il tourne déjà.** Noter trois noms dans sa configuration, pour l'étape 2 :

| À trouver | Où | Réglage de Givre |
| --- | --- | --- |
| Son réseau Docker | `docker inspect NOM_DU_CONTENEUR --format '{{json .NetworkSettings.Networks}}'` | `TRAEFIK_NETWORK` |
| L'entrée du port 443 | `entryPoints` | `TRAEFIK_ENTRYPOINT` |
| Le fournisseur de certificats | `certificatesResolvers` | `TRAEFIK_CERTRESOLVER` |

Il doit lire les étiquettes Docker (`providers.docker`) et renvoyer HTTP vers HTTPS. S'il est lui-même derrière un autre proxy, comme Cloudflare, régler `forwardedHeaders.trustedIPs` : sinon, Givre compte les essais de connexion de tout le monde ensemble.

**Il ne tourne pas, et les ports sont libres.** Le démarrer, depuis le dossier de Givre (étape 2) :

```sh
docker compose -f deploy/traefik/compose.yaml up -d
```

**Un autre serveur web, comme nginx, occupe les ports.** Ne pas démarrer Traefik à côté : il faut d'abord décider lequel des deux garde les ports 80 et 443.

## 2. Givre

```sh
git clone https://github.com/Oipnet/givre.git
cd givre
cp .env.prod.example .env
chmod 600 .env
nano .env
docker compose pull
docker compose up -d --wait
```

`.env` choisit la production par `COMPOSE_FILE` : les commandes `docker compose` lancées dans ce dossier s'y rapportent toutes. Les migrations passent au démarrage de `app`.

Le mot de passe de PostgreSQL n'est lu qu'à la création de la base : le changer ensuite dans `.env` ne suffit pas.

Ouvrir ensuite `https://` suivi du domaine. Si la page ne vient pas :

| Ce qu'on voit | Cause probable |
| --- | --- |
| `404 page not found` | Traefik ne voit pas Givre : `DOMAIN`, `TRAEFIK_ENTRYPOINT`, ou `front` pas encore prêt (`docker compose ps`) |
| `Gateway Timeout` | `TRAEFIK_NETWORK` n'est pas un réseau de Traefik |
| Certificat refusé par le navigateur | `TRAEFIK_CERTRESOLVER`, ou domaine qui ne mène pas encore au serveur : voir les journaux de Traefik |
| La page s'ouvre, mais rien ne s'enregistre | `docker compose logs app` |

### Premier compte

L'inscription est fermée : un compte se crée depuis le lien d'une invitation. Le premier se crée sur le serveur, et se connecte ensuite par un lien reçu par email :

```sh
docker compose exec app php bin/console app:account:create EMAIL PRÉNOM
```

Cette personne crée son foyer, puis invite les autres dans « Notre foyer ». La même commande accueille un autre foyer. `REGISTRATION_OPEN=1` dans `.env` ouvre l'inscription à tous.

### Notifications

Créer les clés une seule fois, les copier dans `.env`, puis relancer `docker compose up -d --wait` :

```sh
docker compose run --rm --no-deps app php bin/console app:vapid:generate
```

Garder ces clés : si elles changent, un appareil ne reçoit plus rien avant la prochaine ouverture de l'appli.

### Claude

Chaque compte peut dicter, photographier ou demander des repas. Fixer une limite de dépense sur la clé dans la [console Claude](https://platform.claude.com/).

## 3. Sauvegardes

Le service `backup` enregistre la base dans `BACKUP_DIR` à son démarrage, puis chaque jour, et garde `BACKUP_DAYS` jours. Tout est dans la base, photos comprises. `docker compose ps` le montre `unhealthy` si la dernière sauvegarde a plus de 25 heures.

**Ces fichiers sont sur le même serveur que la base** : les copier ailleurs, par exemple chaque semaine depuis son ordinateur. Ils ne sont lisibles que par `root`.

```sh
rsync -a --rsync-path='sudo rsync' SERVEUR:givre/backups/ ~/sauvegardes-givre/
```

Garder aussi une copie de `.env` dans un gestionnaire de mots de passe.

Sauvegarder tout de suite :

```sh
docker compose exec backup sh /backup.sh
```

Restaurer. **Ceci remplace toutes les données actuelles** par celles du fichier :

```sh
docker compose stop app reminders
docker compose exec backup pg_restore --clean --if-exists --no-owner --exit-on-error --single-transaction --dbname=givre /backups/NOM_DU_FICHIER.dump
docker compose up -d --wait
```

## 4. Mettre à jour

```sh
docker compose exec backup sh /backup.sh
git pull
docker compose pull
docker compose up -d --wait
```

L'appli est coupée quelques secondes. Les téléphones gardent leurs changements et les envoient ensuite. GitHub publie les images quand tous les contrôles d'une nouvelle version ont réussi.

Pour revenir à une version précédente, mettre l'identifiant complet de son commit dans `GIVRE_VERSION`, puis relancer les deux dernières commandes. La base, elle, ne revient pas en arrière : si la version quittée l'avait modifiée, restaurer aussi la sauvegarde faite avant la mise à jour.

Les anciennes images restent sur le disque. `docker image prune` retire celles qui n'ont plus de nom, pour tous les sites du serveur.
