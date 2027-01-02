# GéoWatch

Plateforme de veille géopolitique mondiale, lue depuis le Burkina Faso. Site statique, sans serveur ni bibliothèque externe.

## Les trois entrées

| Entrée | Ce qu’on y trouve |
|---|---|
| Actualité | S’ouvre en premier : les nouvelles des dernières vingt-quatre heures, une à la fois, avec leur lieu sur le globe. Viennent ensuite les alertes du monde entier, de la plus récente à la plus ancienne, puis toutes les dépêches et une recherche |
| Conflits | Une carte sert de menu : chaque conflit suivi y mène à son analyse (situation, causes, scénarios, dépêches). On y lit aussi les priorités de la semaine, puis la carte et les chiffres de l’attention des médias. Les nouveaux foyers s’ajoutent d’eux-mêmes |
| Documents | Brief du jour ou de la semaine, note sur un conflit, revue de presse (Word, impression, courriel) |

« Sources et méthode » donne les 236 flux avec leur cote et leur état, les sites à consulter soi-même et les règles de la veille. Quatre-vingt-deux de ces flux ne publient ni en français ni en anglais : leurs titres sont traduits automatiquement avant d’être triés. Trois fonds sont proposés (sable, brume, nuit), et le navigateur peut prévenir d’une alerte grave tant qu’un onglet reste ouvert.

## D’où viennent les données

- `data/generated/veille.json`, `accueil.json` (son extrait, qui ouvre le site ; la liste entière ne se charge que si une page en a besoin), `stats-history.json`, `memoire-agent.json` et `courriel.json` sont écrits par l’agent (`scripts/geowatch-agents.mjs`). Comme GitHub saute la plupart des passages programmés, on lui en demande un tous les quarts d’heure. Pour ne pas travailler inutilement quand il les honore, l’agent ne relève les flux que si le dernier relevé a près de deux heures. Il ne faut pas les modifier à la main.
- `data/generated/dossiers.json` contient les analyses rédigées. Une tâche séparée en réécrit quatre tous les trois jours.

## Régler l’outil

- Ajouter, retirer ou recoter une source : `sources.js`.
- Modifier la matrice, les conflits suivis ou les règles d’alerte : `noyau.js`.
- Ajouter une date repère vérifiée : `fiches.js`.

## Courriel du matin

Il part au premier passage qui suit 7 h (heure de Ouagadougou), une fois la veille publiée, une seule fois par jour et avec trois essais au plus si l’envoi échoue. Le fichier `data/generated/courriel.json` garde la date du dernier courriel confié à l’envoi et, s’il n’est pas parti, la raison. Il ne contient aucune adresse. Le courriel ne part que si ces secrets existent dans les réglages du dépôt (Settings, Secrets and variables, Actions) : `EMAIL_TO`, `EMAIL_FROM`, et une clé parmi `RESEND_API_KEY`, `BREVO_API_KEY` ou `SENDGRID_API_KEY`.

## Polices

Montserrat et Inter sont distribuées sous licence libre SIL Open Font License 1.1, qui autorise leur diffusion avec le site. Les fichiers se trouvent dans `polices/`, avec le texte de la licence.
