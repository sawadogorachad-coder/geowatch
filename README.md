# GéoWatch

Plateforme de veille géopolitique centrée sur le Burkina Faso et l’AES. Site statique, sans serveur ni bibliothèque externe.

## Les quatre pages

| Page | Ce qu’on y trouve |
|---|---|
| Actualité | S’ouvre en premier. L’essentiel du Burkina Faso, de l’AES et du monde sur un seul écran, puis les alertes, les dépêches et une recherche |
| Priorités et conflits | Les priorités de la semaine, puis une analyse par conflit suivi, rangées par région : situation, scénarios, dépêches. Les nouveaux foyers s’y ajoutent d’eux-mêmes |
| Carte et chiffres | Où regardent les médias : carte, évolution, thèmes et origine des articles |
| Documents | Brief du jour ou de la semaine, note sur un conflit, revue de presse (Word, impression, courriel) |

Partout, on choisit à gauche et on lit à droite. Ce qui se clique a un fond plein ou la couleur bleue ; ce qui est choisi est en or.

Un lien du bandeau, « Sources et méthode », donne les 155 flux avec leur cote et leur état, les sites à consulter soi-même et les règles de la veille.

## D’où viennent les données

- `data/generated/veille.json`, `accueil.json` (son extrait léger, qui ouvre le site), `stats-history.json`, `memoire-agent.json` et `courriel.json` sont écrits par l’agent (`scripts/geowatch-agents.mjs`). Comme GitHub saute la plupart des passages programmés, on lui en demande un tous les quarts d’heure. Pour ne pas travailler inutilement quand il les honore, l’agent ne relève les flux que si le dernier relevé a près de deux heures. Il ne faut pas les modifier à la main.
- `data/generated/dossiers.json` contient les analyses rédigées. Une tâche séparée en réécrit quatre tous les trois jours.

## Régler l’outil

- Ajouter, retirer ou recoter une source : `sources.js`.
- Modifier la matrice, les conflits suivis ou les règles d’alerte : `noyau.js`.
- Ajouter une date repère vérifiée : `fiches.js`.

## Courriel du matin

Il part au premier passage qui suit 7 h (heure de Ouagadougou), une fois la veille publiée, une seule fois par jour et avec trois essais au plus si l’envoi échoue. Le fichier `data/generated/courriel.json` garde la date du dernier courriel confié à l’envoi et, s’il n’est pas parti, la raison. Il ne contient aucune adresse. Le courriel ne part que si ces secrets existent dans les réglages du dépôt (Settings, Secrets and variables, Actions) : `EMAIL_TO`, `EMAIL_FROM`, et une clé parmi `RESEND_API_KEY`, `BREVO_API_KEY` ou `SENDGRID_API_KEY`.

## Polices

Montserrat et Inter sont distribuées sous licence libre SIL Open Font License 1.1, qui autorise leur diffusion avec le site. Les fichiers se trouvent dans `polices/`, avec le texte de la licence.
